"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { OptionGrid } from "@/components/OptionGrid";
import { Tag } from "@/components/Tag";
import { TopBar } from "@/components/TopBar";
import { feeFor, paymentsFor } from "@/lib/checkout";
import { dateKey, formatHM, parseHM, to12h, weekday } from "@/lib/dates";
import { peso } from "@/lib/money";
import { bagHasDrinks, bagSubtotal } from "@/lib/pricing";
import { deliveryStatus } from "@/lib/rules";
import { slotsFor, upcomingPublicStops } from "@/lib/schedule";
import { SETTINGS } from "@/lib/settings";
import { useDemo } from "@/lib/store";
import type { Fulfilment, Payment } from "@/lib/types";
import { GcashPay } from "@/components/GcashPay";
import { kmBetween, lookupAddress, type Point } from "@/lib/geo";
import { PinMap } from "@/components/PinMap";
import { Icon } from "@/components/Icon";

type Mode = Fulfilment["mode"];
type SavedAddress = Point & { address: string; note?: string };
const SAVED_KEY = "matcha-address"; // kept apart from the demo data so it survives the daily reset, like a saved address in Grab

function readSaved(): SavedAddress | undefined {
  try {
    const a = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null");
    if (!a || typeof a.lat !== "number" || typeof a.lng !== "number") return undefined;
    // Addresses saved before the single Address box had street and barangay apart.
    const address = typeof a.address === "string" ? a.address : [a.street, a.barangay].filter((x) => typeof x === "string" && x).join(", ");
    return address ? { lat: a.lat, lng: a.lng, address, note: typeof a.note === "string" ? a.note : undefined } : undefined;
  } catch { return undefined; }
}
const PAY_LABEL: Record<Payment, string> = { at_pickup: "Pay at pickup", cod: "Cash on delivery", ewallet: "GCash" };
const MODE_LABEL: Record<Mode, string> = { pickup: "Pickup", delivery: "Delivery", ship: "Ship by courier" };

