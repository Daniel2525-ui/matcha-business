// What the server re-checks before saving anything: every argument from a phone is untrusted.
import { DRINKS, findDrink, findProduct, findTopping, MILK_PRICE, SIZE_PRICE, SWEETNESS } from "./catalog";
import { feeFor, validateCheckout } from "./checkout";
import { addDays, dateKey, parseHM } from "./dates";
import { kmBetween } from "./geo";
import { bagSubtotal } from "./pricing";
import { canCancel, deliveryStatus, isCateringDateOpen, nextStatus } from "./rules";
import { seedStays, stopsFrom } from "./schedule";
import { SETTINGS } from "./settings";
import type { BagLine, CateringRequest, Fulfilment, Order, OrderStatus, Payment, Stay } from "./types";

export interface Shared { orders: Order[]; requests: CateringRequest[]; stays: Stay[]; soldOut: string[]; paused: boolean }
type Result<T> = { ok: true; row: T } | { ok: false; errors: string[] };

export const GUESTS = ["Under 50", "50–100", "100–200", "200+"];
export const seedShared = (now: Date): Shared =>
  ({ orders: [], requests: [], stays: seedStays(now), soldOut: ["coconut-cloud", "mochi"], paused: false });

export const nextFor = (o: Order): OrderStatus | null => nextStatus(o);
export const cancellable = (o: Order) => canCancel(o);

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
const opt = (v: unknown, max: number) => (v === undefined || v === null || v === "" ? undefined : str(v, max) ?? null);
const isHM = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const bad = (msg = "Something in this order didn't look right. Refresh and try again."): { ok: false; errors: string[] } => ({ ok: false, errors: [msg] });

/** Only known items, sensible quantities and allowed choices; extra fields are dropped. */
export function parseBag(raw: unknown): BagLine[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 30) return null;
  const out: BagLine[] = [];
  for (const r of raw) {
    const l = obj(r);
    if (!l || !Number.isInteger(l.qty) || (l.qty as number) < 1 || (l.qty as number) > 20) return null;
    const qty = l.qty as number;
    if (l.kind === "product") {
      if (typeof l.productId !== "string" || !findProduct(l.productId)) return null;
      out.push({ kind: "product", productId: l.productId, qty });
      continue;
    }
    const c = obj(l.choice);
    const drink = typeof l.drinkId === "string" ? findDrink(l.drinkId) : undefined;
    if (l.kind !== "drink" || !drink || !c) return null;
    const toppings = c.toppings;
    if (!drink.temps.includes(c.temp as never) || !(typeof c.size === "string" && c.size in SIZE_PRICE)
      || !SWEETNESS.includes(c.sweetness as never)
      || (drink.hasMilk ? !(typeof c.milk === "string" && c.milk in MILK_PRICE) : c.milk !== undefined)
      || !Array.isArray(toppings) || toppings.length > 4 || new Set(toppings).size !== toppings.length
      || !toppings.every((t) => typeof t === "string" && findTopping(t))) return null;
    out.push({ kind: "drink", drinkId: drink.id, qty, choice: {
      temp: c.temp as never, size: c.size as never, ...(drink.hasMilk ? { milk: c.milk as never } : {}), sweetness: c.sweetness as never, toppings: toppings as string[],
    } });
  }
  return out;
}

function parseFulfilment(raw: unknown, shared: Shared, now: Date): Fulfilment | null {
  const f = obj(raw);
  if (!f) return null;
  if (f.mode === "pickup") {
    const stopId = str(f.stopId, 80), slot = opt(f.slot, 5);
    return stopId === null || slot === null ? null : { mode: "pickup", stopId, ...(slot ? { slot } : {}) };
  }
  if (f.mode === "ship") {
    const address = str(f.address, 200);
    return address === null ? null : { mode: "ship", address };
  }
  if (f.mode !== "delivery") return null;
  const address = str(f.address, 200), barangay = str(f.barangay, 80), note = opt(f.note, 200);
  if (address === null || barangay === null || note === null) return null;
  const p = obj(f.pin), lat = num(p?.lat), lng = num(p?.lng);
  let pin;
  if (p) {
    if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    // Distance is worked out here from today's stand; the km a phone sends is ignored.
    const d = deliveryStatus(stopsFrom(shared.stays, now), now);
    const stand = d.ok && d.stop.lat !== undefined && d.stop.lng !== undefined ? { lat: d.stop.lat, lng: d.stop.lng } : SETTINGS.cityCenter;
    pin = { lat, lng, km: Math.round(kmBetween({ lat, lng }, stand) * 10) / 10 };
  }
  return { mode: "delivery", address, barangay, ...(note ? { note } : {}), ...(pin ? { pin } : {}) };
}

