import { addDays, dateKey, formatHM, nowMinutes, parseHM } from "./dates";
import { SETTINGS } from "./settings";
import type { Order, Stay, Stop } from "./types";

export function seedStays(now: Date): Stay[] {
  const today = dateKey(now), dow = now.getDay();
  const allBut = (off: number) => [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== off);
  return [
    // Butuan City placeholders; pins are approximate until the owner shares the real spots.
    { id: "main", place: "Guingona Park", address: "Downtown, Butuan City", lat: 8.9479, lng: 125.543, from: addDays(today, -10), to: addDays(today, 20),
      days: allBut((dow + 2) % 7), start: "10:00", end: "19:00", closed: [addDays(today, 5)], visibility: "public", demoOpen: true },
    { id: "city-park", place: "Libertad Night Market", address: "Libertad, Butuan City", lat: 8.944, lng: 125.513, from: addDays(today, 3), to: addDays(today, 3),
      days: allBut(-1), start: "09:00", end: "14:00", closed: [], visibility: "public" },
    { id: "uptown", place: "Mall pop-up, Libertad", address: "Libertad, Butuan City", lat: 8.947, lng: 125.517, from: addDays(today, 21), to: addDays(today, 51),
      days: allBut(1), start: "11:00", end: "20:00", closed: [], visibility: "public" },
    { id: "office-event", place: "Office event", from: addDays(today, 10), to: addDays(today, 10),
      days: allBut(-1), start: "14:00", end: "17:00", closed: [], visibility: "private" },
  ];
}

const covers = (s: Stay, day: string) => s.from <= day && day <= s.to && s.days.includes(new Date(`${day}T12:00`).getDay()) && !s.closed.includes(day);

/** One stop per open day for the next `days` days. Per day: a private event closes the stand; else a one-day stay beats a longer one. */
export function stopsFrom(stays: Stay[], now: Date, days = 60): Stop[] {
  const today = dateKey(now);
  // The demo keeps its seeded stand open around "now" whenever it's shown.
  const demoStart = Math.max(now.getHours() - 1, 0) * 60, demoEnd = Math.min(demoStart + 6 * 60, 23 * 60 + 45);
  const out: Stop[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    const here = stays.filter((s) => covers(s, day));
    const priv = here.filter((s) => s.visibility === "private");
    const oneDay = here.filter((s) => s.visibility === "public" && s.from === s.to);
    for (const s of priv.length ? priv : oneDay.length ? oneDay : here) {
      const demo = s.demoOpen && day === today;
      out.push({ id: `${s.id}@${day}`, stayId: s.id, date: day, place: s.place, address: s.address, lat: s.lat, lng: s.lng, visibility: s.visibility,
        start: demo ? formatHM(demoStart) : s.start, end: demo ? formatHM(demoEnd) : s.end });
    }
  }
  return out;
}

const isLong = (s: Stay) => s.visibility === "public" && s.from !== s.to;
export const currentStay = (stays: Stay[], now: Date) => { const t = dateKey(now); return stays.find((s) => isLong(s) && s.from <= t && t <= s.to); };
/** Public stays that start after today, soonest first. */
export const comingUp = (stays: Stay[], now: Date) =>
  stays.filter((s) => s.visibility === "public" && s.from > dateKey(now)).sort((a, b) => a.from.localeCompare(b.from));

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "Daily", "Tue–Sun", or "Mon, Wed, Fri". */
export function daysLabel(days: number[]): string {
  const set = new Set(days);
  if (set.size === 7) return "Daily";
  const first = [...set].find((d) => !set.has((d + 6) % 7));
  let run = 0;
  if (first !== undefined) while (run < 7 && set.has((first + run) % 7)) run++;
  if (first !== undefined && run === set.size && run > 2) return `${DAY[first]}–${DAY[(first + run - 1) % 7]}`;
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => set.has(d)).map((d) => DAY[d]).join(", ");
}

export const todayStop = (stops: Stop[], now: Date) =>
  stops.find((s) => s.visibility === "public" && s.date === dateKey(now));

export function upcomingPublicStops(stops: Stop[], now: Date): Stop[] {
  const from = dateKey(now), to = addDays(from, SETTINGS.pickupWindowDays - 1);
  return stops
    .filter((s) => s.visibility === "public" && s.date >= from && s.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

export function slotsFor(stop: Stop, now: Date, orders: Order[]): { time: string; full: boolean }[] {
  const step = SETTINGS.slotMin;
  let first = parseHM(stop.start);
  if (stop.date === dateKey(now)) first = Math.max(first, Math.ceil((nowMinutes(now) + SETTINGS.prepMin) / step) * step);
  const taken = new Map<string, number>();
  for (const o of orders) {
    const f = o.fulfilment;
    if (o.status !== "cancelled" && f.mode === "pickup" && f.stopId === stop.id && f.slot) taken.set(f.slot, (taken.get(f.slot) ?? 0) + 1);
  }
  const slots = [];
  for (let m = first; m <= parseHM(stop.end) - step; m += step) {
    const time = formatHM(m);
    slots.push({ time, full: (taken.get(time) ?? 0) >= SETTINGS.slotCapacity });
  }
  return slots;
}