export default function Checkout() {
  const router = useRouter();
  const { ready, state, now, placeOrder } = useDemo();
  const [mode, setMode] = useState<Mode>("pickup");
  const [slot, setSlot] = useState<string>();
  const [asap, setAsap] = useState(true);
  const [saved] = useState(readSaved);
  const [editing, setEditing] = useState(() => !readSaved());
  const [spot, setSpot] = useState<Point | undefined>(() => { const a = readSaved(); return a && { lat: a.lat, lng: a.lng }; });
  const [center, setCenter] = useState<Point>();
  const [placing, setPlacing] = useState(false);
  const [deliverTo, setDeliverTo] = useState(() => readSaved()?.address ?? "");
  const [deliverToTyped, setDeliverToTyped] = useState(false); // once the customer types, the pin stops overwriting the address
  const [finding, setFinding] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locNote, setLocNote] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState(() => readSaved()?.note ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState<Payment>("at_pickup");
  const [gcashRef, setGcashRef] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!spot || !editing || deliverToTyped) return;
    const ctrl = new AbortController();
    // Wait for the map to settle, then ask OpenStreetMap for the street and barangay at the pin.
    const t = setTimeout(() => {
      setFinding(true);
      lookupAddress(spot, ctrl.signal)
        .then((a) => { if (a) setDeliverTo(a); })
        .catch(() => {}) // offline or rate-limited: the customer can type it
        .finally(() => { if (!ctrl.signal.aborted) setFinding(false); });
    }, 700);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [spot, editing, deliverToTyped]);

  if (!ready) return <AppShell><TopBar back title="Checkout" bag={false} /></AppShell>;
  if (state.bag.length === 0) {
    return (
      <AppShell>
        <TopBar back title="Checkout" bag={false} />
        <div className="px-4 py-10 text-center">
          <p className="font-serif text-xl">Your order is empty.</p>
          <Link href="/menu" className="mt-3 inline-block font-semibold underline underline-offset-[3px]">See the menu</Link>
        </div>
      </AppShell>
    );
  }

  const drinks = bagHasDrinks(state.bag);
  const modes: Mode[] = drinks ? ["pickup", "delivery"] : ["pickup", "ship"];
  const activeMode: Mode = modes.includes(mode) ? mode : "pickup";
  const delivery = deliveryStatus(state.stops, now);
  const stops = upcomingPublicStops(state.stops, now);
  const stop = stops[0]; // same-day orders: today's stop only
  const nextOpen = state.stops.find((s) => s.visibility === "public" && s.date > dateKey(now));
  const reopens = nextOpen ? ` We're open again ${weekday(nextOpen.date, "long")} at ${nextOpen.place}, from ${to12h(nextOpen.start)}.` : "";
  const slots = stop && drinks ? slotsFor(stop, now, state.orders) : [];
  const firstFree = slots.find((s) => !s.full)?.time;
  const useAsap = asap;
  const chosenSlot = useAsap ? firstFree : slot ?? firstFree;
  const stand: Point = delivery.ok && delivery.stop.lat !== undefined && delivery.stop.lng !== undefined
    ? { lat: delivery.stop.lat, lng: delivery.stop.lng } : SETTINGS.cityCenter;
  const km = spot ? Math.round(kmBetween(spot, stand) * 10) / 10 : undefined;
  const pays = paymentsFor(activeMode);
  const pay = pays.includes(payment) ? payment : pays[0];

  const fulfilment: Fulfilment =
    activeMode === "pickup" ? { mode: "pickup", stopId: stop?.id ?? "", slot: drinks ? chosenSlot : undefined }
    : activeMode === "delivery" ? { mode: "delivery", address: deliverTo, note: note || undefined, pin: spot && km !== undefined ? { ...spot, km } : undefined }
    : { mode: "ship", address };
  const subtotal = bagSubtotal(state.bag), fee = feeFor(fulfilment);

  const locate = () => {
    const failed = () => { setLocating(false); setLocNote("We couldn't get your location. Drag the map to your spot instead."); };
    if (!navigator.geolocation) return failed();
    setLocating(true); setLocNote("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const me = { lat: coords.latitude, lng: coords.longitude };
        if (kmBetween(me, stand) > 50) return setLocNote("You seem to be outside Butuan. Drag the map to your spot.");
        setCenter(me); setSpot(me);
      },
      failed,
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const submit = async () => {
    if (placing) return;
    let f = fulfilment;
    // "As soon as possible" means the earliest slot at the moment of ordering, not when the page last ticked.
    if (f.mode === "pickup" && drinks && useAsap && stop) f = { ...f, slot: slotsFor(stop, new Date(), state.orders).find((s) => !s.full)?.time };
    setPlacing(true);
    const r = await placeOrder({ fulfilment: f, name, phone, payment: pay, gcashRef: pay === "ewallet" ? gcashRef.trim() : undefined });
    if (r.ok && f.mode === "delivery" && spot) {
      try { localStorage.setItem(SAVED_KEY, JSON.stringify({ ...spot, address: deliverTo.trim(), note: note.trim() || undefined })); } catch {}
    }
    if (r.ok) router.push(`/order/${r.id}`);
    else { setErrors(r.errors); setPlacing(false); }
  };

  return (
    <AppShell footer={
      <>
        {errors.length > 0 && <ul role="alert" className="mb-2 list-disc pl-5 text-[#9b3b1c]">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        <Button onClick={submit} disabled={placing}>{placing ? "Placing order…" : <>Place order · <span className="num">{peso(subtotal + fee)}</span></>}</Button>
      </>
    }>
      <TopBar back title="Checkout" bag={false} />
      <div className="px-4 pb-4">
        <div role="radiogroup" aria-label="How to get your order" className="grid grid-cols-2 overflow-hidden rounded border border-ink">
          {modes.map((m) => {
            const off = m === "delivery" && !delivery.ok;
            return (
              <button key={m} role="radio" aria-checked={activeMode === m} disabled={off} onClick={() => setMode(m)}
                className={`min-h-11 font-semibold ${activeMode === m ? "bg-ink text-white" : off ? "text-[#76735f] line-through" : ""}`}>{MODE_LABEL[m]}</button>
            );
          })}
        </div>
        {drinks && !delivery.ok && <p className="mt-2 text-xs text-soft">{delivery.reason}</p>}

        {activeMode === "pickup" && (!stop ? (
          <p className="mt-4 rounded bg-amber-tint px-3 py-2 text-amber-ink">We&apos;re not open today.{reopens}{!drinks && " Or choose Ship by courier."}</p>
        ) : <>
          <div className="mt-4 flex justify-between gap-3">
            <span>
              <span className="block text-xs font-semibold">Pick up today at</span>
              <b>{stop.place}</b>
              {stop.address && <span className="block text-soft">{stop.address}</span>}
            </span>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.address ?? stop.place)}`} target="_blank" rel="noreferrer"
              className="flex-none font-semibold underline underline-offset-[3px]">Map</a>
          </div>
          {drinks && (firstFree ? <>
            <fieldset className="mt-4">
              <legend className="mb-1 text-xs font-semibold">When</legend>
              <label className="flex min-h-11 items-center gap-2.5">
                <input type="radio" name="when" checked={asap} onChange={() => setAsap(true)} className="size-4 accent-ink" />
                <span>As soon as possible <span className="num text-soft">· ready around {to12h(firstFree)}</span></span>
              </label>
              <label className="flex min-h-11 items-center gap-2.5">
                <input type="radio" name="when" checked={!asap} onChange={() => setAsap(false)} className="size-4 accent-ink" />
                <span>Later today</span>
              </label>
            </fieldset>
            {!useAsap && (
              <Field as="select" label="Pickup time" hint={`at least ${SETTINGS.prepMin} min from now`}
                value={chosenSlot ?? ""} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((s) => <option key={s.time} value={s.time} disabled={s.full}>{to12h(s.time)}{s.full ? " (full)" : ""}</option>)}
              </Field>
            )}
          </> : <p className="mt-4 rounded bg-amber-tint px-3 py-2 text-amber-ink">We&apos;ve stopped taking pickup orders for today.{reopens}</p>)}
          {!drinks && <p className="mt-2 text-xs text-soft">Pick it up any time today until {to12h(stop.end)}.</p>}
        </>)}

        {activeMode === "delivery" && delivery.ok && <>
          <p className="mt-3 text-xs text-soft">
            Delivering today until {to12h(formatHM(parseHM(delivery.stop.end) - SETTINGS.deliveryCutoffMin))}, within {SETTINGS.deliveryKm} km of today&apos;s stop.
          </p>
          {saved && !editing ? (
            <div className="mt-4 rounded border border-line bg-paper-2 p-3">
              <p className="flex justify-between text-xs font-semibold">Deliver to
                <button type="button" onClick={() => setEditing(true)} className="font-semibold underline underline-offset-[3px]">Change</button></p>
              <p><b>{deliverTo}</b></p>
              {note && <p className="text-soft">Landmark: {note}</p>}
              {km !== undefined && (km <= SETTINGS.deliveryKm
                ? <p className="num text-soft">{km} km from today&apos;s stand</p>
                : <p className="num text-[#9b3b1c]">{km} km away. Today we deliver within {SETTINGS.deliveryKm} km.</p>)}
            </div>
          ) : <>
            <p className="mt-4 text-xs font-semibold">Pin your delivery spot</p>
            <p className="mb-1.5 text-xs text-soft">Tap <b className="text-ink">Use my location</b> to pin where you are right now. Not home yet? Drag the map until the pin sits on your house.</p>
            <PinMap center={center ?? spot ?? stand} onMove={setSpot}>
              <button type="button" onClick={locate} disabled={locating}
                className="flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-ink shadow-[0_2px_8px_#0000002e] active:scale-[0.97] disabled:opacity-70">
                <Icon name="locate" className="size-5 text-matcha" />{locating ? "Finding you…" : "Use my location"}
              </button>
            </PinMap>
            <p className="mt-1.5 text-xs">
              {km === undefined ? <span className="text-soft">No spot pinned yet.</span>
                : km <= SETTINGS.deliveryKm ? <Tag>{km} km from the stand · we deliver here</Tag>
                : <span className="text-[#9b3b1c]">That spot is {km} km away. We deliver within {SETTINGS.deliveryKm} km.</span>}
            </p>
            {locNote && <p className="mt-1 text-xs text-soft">{locNote}</p>}
            <Field label="Address" autoComplete="off" placeholder="House no., street, purok, barangay"
              hint={finding ? "finding from the pin…" : deliverTo && !deliverToTyped ? "from the pin, add your house no." : undefined}
              value={deliverTo} onChange={(e) => { setDeliverTo(e.target.value); setDeliverToTyped(true); }} />
            <Field label="Landmark for the rider" hint="optional" placeholder="Blue gate beside the sari-sari store" value={note} onChange={(e) => setNote(e.target.value)} />
          </>}
        </>}

        {activeMode === "ship" && <>
          <p className="mt-3 text-xs text-soft">Ships by courier in 2–4 days.</p>
          <Field label="Shipping address" placeholder="Full address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </>}

        <p className="mt-4 text-xs text-soft">This is a demo. Please use a made-up name and number.</p>
        <Field label={activeMode === "pickup" ? "Name for the order" : "Name"} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Phone" type="tel" autoComplete="tel" placeholder="In case we need to reach you" value={phone} onChange={(e) => setPhone(e.target.value)} />

        <OptionGrid label="Payment" hint="demo, no charge" columns={pays.length} value={pay} onChange={setPayment}
          options={pays.map((p) => ({ value: p, label: PAY_LABEL[p] }))} />

        <div className="num mt-4 border-t border-line pt-2">
          <p className="flex justify-between"><span>Subtotal</span><span>{peso(subtotal)}</span></p>
          {fee > 0 && <p className="flex justify-between"><span>{activeMode === "ship" ? "Shipping" : "Delivery"}</span><span>{peso(fee)}</span></p>}
          <p className="flex justify-between font-semibold"><span>Total</span><span>{peso(subtotal + fee)}</span></p>
        </div>
        {pay === "ewallet" && <GcashPay amount={subtotal + fee} refNo={gcashRef} onRefNo={setGcashRef} />}
      </div>
    </AppShell>
  );
}
