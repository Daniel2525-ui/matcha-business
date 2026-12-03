"use client";
import { useState } from "react";
import { Field } from "@/components/Field";
import { Tag } from "@/components/Tag";
import { DRINKS, PRODUCTS, TOPPINGS } from "@/lib/catalog";
import { dateKey, dayMonth, to12h, weekday } from "@/lib/dates";
import { lineDetails, lineName } from "@/lib/describe";
import { mapsLink } from "@/lib/geo";
import { peso } from "@/lib/money";
import { ACTION_LABEL, canCancel, isFinished, nextStatus, STATUS_LABEL } from "@/lib/rules";
import { stayInUse, useDemo } from "@/lib/store";
import { daysLabel } from "@/lib/schedule";
import { OptionGrid } from "@/components/OptionGrid";
import type { Order, Stay, Stop } from "@/lib/types";

const btn = "min-h-11 flex-1 rounded border border-ink px-3 text-xs font-semibold";
const btnInk = btn + " bg-ink text-white";

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={onChange}
      className={`relative h-6 w-10 flex-none rounded-full transition-colors ${on ? "bg-matcha" : "bg-[#a8a290]"}`}>
      <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

function OrderRow({ o, stops }: { o: Order; stops: Stop[] }) {
  const { advanceOrder, cancelOrder, confirmGcash } = useDemo();
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText((o.gcashRef ?? "").replace(/\s/g, "")).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  const f = o.fulfilment;
  const how = f.mode === "pickup"
    ? (f.slot ? `Pickup ${to12h(f.slot)}` : `Pickup ${stops.find((s) => s.id === f.stopId)?.place ?? ""}`)
    : f.mode === "delivery" ? `Delivery · ${f.barangay}${f.pin ? ` · ${f.pin.km} km` : ""}` : "Ship";
  const next = nextStatus(o);
  const tone = o.status === "new" ? "warn" : "ok";
  return (
    <li className="border-b border-line py-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="num font-semibold">#{o.id} · {how} · {o.name}</span>
        <Tag tone={tone}>{o.status === "new" ? "New" : STATUS_LABEL[o.status]}</Tag>
      </div>
      <ul className="text-soft">
        {o.lines.map((l, i) => <li key={i}>{l.qty > 1 && `${l.qty} × `}{lineName(l)}{l.kind === "drink" && ` — ${lineDetails(l)}`}</li>)}
      </ul>
      {f.mode !== "pickup" && <p className="text-soft">{f.address}{f.mode === "delivery" && f.note && ` · ${f.note}`}{f.mode === "delivery" && f.pin && <> · <a href={mapsLink(f.pin)} target="_blank" rel="noreferrer" className="font-semibold text-ink underline underline-offset-[3px]">Open in Maps</a></>}</p>}
      <p className="num text-soft">{o.phone} · {peso(o.total)} · {o.payment === "ewallet" ? "GCash" : o.payment === "cod" ? "Cash on delivery" : "Pay at pickup"}</p>
      {o.payment === "ewallet" && o.status !== "cancelled" && (
        <div className={`mt-2 rounded px-3 py-2 ${o.gcashReceived ? "bg-matcha-tint text-matcha-ink" : "bg-amber-tint text-amber-ink"}`}>
          <p className="flex items-center justify-between gap-2">
            <b>{o.gcashReceived ? "GCash received" : "Check GCash"} · <span className="num">{peso(o.total)}</span></b>
            {!o.gcashReceived && <button onClick={() => confirmGcash(o.id)} className="min-h-9 text-xs font-semibold underline underline-offset-[3px]">Payment received</button>}
          </p>
          <p className="flex items-center justify-between gap-2">
            <span className="num">Ref. <b className="text-[15px] tracking-wide">{o.gcashRef ?? "—"}</b></span>
            {o.gcashRef && <button onClick={copy} className="min-h-9 text-xs font-semibold underline underline-offset-[3px]">{copied ? "Copied" : "Copy"}</button>}
          </p>
        </div>
      )}
      {(next || canCancel(o)) && (
        <div className="mt-2 flex gap-2">
          {next && <button className={btnInk} onClick={() => advanceOrder(o.id)}>{ACTION_LABEL[next]}</button>}
          {canCancel(o) && <button className={btn} onClick={() => cancelOrder(o.id)}>Cancel</button>}
        </div>
      )}
    </li>
  );
}