export function checkOrder(input: unknown, bagRaw: unknown, shared: Shared, now: Date): Result<Omit<Order, "id" | "createdAt" | "status">> {
  const i = obj(input), bag = parseBag(bagRaw);
  if (!i || !bag) return bad();
  const fulfilment = parseFulfilment(i.fulfilment, shared, now);
  const name = str(i.name, 80), phone = str(i.phone, 20), gcashRef = opt(i.gcashRef, 40);
  const payment = (["at_pickup", "cod", "ewallet"] as const).find((p) => p === i.payment);
  if (!fulfilment || name === null || phone === null || gcashRef === null || !payment) return bad();
  const errors = validateCheckout({ fulfilment, name, phone, payment: payment as Payment, gcashRef },
    { bag, orders: shared.orders, stops: stopsFrom(shared.stays, now), soldOut: shared.soldOut, paused: shared.paused, now });
  if (errors.length) return { ok: false, errors };
  const subtotal = bagSubtotal(bag), fee = feeFor(fulfilment);
  return { ok: true, row: { lines: bag, fulfilment, name: name.trim(), phone, payment, ...(payment === "ewallet" ? { gcashRef } : {}), subtotal, fee, total: subtotal + fee } };
}

export function checkRequest(raw: unknown, shared: Shared, now: Date): Result<Omit<CateringRequest, "id" | "createdAt" | "status">> {
  const r = obj(raw);
  if (!r) return bad();
  const venue = str(r.venue, 200), name = str(r.name, 80), phone = str(r.phone, 20), notes = opt(r.notes, 500);
  const payer = r.payer === "host" || r.payer === "guests" ? r.payer : null;
  if (!isDate(r.date) || !isHM(r.start) || !isHM(r.end) || venue === null || name === null || phone === null || notes === null
    || !payer || typeof r.guests !== "string" || !GUESTS.includes(r.guests)) return bad("Something in this request didn't look right. Refresh and try again.");
  const errors: string[] = [];
  if (!isCateringDateOpen(r.date, now, stopsFrom(shared.stays, now)) || r.date > addDays(dateKey(now), 60)) errors.push("That date isn't available. Pick another.");
  if (parseHM(r.end) < parseHM(r.start) + 60) errors.push("The end time must be at least an hour after the start.");
  if (!venue.trim()) errors.push("Add the venue or address.");
  if (!name.trim()) errors.push("Add your name.");
  if (phone.replace(/\D/g, "").length < 7) errors.push("Add a phone number we can reach.");
  if (errors.length) return { ok: false, errors };
  return { ok: true, row: { date: r.date, start: r.start, end: r.end, venue: venue.trim(), guests: r.guests, payer, name: name.trim(), phone, ...(notes ? { notes: notes.trim() } : {}) } };
}

export function checkStay(raw: unknown, now: Date): Result<Omit<Stay, "id" | "closed">> {
  const s = obj(raw);
  if (!s) return bad();
  const place = str(s.place, 80), address = opt(s.address, 200), to = s.to || s.from;
  const days = Array.isArray(s.days) && s.days.length > 0 && s.days.length <= 7 && s.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    ? [...new Set(s.days as number[])].sort() : null;
  if (place === null || address === null || !isDate(s.from) || !isDate(to) || !days || !isHM(s.start) || !isHM(s.end)) return bad();
  if (!place.trim()) return bad("Add the place.");
  if (s.from < dateKey(now)) return bad("Pick a start date from today on.");
  if (to < s.from) return bad("The last day must be on or after the first day.");
  if (s.end <= s.start) return bad("Closing time must be after opening time.");
  return { ok: true, row: { place: place.trim(), ...(address ? { address: address.trim() } : {}), from: s.from, to, days, start: s.start, end: s.end, visibility: "public" } };
}

export const isCatalogId = (id: unknown) => typeof id === "string" && (DRINKS.some((d) => d.id === id) || !!findProduct(id) || !!findTopping(id));

/** Orders still counting on this stay (pickup stop ids are "<stayId>@<date>"). */
export const stayInUse = (s: { orders: Order[] }, id: string) =>
  s.orders.some((o) => o.status !== "cancelled" && o.fulfilment.mode === "pickup" && o.fulfilment.stopId.startsWith(id + "@"));
