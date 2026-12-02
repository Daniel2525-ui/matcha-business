"use client";
import { useState } from "react";
import { Field } from "@/components/Field";
import { Tag } from "@/components/Tag";
import { AREAS, DRINKS, PRODUCTS, TOPPINGS } from "@/lib/catalog";
import { dateKey, dayMonth, to12h, weekday } from "@/lib/dates";
import { lineDetails, lineName } from "@/lib/describe";
import { peso } from "@/lib/money";
import { ACTION_LABEL, canCancel, isFinished, nextStatus, STATUS_LABEL } from "@/lib/rules";
import { useDemo } from "@/lib/store";
import type { Order, Stop } from "@/lib/types";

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
  const { advanceOrder, cancelOrder } = useDemo();
  const f = o.fulfilment;
  const how = f.mode === "pickup"
    ? (f.slot ? `Pickup ${to12h(f.slot)}` : `Pickup ${stops.find((s) => s.id === f.stopId)?.place ?? ""}`)
    : f.mode === "delivery" ? `Delivery · ${AREAS.find((a) => a.id === f.areaId)?.name}` : "Ship";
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
      {f.mode !== "pickup" && <p className="text-soft">{f.address}{f.mode === "delivery" && f.note && ` · ${f.note}`}</p>}
      <p className="num text-soft">{o.phone} · {peso(o.total)} · {o.payment === "ewallet" ? "Paid (demo)" : o.payment === "cod" ? "Cash on delivery" : "Pay at pickup"}</p>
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

export function ScheduleTab() {
  const { state, now, addStop, deleteStop } = useDemo();
  const [form, setForm] = useState({ date: "", place: "", start: "10:00", end: "16:00" });
  const [error, setError] = useState("");
  const today = dateKey(now);
  const stops = state.stops.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  const used = (id: string) => state.orders.some((o) => o.status !== "cancelled" && o.fulfilment.mode === "pickup" && o.fulfilment.stopId === id);

  const add = () => {
    if (!form.date || form.date < today) return setError("Pick today or a later date.");
    if (!form.place.trim()) return setError("Add the place.");
    if (form.end <= form.start) return setError("End time must be after the start.");
    addStop({ date: form.date, place: form.place.trim(), start: form.start, end: form.end, visibility: "public" });
    setForm({ ...form, place: "" });
    setError("");
  };

  return (
    <>
      <ul className="mt-2">
        {stops.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-2 border-b border-line py-3">
            <span>
              <b className="num">{s.date === today ? "Today" : `${weekday(s.date)} ${dayMonth(s.date)}`} · {s.place}</b>
              <span className="num block text-soft">{to12h(s.start)} – {to12h(s.end)}</span>
            </span>
            <span className="flex items-center gap-3">
              <Tag tone={s.visibility === "public" ? "ok" : "warn"}>{s.visibility === "public" ? "Public" : "Private"}</Tag>
              {s.visibility === "public" && !used(s.id) && (
                <button onClick={() => deleteStop(s.id)} className="min-h-11 text-xs font-semibold underline underline-offset-[3px]">Delete</button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <section className="mt-5">
        <h2 className="text-xs font-semibold">Add a stop</h2>
        <Field label="Date" type="date" min={today} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <Field label="Place" placeholder="Market, park, street" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Opens" type="time" step={900} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
          <Field label="Closes" type="time" step={900} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
        </div>
        {error && <p role="alert" className="mt-2 text-xs text-[#9b3b1c]">{error}</p>}
        <button onClick={add} className="mt-4 min-h-11 w-full rounded bg-ink text-sm font-semibold text-white">Add stop</button>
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
