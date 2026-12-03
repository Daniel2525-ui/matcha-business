import { expect, test } from "vitest";
import { feeFor } from "./checkout";
import { manilaNow } from "./dates";
import { bagSubtotal } from "./pricing";
import { checkOrder, checkRequest, checkStay, nextFor, parseBag, seedShared } from "./shared";
import { stopsFrom } from "./schedule";
import type { BagLine, Order } from "./types";

const now = new Date(2027, 0, 9, 11, 2);
const shared = seedShared(now);
const today = stopsFrom(shared.stays, now).find((s) => s.date === "2027-01-09" && s.visibility === "public")!;
const okLine: BagLine = { kind: "drink", drinkId: "classic-latte", qty: 1,
  choice: { temp: "iced", size: "M", milk: "oat", sweetness: 50, toppings: ["cream-foam"] } };
const okInput = { name: "Bea", phone: "0917 123 4567", payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } };
const okRequest = { date: "2027-01-20", start: "14:00", end: "17:00", venue: "Almont Hotel", guests: "50–100", payer: "guests", name: "Ana", phone: "0917 123 4567" };
const anOrder = { id: 1001, createdAt: "", lines: [okLine], fulfilment: okInput.fulfilment, name: "Bea", phone: "0917", payment: "at_pickup",
  subtotal: 0, fee: 0, total: 0, status: "new" } as Order;

test("manilaNow reads Philippine wall time from a UTC instant", () => {
  const d = manilaNow(new Date("2027-01-08T23:30:00Z")); // 7:30 AM on 9 Jan in Manila
  expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2027, 0, 9, 7, 30]);
});

test("unknown drink, bad qty or junk is not a bag", () => {
  expect(parseBag([{ ...okLine, drinkId: "nope" }])).toBeNull();
  expect(parseBag([{ ...okLine, qty: 0 }])).toBeNull();
  expect(parseBag([{ ...okLine, qty: 999 }])).toBeNull();
  expect(parseBag([{ ...okLine, choice: { ...okLine.choice, toppings: ["gold"] } }])).toBeNull();
  expect(parseBag("x")).toBeNull();
  expect(parseBag([])).toBeNull();
  expect(parseBag([okLine, { kind: "product", productId: "culinary-100", qty: 2 }])).toEqual([okLine, { kind: "product", productId: "culinary-100", qty: 2 }]);
});

test("server prices the order itself and ignores a sent price", () => {
  const r = checkOrder({ ...okInput, total: 1, subtotal: 1 }, [okLine], shared, now);
  expect(r.ok && r.row.total).toBe(bagSubtotal([okLine]) + feeFor(okInput.fulfilment as never));
  expect(r.ok && r.row).not.toHaveProperty("status");
});

test("over-long name or bad bag is rejected", () => {
  expect(checkOrder({ ...okInput, name: "a".repeat(5000) }, [okLine], shared, now)).toMatchObject({ ok: false });
  expect(checkOrder(okInput, [{ ...okLine, qty: 999 }], shared, now)).toMatchObject({ ok: false });
  expect(checkOrder("junk", [okLine], shared, now)).toMatchObject({ ok: false });
});

test("sold-out item on the server blocks the order", () =>
  expect(checkOrder(okInput, [okLine], { ...shared, soldOut: ["classic-latte"] }, now)).toMatchObject({ ok: false }));

test("server works out delivery distance from the pin, not the sent km", () => {
  const far = { mode: "delivery", address: "Blk 5", barangay: "Libertad", pin: { lat: 9.2, lng: 125.543, km: 1 } };
  const r = checkOrder({ ...okInput, payment: "cod", fulfilment: far }, [okLine], shared, now);
  expect(r).toMatchObject({ ok: false });
  expect(!r.ok && r.errors).toContain("That spot is outside our delivery area.");
});

test("a valid catering request passes; end must be an hour after start", () => {
  expect(checkRequest(okRequest, shared, now)).toMatchObject({ ok: true });
  expect(checkRequest({ ...okRequest, start: "19:00", end: "19:30" }, shared, now)).toMatchObject({ ok: false });
  expect(checkRequest({ ...okRequest, date: "2027-01-10" }, shared, now)).toMatchObject({ ok: false }); // under 7 days' notice
  expect(checkRequest({ ...okRequest, payer: "everyone" }, shared, now)).toMatchObject({ ok: false });
});

test("a schedule entry needs a place, sane dates and hours", () => {
  const ok = { place: "Mall", from: "2027-01-12", to: "2027-01-14", days: [1, 2], start: "10:00", end: "18:00" };
  expect(checkStay(ok, now)).toMatchObject({ ok: true });
  expect(checkStay({ ...ok, end: "09:00" }, now)).toMatchObject({ ok: false });
  expect(checkStay({ ...ok, from: "2027-01-01" }, now)).toMatchObject({ ok: false });
  expect(checkStay({ ...ok, days: [9] }, now)).toMatchObject({ ok: false });
});

test("a cancelled order has no next step", () => {
  expect(nextFor({ ...anOrder, status: "cancelled" })).toBeNull();
  expect(nextFor(anOrder)).toBe("making");
});
