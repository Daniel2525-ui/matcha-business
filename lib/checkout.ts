import { AREAS } from "./catalog";
import { parseHM } from "./dates";
import { bagHasDrinks, unavailableLines } from "./pricing";
import { deliveryStatus } from "./rules";
import { slotsFor, upcomingPublicStops } from "./schedule";
import { SETTINGS } from "./settings";
import type { BagLine, Fulfilment, Order, Payment, Stop } from "./types";

export interface CheckoutInput { fulfilment: Fulfilment; name: string; phone: string; payment: Payment; gcashRef?: string }
export interface CheckoutContext { bag: BagLine[]; orders: Order[]; stops: Stop[]; soldOut: string[]; paused: boolean; now: Date }

export const feeFor = (f: Fulfilment) => (f.mode === "delivery" ? SETTINGS.deliveryFee : f.mode === "ship" ? SETTINGS.shipFee : 0);

const PAYMENTS: Record<Fulfilment["mode"], Payment[]> = {
  pickup: ["at_pickup", "ewallet"],
  delivery: ["cod", "ewallet"],
  ship: ["ewallet"],
};
export const paymentsFor = (mode: Fulfilment["mode"]) => PAYMENTS[mode];

/** A real slot time for this stop, ignoring how soon it is. */
function isScheduledTime(stop: Stop, slot?: string) {
  if (!slot) return false;
  const m = parseHM(slot), start = parseHM(stop.start);
  return m >= start && m <= parseHM(stop.end) - SETTINGS.slotMin && (m - start) % SETTINGS.slotMin === 0;
}

/** Re-checked at submit: anything may have changed since the page opened. */
export function validateCheckout(input: CheckoutInput, ctx: CheckoutContext): string[] {
  const { bag, now } = ctx;
  if (bag.length === 0) return ["Your order is empty."];
  const errors: string[] = [];
  const drinks = bagHasDrinks(bag);
  const f = input.fulfilment;

  if (unavailableLines(bag, ctx.soldOut).length) errors.push("Some items sold out. Remove them from your order.");
  if (ctx.paused && drinks) errors.push("We've paused drink orders for a moment. Try again soon.");

  if (f.mode === "pickup") {
    const stop = upcomingPublicStops(ctx.stops, now).find((s) => s.id === f.stopId);
    if (!stop) errors.push(ctx.stops.some((s) => s.id === f.stopId) ? "We only take pickup orders for today." : "Choose a pickup stop.");
    else if (drinks) {
      const slot = slotsFor(stop, now, ctx.orders).find((s) => s.time === f.slot);
      if (!slot) errors.push(isScheduledTime(stop, f.slot) ? "That time has passed. Pick another." : "Choose a pickup time.");
      else if (slot.full) errors.push("That time just filled up. Pick another.");
    }
  } else if (f.mode === "delivery") {
    if (!drinks) errors.push("Delivery is for drink orders. Choose shipping instead.");
    else {
      const d = deliveryStatus(ctx.stops, now);
      if (!d.ok) errors.push(d.reason);
    }
    const km = f.pin ? f.pin.km : AREAS.find((a) => a.id === f.areaId)?.km;
    if (km === undefined) errors.push("Share your location or pick your area.");
    else if (km > SETTINGS.deliveryKm) errors.push("That area is outside our delivery area.");
  } else if (drinks) errors.push("Shipping is for shop items only.");

  if (f.mode !== "pickup" && !f.address.trim()) errors.push("Add your address.");
  if (!input.name.trim()) errors.push("Add your name.");
  if (input.phone.replace(/\D/g, "").length < 7) errors.push("Add a phone number we can reach.");
  if (!PAYMENTS[f.mode].includes(input.payment)) errors.push("Choose a payment that fits this order.");
  else if (input.payment === "ewallet" && (input.gcashRef ?? "").replace(/\D/g, "").length !== 13)
    errors.push("Enter the 13-digit reference number from your GCash payment.");
  return errors;
}
