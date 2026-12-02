import { expect, test } from "vitest";
import { freshState, loadState } from "./state";

const now = new Date(2027, 0, 9, 11, 2);

test("fresh state when nothing stored", () => expect(loadState(null, now)).toEqual(freshState(now)));
test("fresh state on corrupt data", () => expect(loadState("{not json", now).seedDate).toBe("2027-01-09"));
test("fresh state on old version", () =>
  expect(loadState(JSON.stringify({ ...freshState(now), version: 0, paused: true }), now).paused).toBe(false));
test("resets when seeded on another day", () => {
  const old = { ...freshState(new Date(2027, 0, 8, 9)), nextOrderId: 1050 };
  expect(loadState(JSON.stringify(old), now).nextOrderId).toBe(1001);
});
test("keeps same-day data and moves today's hours", () => {
  const saved = { ...freshState(new Date(2027, 0, 9, 8, 0)), paused: true };
  const s = loadState(JSON.stringify(saved), new Date(2027, 0, 9, 18, 5));
  expect(s.paused).toBe(true);
  expect(s.stops.find((x) => x.isToday)!.start).toBe("17:00");
});
test("fresh state when today's data is missing parts", () => {
  const broken: Record<string, unknown> = { ...freshState(now), paused: true };
  delete broken.bag;
  expect(loadState(JSON.stringify(broken), now)).toEqual(freshState(now));
  expect(loadState(JSON.stringify({ ...freshState(now), orders: null }), now).orders).toEqual([]);
});