function Section({ title, orders, stops }: { title: string; orders: Order[]; stops: Stop[] }) {
  const live = orders.filter((o) => !isFinished(o));
  const done = orders.filter(isFinished);
  return (
    <section className="mt-4">
      <h2 className="text-xs font-semibold">{title}</h2>
      {live.length === 0 && <p className="py-2 text-soft">Nothing waiting.</p>}
      <ul>{live.map((o) => <OrderRow key={o.id} o={o} stops={stops} />)}</ul>
      {done.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer py-2 text-soft">Done ({done.length})</summary>
          <ul>{done.map((o) => <OrderRow key={o.id} o={o} stops={stops} />)}</ul>
        </details>
      )}
    </section>
  );
}

export function OrdersTab() {
  const { state, now, setPaused } = useDemo();
  const today = dateKey(now);
  const stopDate = (o: Order) => (o.fulfilment.mode === "pickup" ? state.stops.find((s) => s.id === (o.fulfilment as { stopId: string }).stopId)?.date : undefined);
  const slotOf = (o: Order) => (o.fulfilment.mode === "pickup" && o.fulfilment.slot) || "99";
  const todays = state.orders
    .filter((o) => o.fulfilment.mode === "delivery" || stopDate(o) === today)
    .sort((a, b) => slotOf(a).localeCompare(slotOf(b)) || a.id - b.id);
  const later = state.orders.filter((o) => o.fulfilment.mode === "pickup" && (stopDate(o) ?? "") > today);
  const days = [...new Set(later.map((o) => stopDate(o)!))].sort();
  const shipping = state.orders.filter((o) => o.fulfilment.mode === "ship");

  return (
    <>
      <div className="mt-3 flex items-center justify-between rounded border border-line bg-white px-3 py-2.5">
        <span><b>Pause online orders</b><span className="block text-xs text-soft">Stops new drink orders when the line is long.</span></span>
        <Switch on={state.paused} onChange={() => setPaused(!state.paused)} label="Pause online orders" />
      </div>
      <Section title="Today" orders={todays} stops={state.stops} />
      {days.map((d) => (
        <Section key={d} title={`${weekday(d, "long")} ${dayMonth(d)} · ${state.stops.find((s) => s.date === d && s.visibility === "public")?.place ?? ""}`}
          orders={later.filter((o) => stopDate(o) === d)} stops={state.stops} />
      ))}
      <Section title="Shipping" orders={shipping} stops={state.stops} />
    </>
  );
}

