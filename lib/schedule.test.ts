import { expect, test } from "vitest";
import type { Order, OrderStatus, Stop } from "./types";
import { applyTodayHours, seedStops, slotsFor, upcomingPublicStops } from "./schedule";

const now = new Date(2027, 0, 9, 11, 2);

test("seeds four stops relative to today", () => {
  const s = seedStops(now);
  expect(s.map((x) => [x.date, x.visibility])).toEqual([
    ["2027-01-09", "public"], ["2027-01-11", "public"], ["2027-01-12", "public"], ["2027-01-18", "private"]]);
});
test("today's stop is always open around now", () => {
  const t = applyTodayHours(seedStops(now), now).find((x) => x.isToday)!;
  expect([t.start, t.end]).toEqual(["10:00", "16:00"]);
});
test("today's hours follow a later load", () => {
  const later = new Date(2027, 0, 9, 19, 40);
  const t = applyTodayHours(seedStops(now), later).find((x) => x.isToday)!;
  expect([t.start, t.end]).toEqual(["18:00", "23:45"]);
});
test("today's slots start after prep time", () => {
  const stop = { id: "a", date: "2027-01-09", place: "x", start: "09:00", end: "15:00", visibility: "public" } as Stop;
  const s = slotsFor(stop, now, []);
  expect(s[0].time).toBe("11:30");
  expect(s.at(-1)!.time).toBe("14:45");
});
test("future stop has every slot", () => {
  const stop = { id: "b", date: "2027-01-11", place: "x", start: "10:00", end: "16:00", visibility: "public" } as Stop;
  expect(slotsFor(stop, now, [])).toHaveLength(24);
});
test("no slots after today's last slot", () => {
  const stop = { id: "a", date: "2027-01-09", place: "x", start: "09:00", end: "11:10", visibility: "public" } as Stop;
  expect(slotsFor(stop, now, [])).toEqual([]);
});
test("slot with 4 live orders is full; cancelled ones don't count", () => {
  const stop = { id: "b", date: "2027-01-11", place: "x", start: "10:00", end: "11:00", visibility: "public" } as Stop;
  const o = (status: OrderStatus) => ({ status, fulfilment: { mode: "pickup", stopId: "b", slot: "10:15" } }) as Order;
  const s = slotsFor(stop, now, [o("new"), o("making"), o("ready"), o("cancelled")]);
  expect(s.find((x) => x.time === "10:15")!.full).toBe(false);
  expect(slotsFor(stop, now, [o("new"), o("new"), o("new"), o("new")]).find((x) => x.time === "10:15")!.full).toBe(true);
});
test("upcoming public stops exclude private and far-off stops", () => {
  const list = upcomingPublicStops(applyTodayHours(seedStops(now), now), now);
  expect(list.map((x) => x.place)).toEqual(["Weekend Market, Main St.", "City Park", "Uptown Fair"]);
});
