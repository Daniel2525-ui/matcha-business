"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { OptionGrid } from "@/components/OptionGrid";
import { Tag } from "@/components/Tag";
import { TopBar } from "@/components/TopBar";
import { AREAS } from "@/lib/catalog";
import { feeFor, paymentsFor } from "@/lib/checkout";
import { dateKey, formatHM, parseHM, to12h, weekday } from "@/lib/dates";
import { peso } from "@/lib/money";
import { bagHasDrinks, bagSubtotal } from "@/lib/pricing";
import { areaInRange, deliveryStatus } from "@/lib/rules";
import { slotsFor, upcomingPublicStops } from "@/lib/schedule";
import { SETTINGS } from "@/lib/settings";
import { useDemo } from "@/lib/store";
import type { Fulfilment, Payment } from "@/lib/types";
import { GcashPay } from "@/components/GcashPay";
import { kmBetween } from "@/lib/geo";
import { Icon } from "@/components/Icon";

type Mode = Fulfilment["mode"];
const PAY_LABEL: Record<Payment, string> = { at_pickup: "Pay at pickup", cod: "Cash on delivery", ewallet: "GCash" };
const MODE_LABEL: Record<Mode, string> = { pickup: "Pickup", delivery: "Delivery", ship: "Ship by courier" };

export default function Checkout() {
  const router = useRouter();
  const { ready, state, now, placeOrder } = useDemo();
  const [mode, setMode] = useState<Mode>("pickup");
  const [slot, setSlot] = useState<string>();
  const [asap, setAsap] = useState(true);
  const [areaId, setAreaId] = useState("");
  const [pin, setPin] = useState<{ lat: number; lng: number; km: number }>();
  const [locating, setLocating] = useState<"idle" | "busy" | "failed">("idle");
  const [useArea, setUseArea] = useState(false);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState<Payment>("at_pickup");
  const [gcashRef, setGcashRef] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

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
  const area = AREAS.find((a) => a.id === areaId);
  const pays = paymentsFor(activeMode);
  const pay = pays.includes(payment) ? payment : pays[0];

  const fulfilment: Fulfilment =
    activeMode === "pickup" ? { mode: "pickup", stopId: stop?.id ?? "", slot: drinks ? chosenSlot : undefined }
    : activeMode === "delivery" ? { mode: "delivery", address, note: note || undefined, ...(useArea ? { areaId } : { pin }) }
    : { mode: "ship", address };
  const subtotal = bagSubtotal(state.bag), fee = feeFor(fulfilment);

  const locate = () => {
    if (!navigator.geolocation) { setLocating("failed"); setUseArea(true); return; }
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const me = { lat: coords.latitude, lng: coords.longitude };
        // shortcut: the demo puts the stand about 2 km from the customer; the real app uses the stand's own map pin.
        const stand = { lat: me.lat + 0.018, lng: me.lng };
        setPin({ ...me, km: Math.round(kmBetween(me, stand) * 10) / 10 });
        setLocating("idle");
      },
      () => { setLocating("failed"); setUseArea(true); },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const submit = () => {
    let f = fulfilment;
    // "As soon as possible" means the earliest slot at the moment of ordering, not when the page last ticked.
    if (f.mode === "pickup" && drinks && useAsap && stop) f = { ...f, slot: slotsFor(stop, new Date(), state.orders).find((s) => !s.full)?.time };
    const r = placeOrder({ fulfilment: f, name, phone, payment: pay, gcashRef: pay === "ewallet" ? gcashRef.trim() : undefined });
    if (r.ok) router.push(`/order/${r.id}`);
    else setErrors(r.errors);
  };

  return (
    <AppShell footer={
      <>
        {errors.length > 0 && <ul role="alert" className="mb-2 list-disc pl-5 text-[#9b3b1c]">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        <Button onClick={submit}>Place order · <span className="num">{peso(subtotal + fee)}</span></Button>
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
          <fieldset className="mt-4">
            <legend className="mb-1.5 text-xs font-semibold">Deliver to</legend>
            {!useArea && (pin ? (
              <p className="flex items-center justify-between gap-2">
                {pin.km <= SETTINGS.deliveryKm
                  ? <Tag>Found you · {pin.km} km away</Tag>
                  : <span className="text-[#9b3b1c]">You&apos;re {pin.km} km away. We deliver within {SETTINGS.deliveryKm} km.</span>}
                <button type="button" onClick={locate} className="min-h-11 flex-none text-xs font-semibold underline underline-offset-[3px]">Wrong spot? Try again</button>
              </p>
            ) : (
              <button type="button" onClick={locate} disabled={locating === "busy"}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded border border-ink font-semibold">
                <Icon name="pin" className="size-5" />{locating === "busy" ? "Finding you…" : "Use my current location"}
              </button>
            ))}
            {locating === "failed" && <p className="mt-1 text-xs text-soft">We couldn&apos;t get your location. Pick your area instead.</p>}
            {useArea ? <>
              <Field as="select" label="Area" value={areaId} onChange={(e) => setAreaId(e.target.value)}
                error={area && !areaInRange(area) ? "That area is outside our delivery area." : undefined}>
                <option value="">Choose your area</option>
                {AREAS.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.km} km)</option>)}
              </Field>
              {area && areaInRange(area) && <div className="mt-1.5"><Tag>In delivery area · {area.km} km</Tag></div>}
              <button type="button" onClick={() => { setUseArea(false); setLocating("idle"); }} className="mt-1 min-h-11 text-xs font-semibold underline underline-offset-[3px]">Use my location instead</button>
            </> : (
              <button type="button" onClick={() => setUseArea(true)} className="mt-1 min-h-11 text-xs font-semibold underline underline-offset-[3px]">Or pick your area</button>
            )}
          </fieldset>
          <Field label="House no., street, unit" placeholder="14 Acacia St., Unit 3" value={address} onChange={(e) => setAddress(e.target.value)} />
          <Field label="Landmark for the rider" hint="optional" placeholder="Blue gate beside the sari-sari store" value={note} onChange={(e) => setNote(e.target.value)} />
        </>}

        {activeMode === "ship" && <>
          <p className="mt-3 text-xs text-soft">Ships by courier in 2–4 days.</p>
          <Field label="Shipping address" placeholder="Full address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </>}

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