export function RequestsTab() {
  const { state, decideRequest } = useDemo();
  const list = [...state.requests].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending") || a.date.localeCompare(b.date));
  if (list.length === 0) return <p className="py-6 text-soft">No catering requests yet.</p>;
  return (
    <ul>
      {list.map((r) => (
        <li key={r.id} className="border-b border-line py-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="num font-semibold">{weekday(r.date)} {dayMonth(r.date)} · {r.venue}</span>
            <Tag tone={r.status === "pending" ? "warn" : "ok"}>{{ pending: "Request", accepted: "Accepted", declined: "Declined" }[r.status]}</Tag>
          </div>
          <p className="num text-soft">{to12h(r.start)} for {r.hours} hours · {r.guests} guests · {r.payer === "host" ? "host pays (send a package price)" : "each guest pays for their own drink"}</p>
          <p className="num text-soft">{r.name} · {r.phone}</p>
          {r.notes && <p className="text-soft">&ldquo;{r.notes}&rdquo;</p>}
          {r.status === "pending" && (
            <div className="mt-2 flex gap-2">
              <button className={btnInk} onClick={() => decideRequest(r.id, true)}>Accept</button>
              <button className={btn} onClick={() => decideRequest(r.id, false)}>Decline</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAME = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const range = (st: Stay) => (st.from === st.to ? `${weekday(st.from)} ${dayMonth(st.from)} (one day)` : `${dayMonth(st.from)} – ${dayMonth(st.to)}`);

export function ScheduleTab() {
  const { state, now, addStay, deleteStay, toggleClosed } = useDemo();
  const today = dateKey(now);
  const blank = { place: "", address: "", from: "", to: "", days: [0, 1, 2, 3, 4, 5, 6], start: "10:00", end: "19:00" };
  const [form, setForm] = useState(blank);
  const [closing, setClosing] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const stays = state.stays.filter((st) => st.to >= today).sort((a, b) => a.from.localeCompare(b.from) || a.start.localeCompare(b.start));
  const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setError(""); };

  const add = () => {
    if (!form.place.trim()) return setError("Add the place.");
    if (!form.from || form.from < today) return setError("Pick a start date from today on.");
    const to = form.to || form.from;
    if (to < form.from) return setError("The last day must be on or after the first day.");
    if (form.days.length === 0) return setError("Pick at least one open day.");
    if (form.end <= form.start) return setError("Closing time must be after opening time.");
    addStay({ place: form.place.trim(), address: form.address.trim() || undefined, from: form.from, to, days: form.days, start: form.start, end: form.end, visibility: "public" });
    setForm(blank);
  };

  return (
    <>
      <p className="mt-3 text-xs text-soft">Add a place for one day or a whole month. A one-day stop replaces the longer one that day; accepted catering events close the stand.</p>
      <ul className="mt-1">
        {stays.map((st) => (
          <li key={st.id} className="border-b border-line py-3">
            <div className="flex items-center justify-between gap-2">
              <span>
                <b className="num">{st.place}</b>
                <span className="num block text-soft">{range(st)} · {st.from !== st.to && `${daysLabel(st.days)}, `}{to12h(st.start)} – {to12h(st.end)}</span>
                {st.address && <span className="block text-soft">{st.address}</span>}
              </span>
              <span className="flex items-center gap-3">
                <Tag tone={st.visibility === "public" ? "ok" : "warn"}>{st.visibility === "public" ? "Public" : "Private"}</Tag>
                {st.visibility === "public" && !stayInUse(state, st.id) && (
                  <button onClick={() => deleteStay(st.id)} className="min-h-11 text-xs font-semibold underline underline-offset-[3px]">Delete</button>
                )}
              </span>
            </div>
            {st.visibility === "public" && st.from !== st.to && (
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                {st.closed.filter((d) => d >= today).map((d) => (
                  <button key={d} onClick={() => toggleClosed(st.id, d)} aria-label={`Reopen ${dayMonth(d)}`}
                    className="num rounded-[3px] bg-amber-tint px-1.5 py-1 text-amber-ink">Closed {weekday(d)} {dayMonth(d)} ×</button>
                ))}
                <input type="date" aria-label={`Close a day at ${st.place}`} min={today > st.from ? today : st.from} max={st.to}
                  value={closing[st.id] ?? ""} onChange={(e) => setClosing({ ...closing, [st.id]: e.target.value })}
                  className="min-h-9 rounded border border-line bg-white px-2" />
                <button disabled={!closing[st.id]} onClick={() => { toggleClosed(st.id, closing[st.id]); setClosing({ ...closing, [st.id]: "" }); }}
                  className="min-h-9 font-semibold underline underline-offset-[3px] disabled:text-soft disabled:no-underline">Close that day</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <section className="mt-5">
        <h2 className="text-xs font-semibold">Add a place</h2>
        <Field label="Place" placeholder="Market, mall, park" value={form.place} onChange={(e) => set({ place: e.target.value })} />
        <Field label="Address" hint="optional, for the map link" value={form.address} onChange={(e) => set({ address: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="First day" type="date" min={today} value={form.from} onChange={(e) => set({ from: e.target.value })} />
          <Field label="Last day" hint="blank = one day" type="date" min={form.from || today} value={form.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        <OptionGrid multi label="Open on" columns={7} value={form.days} onChange={(days) => set({ days })}
          options={WEEK.map((d) => ({ value: d, label: DAY_NAME[d].slice(0, 2) }))} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Opens" type="time" step={900} value={form.start} onChange={(e) => set({ start: e.target.value })} />
          <Field label="Closes" type="time" step={900} value={form.end} onChange={(e) => set({ end: e.target.value })} />
        </div>
        {error && <p role="alert" className="mt-2 text-xs text-[#9b3b1c]">{error}</p>}
        <button onClick={add} className="mt-4 min-h-11 w-full rounded bg-ink text-sm font-semibold text-white">Add place</button>
      </section>
    </>
  );
}

export function MenuTab() {
  const { state, toggleSoldOut } = useDemo();
  const groups = [
    { title: "Drinks", items: DRINKS },
    { title: "Toppings", items: TOPPINGS },
    { title: "Shop", items: PRODUCTS },
  ];
  return (
    <>
      {groups.map((g) => (
        <section key={g.title} className="mt-4">
          <h2 className="text-xs font-semibold">{g.title}</h2>
          <ul>
            {g.items.map((it) => {
              const available = !state.soldOut.includes(it.id);
              return (
                <li key={it.id} className="flex min-h-12 items-center justify-between border-b border-line">
                  <span>{it.name}<span className={`ml-2 text-xs ${available ? "text-soft" : "font-semibold text-amber-ink"}`}>{available ? "Available" : "Sold out"}</span></span>
                  <Switch on={available} onChange={() => toggleSoldOut(it.id)} label={`${it.name} available`} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
