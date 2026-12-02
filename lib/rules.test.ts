import { expect, test } from "vitest";
import type { BagLine, Order, Stop } from "./types";
import { areaInRange, canCancel, deliveryStatus, isCateringDateOpen, nextStatus, statusFlow } from "./rules";

const now = new Date(2027, 0, 9, 11, 2);
const today = (start: string, end: string) => [{ id: "t", date: "2027-01-09", place: "M", start, end, visibility: "public" } as Stop];

test("delivery open mid-day", () => expect(deliveryStatus(today("10:00", "16:00"), now).ok).toBe(true));
test("delivery closes 30 min before close", () =>
  expect(deliveryStatus(today("09:00", "11:30"), now)).toEqual({ ok: false, reason: "Delivery has closed for today." }));
test("delivery off when no stop today", () =>
  expect(deliveryStatus([], now)).toEqual({ ok: false, reason: "We're not out today, so delivery is off." }));
test("delivery not yet open", () =>
  expect(deliveryStatus(today("12:00", "16:00"), now)).toEqual({ ok: false, reason: "Delivery starts when we open at 12:00 PM." }));
test("area range", () => {
  expect(areaInRange({ id: "a", name: "A", km: 5 })).toBe(true);
  expect(areaInRange({ id: "b", name: "B", km: 5.1 })).toBe(false);
});
test("catering needs 7 days notice and a free date", () => {
  const priv = [{ id: "p", date: "2027-01-20", place: "x", start: "14:00", end: "17:00", visibility: "private" } as Stop];
  expect(isCateringDateOpen("2027-01-15", now, priv)).toBe(false);
  expect(isCateringDateOpen("2027-01-16", now, priv)).toBe(true);
  expect(isCateringDateOpen("2027-01-20", now, priv)).toBe(false);
});
test("status flows", () => {
  const drink = [{ kind: "drink", drinkId: "usucha", qty: 1, choice: { temp: "hot", size: "S", sweetness: 0, toppings: [] } }] as BagLine[];
  const prod = [{ kind: "product", productId: "ceremonial-30", qty: 1 }] as BagLine[];
  expect(statusFlow({ lines: drink, fulfilment: { mode: "pickup", stopId: "t", slot: "12:00" } })).toEqual(["new", "making", "ready", "picked_up"]);
  expect(statusFlow({ lines: prod, fulfilment: { mode: "pickup", stopId: "t" } })).toEqual(["new", "packed", "picked_up"]);
  expect(statusFlow({ lines: drink, fulfilment: { mode: "delivery", areaId: "a", address: "x" } })).toEqual(["new", "making", "out", "delivered"]);
  expect(statusFlow({ lines: prod, fulfilment: { mode: "ship", address: "x" } })).toEqual(["new", "packed", "shipped"]);
});
test("next step and cancel", () => {
  const o = { lines: [{ kind: "product", productId: "ceremonial-30", qty: 1 }], fulfilment: { mode: "ship", address: "x" }, status: "new" } as Order;
  expect(nextStatus(o)).toBe("packed");
  expect(canCancel(o)).toBe(true);
  expect(nextStatus({ ...o, status: "shipped" })).toBeNull();
  expect(nextStatus({ ...o, status: "cancelled" })).toBeNull();
  expect(canCancel({ ...o, status: "packed" })).toBe(false);
});
