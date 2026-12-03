import { expect, test } from "vitest";
import type { Order, OrderStatus, Stop } from "./types";
import { comingUp, currentStay, daysLabel, seedStays, slotsFor, stopsFrom, upcomingPublicStops } from "./schedule";

const now = new Date(2027, 0, 9, 11, 2); // a Saturday
const stays = seedStays(now);
const stops = stopsFrom(stays, now);
const on = (date: string) => stops.filter((s) => s.date === date).map((s) => s.place);

test("a long stay becomes one stop per open day, with ids pointing back to it", () => {
  expect(stops.filter((s) => s.stayId === "main").slice(0, 2).map((s) => s.id)).toEqual(["main@2027-01-09", "main@2027-01-10"]);
});
test("the stay's closed weekday has no stop", () => expect(on("2027-01-11")).toEqual([]));
test("a one-day stay replaces the long stay that day", () => expect(on("2027-01-12")).toEqual(["City Park Market"]));
test("a closed day has no stop", () => expect(on("2027-01-14")).toEqual([]));
test("a private event closes the stand that day", () => expect(on("2027-01-19")).toEqual(["Office event"]));
test("covers enough days for the catering calendar (42 days)", () => {
  const event = { ...stays.find((s) => s.id === "office-event")!, from: "2027-02-19", to: "2027-02-19" };
  expect(stopsFrom([event], now).map((s) => s.date)).toEqual(["2027-02-19"]);
});
test("today's stop is always open around now", () => {
  const t = stops.find((s) => s.date === "2027-01-09")!;
  expect([t.start, t.end]).toEqual(["10:00", "16:00"]);
});
test("today's hours follow a later load", () => {
  const t = stopsFrom(stays, new Date(2027, 0, 9, 19, 40)).find((s) => s.date === "2027-01-09")!;
  expect([t.start, t.end]).toEqual(["18:00", "23:45"]);
});
test("other days keep the stay's own hours", () => {
  const t = stops.find((s) => s.date === "2027-01-10")!;
  expect([t.start, t.end]).toEqual(["10:00", "19:00"]);
});
test("current stay and what's coming up", () => {
  expect(currentStay(stays, now)!.id).toBe("main");
  expect(comingUp(stays, now).map((s) => s.place)).toEqual(["City Park Market", "Uptown Mall, ground floor"]);
});
test("open days read naturally", () => {
  expect(daysLabel([0, 1, 2, 3, 4, 5, 6])).toBe("Daily");
  expect(daysLabel([0, 2, 3, 4, 5, 6])).toBe("Tue–Sun");
  expect(daysLabel([5, 6, 0])).toBe("Fri–Sun");
  expect(daysLabel([1, 3, 5])).toBe("Mon, Wed, Fri");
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
  expect(upcomingPublicStops(stops, now).map((x) => x.date)).toEqual(["2027-01-09", "2027-01-10", "2027-01-12", "2027-01-13", "2027-01-15"]);
});
