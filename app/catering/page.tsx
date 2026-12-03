"use client";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { OptionGrid } from "@/components/OptionGrid";
import { TopBar } from "@/components/TopBar";
import { addDays, dateKey, formatHM, keyToDate, parseHM, to12h } from "@/lib/dates";
import { isCateringDateOpen } from "@/lib/rules";
import { GUESTS } from "@/lib/shared";
import { useDemo } from "@/lib/store";

const TIMES = Array.from({ length: 34 }, (_, i) => formatHM(7 * 60 + i * 30)); // 07:00–23:30
const START_TIMES = TIMES.filter((t) => t <= "20:00");
const endTimesAfter = (start: string) => TIMES.filter((t) => parseHM(t) >= parseHM(start) + 60); // at least 1 hour
const DAYS = 42;

type Form = { date: string; start: string; end: string; venue: string; guests: string; payer: "guests" | "host"; name: string; phone: string; notes: string };
const EMPTY: Form = { date: "", start: "14:00", end: "17:00", venue: "", guests: "", payer: "guests", name: "", phone: "", notes: "" };

function check(f: Form): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {};
  if (!f.date) e.date = "Pick a date.";
  if (!f.venue.trim()) e.venue = "Add the venue or address.";
  if (!f.guests) e.guests = "Pick about how many guests.";
  if (!f.name.trim()) e.name = "Add your name.";
  if (f.phone.replace(/\D/g, "").length < 7) e.phone = "Add a phone number we can reach.";
  return e;
}

export default function Catering() {
  const { ready, state, now, submitRequest } = useDemo();
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<ReturnType<typeof check>>({});
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined })); // a fixed field drops its error right away
  };

  const submit = async () => {
    if (sending) return;
    const e = check(f);
    if (f.date && !isCateringDateOpen(f.date, now, state.stops)) e.date = "That date was just booked. Pick another.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSending(true);
    const r = await submitRequest({ date: f.date, start: f.start, end: f.end, venue: f.venue.trim(), guests: f.guests, payer: f.payer, name: f.name.trim(), phone: f.phone, notes: f.notes.trim() || undefined });
    setSending(false);
    setServerErrors(r.ok ? [] : r.errors);
    if (r.ok) setSent(true);
  };

  if (sent) {
    return (
      <AppShell tabs>
        <TopBar title="Catering" />
        <div className="px-4 py-10 text-center">
          <p className="font-serif text-[22px]">Request sent</p>
          <p className="mx-auto mt-1 max-w-[30ch] text-soft">We reply within a day. Nothing is charged until we confirm.</p>
          <button onClick={() => { setF(EMPTY); setSent(false); }} className="mt-3 font-semibold underline underline-offset-[3px]">Send another</button>
        </div>
      </AppShell>
    );
  }

  const today = dateKey(now);
  const first = keyToDate(today);
  const lead = first.getDay(); // blank cells before today in the first week
  const days = ready ? Array.from({ length: DAYS }, (_, i) => addDays(today, i)) : [];
  const month = (k: string) => keyToDate(k).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <AppShell tabs>
      <TopBar title="Catering" />
      <div className="px-4 pb-6">
        <h1 className="font-serif text-[22px] leading-tight tracking-[-0.015em]">Bring the stand to your event</h1>
        <p className="text-soft">Weddings, offices, markets. We reply within a day. Nothing is charged until we confirm.</p>

        <fieldset className="mt-4">
          <legend className="mb-1.5 flex w-full justify-between text-xs font-semibold">
            Date <span className="font-normal text-soft">{days[0] && month(days[0])}{days.at(-1) && month(days.at(-1)!) !== month(days[0]) && ` – ${month(days.at(-1)!)}`}</span>
          </legend>
          <div className="num grid grid-cols-7 gap-1 text-center text-[11px]">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="font-semibold text-soft">{d}</span>)}
            {Array.from({ length: lead }, (_, i) => <span key={"b" + i} />)}
            {days.map((k) => {
              const open = isCateringDateOpen(k, now, state.stops);
              const on = f.date === k;
              return (
                <button key={k} type="button" disabled={!open} aria-pressed={on} onClick={() => set("date", k)}
                  aria-label={keyToDate(k).toDateString() + (open ? "" : ", unavailable")}
                  className={`min-h-9 rounded-[3px] ${on ? "bg-ink text-white" : open ? "hover:bg-paper-2" : "text-[#76735f] line-through"}`}>
                  {keyToDate(k).getDate() === 1 ? keyToDate(k).toLocaleDateString("en-US", { month: "short" }) + " 1" : keyToDate(k).getDate()}
                </button>
              );
            })}
          </div>
          {errors.date && <p className="mt-1 text-xs text-[#9b3b1c]">{errors.date}</p>}
          <p className="mt-1 text-xs text-soft">We need at least 7 days&apos; notice.</p>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <Field as="select" label="Start time" value={f.start} onChange={(e) => {
            const start = e.target.value;
            set("start", start);
            if (!endTimesAfter(start).includes(f.end)) set("end", endTimesAfter(start)[Math.min(4, endTimesAfter(start).length - 1)]); // keep the end after the start
          }}>
            {START_TIMES.map((t) => <option key={t} value={t}>{to12h(t)}</option>)}
          </Field>
          <Field as="select" label="End time" value={f.end} onChange={(e) => set("end", e.target.value)}>
            {endTimesAfter(f.start).map((t) => <option key={t} value={t}>{to12h(t)}</option>)}
          </Field>
        </div>
        <Field label="Venue" placeholder="Address or venue name" value={f.venue} onChange={(e) => set("venue", e.target.value)} error={errors.venue} />
        <OptionGrid label="About how many guests?" hint="a rough idea is fine" columns={4} value={f.guests} onChange={(v) => set("guests", v)}
          options={GUESTS.map((g) => ({ value: g, label: g }))} />
        {errors.guests && <p className="mt-1 text-xs text-[#9b3b1c]">{errors.guests}</p>}
        <OptionGrid label="Who pays for the drinks?" columns={2} value={f.payer} onChange={(v) => set("payer", v)}
          options={[{ value: "host", label: "The host", sub: "we'll send a package price" }, { value: "guests", label: "Guests", sub: "each guest pays for their own drink" }]} />
        <Field label="Your name" autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} error={errors.name} />
        <Field label="Phone" type="tel" autoComplete="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} error={errors.phone} />
        <Field as="textarea" label="Anything else?" hint="optional" rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
        {serverErrors.length > 0 && <ul role="alert" className="mt-4 list-disc pl-5 text-[#9b3b1c]">{serverErrors.map((m) => <li key={m}>{m}</li>)}</ul>}
        <Button className="mt-5" onClick={submit} disabled={!ready || sending}>{sending ? "Sending…" : "Send request"}</Button>
      </div>
    </AppShell>
  );
}
