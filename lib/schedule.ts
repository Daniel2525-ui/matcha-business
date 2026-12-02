import { addDays, dateKey, formatHM, nowMinutes, parseHM } from "./dates";
import { SETTINGS } from "./settings";
import type { Order, Stop } from "./types";

export function seedStops(now: Date): Stop[] {
  const today = dateKey(now);
  return [
    { id: "today", date: today, place: "Weekend Market, Main St.", start: "10:00", end: "16:00", visibility: "public", isToday: true },
    { id: "city-park", date: addDays(today, 2), place: "City Park", start: "10:00", end: "16:00", visibility: "public" },
    { id: "uptown-fair", date: addDays(today, 3), place: "Uptown Fair", start: "09:00", end: "14:00", visibility: "public" },
    { id: "office-event", date: addDays(today, 9), place: "Office event", start: "14:00", end: "17:00", visibility: "private" },
  ];
}

/** Keeps the seeded stop open around "now" whenever the demo is shown. */
export function applyTodayHours(stops: Stop[], now: Date): Stop[] {
  const start = Math.max(now.getHours() - 1, 0) * 60;
  const end = Math.min(start + 6 * 60, 23 * 60 + 45);
  return stops.map((s) => (s.isToday ? { ...s, date: dateKey(now), start: formatHM(start), end: formatHM(end) } : s));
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
