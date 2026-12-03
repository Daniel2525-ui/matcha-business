import { expect, test } from "vitest";
import type { BagLine, Order } from "./types";
import { feeFor, validateCheckout } from "./checkout";
import { seedStays, stopsFrom } from "./schedule";
import { AREAS } from "./catalog";

const now = new Date(2027, 0, 9, 11, 2);
const ctx = { bag: [] as BagLine[], orders: [] as Order[], stops: stopsFrom(seedStays(now), now), soldOut: [] as string[], paused: false, now };
const today = ctx.stops.find((s) => s.date === "2027-01-09")!;
const latte: BagLine = { kind: "drink", drinkId: "classic-latte", qty: 1,
  choice: { temp: "iced", size: "M", milk: "oat", sweetness: 50, toppings: ["cream-foam"] } };
const powder: BagLine = { kind: "product", productId: "ceremonial-30", qty: 1 };
const base = { name: "Bea", phone: "0917 123 4567" , gcashRef: "1234567890123" };

test("valid pickup", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }, { ...ctx, bag: [latte] })).toEqual([]));
test("empty bag", () =>
  expect(validateCheckout({ ...base, payment: "ewallet", fulfilment: { mode: "ship", address: "x" } }, ctx)).toEqual(["Your order is empty."]));
test("rejects a time that isn't on the schedule", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:07" } }, { ...ctx, bag: [latte] })).toEqual(["Choose a pickup time."]));
test("says so when the chosen time has just passed", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:15" } }, { ...ctx, bag: [latte] })).toEqual(["That time has passed. Pick another."]));
test("rejects a full slot", () => {
  const full = Array.from({ length: 4 }, () => ({ status: "new", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }) as Order);
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }, { ...ctx, bag: [latte], orders: full }))
    .toEqual(["That time just filled up. Pick another."]);
});
test("rejects a private or unknown stop", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: "office-event", slot: "14:00" } }, { ...ctx, bag: [latte] }))
    .toEqual(["Choose a pickup stop."]));
test("paused blocks drinks but not shop-only shipping", () => {
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }, { ...ctx, bag: [latte], paused: true }))
    .toContain("We've paused drink orders for a moment. Try again soon.");
  expect(validateCheckout({ ...base, payment: "ewallet", fulfilment: { mode: "ship", address: "14 Acacia St." } }, { ...ctx, bag: [powder], paused: true })).toEqual([]);
});
test("shop-only pickup needs no slot", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id } }, { ...ctx, bag: [powder] })).toEqual([]));
test("sold-out line blocks order", () =>
  expect(validateCheckout({ ...base, payment: "ewallet", fulfilment: { mode: "ship", address: "x" } }, { ...ctx, bag: [powder], soldOut: ["ceremonial-30"] }))
    .toEqual(["Some items sold out. Remove them from your order."]));
test("delivery: out of range area, wrong payment", () => {
  const far = AREAS.find((a) => a.km > 5)!;
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "delivery", areaId: far.id, address: "x" } }, { ...ctx, bag: [latte] }))
    .toEqual(["That area is outside our delivery area.", "Choose a payment that fits this order."]);
});
test("delivery after cutoff", () => {
  const late = new Date(2027, 0, 9, 15, 45); // ctx.stops has today 10:00–16:00; cutoff 15:30
  const near = AREAS.find((a) => a.km <= 5)!;
  expect(validateCheckout({ ...base, payment: "cod", fulfilment: { mode: "delivery", areaId: near.id, address: "x" } }, { ...ctx, bag: [latte], now: late }))
    .toEqual(["Delivery has closed for today."]);
});
test("delivery and shipping match the bag", () => {
  const near = AREAS.find((a) => a.km <= 5)!;
  expect(validateCheckout({ ...base, payment: "cod", fulfilment: { mode: "delivery", areaId: near.id, address: "x" } }, { ...ctx, bag: [powder] }))
    .toEqual(["Delivery is for drink orders. Choose shipping instead."]);
  expect(validateCheckout({ ...base, payment: "ewallet", fulfilment: { mode: "ship", address: "x" } }, { ...ctx, bag: [latte, powder] }))
    .toEqual(["Shipping is for shop items only."]);
});
test("address required", () =>
  expect(validateCheckout({ ...base, payment: "ewallet", fulfilment: { mode: "ship", address: "  " } }, { ...ctx, bag: [powder] })).toEqual(["Add your address."]));
test("contact details", () =>
  expect(validateCheckout({ name: " ", phone: "123", gcashRef: "1234567890123", payment: "ewallet", fulfilment: { mode: "ship", address: "x" } }, { ...ctx, bag: [powder] }))
    .toEqual(["Add your name.", "Add a phone number we can reach."]));
test("fees", () => {
  expect(feeFor({ mode: "delivery", areaId: "a", address: "x" })).toBe(60);
  expect(feeFor({ mode: "ship", address: "x" })).toBe(120);
  expect(feeFor({ mode: "pickup", stopId: "t" })).toBe(0);
});
test("GCash needs the 13-digit reference number from the payment", () => {
  const ship = { mode: "ship", address: "x" } as const;
  expect(validateCheckout({ ...base, gcashRef: "", payment: "ewallet", fulfilment: ship }, { ...ctx, bag: [powder] }))
    .toEqual(["Enter the 13-digit reference number from your GCash payment."]);
  expect(validateCheckout({ ...base, gcashRef: "1234 567 890123", payment: "ewallet", fulfilment: ship }, { ...ctx, bag: [powder] })).toEqual([]);
  expect(validateCheckout({ ...base, gcashRef: "", payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }, { ...ctx, bag: [latte] })).toEqual([]);
});
test("pickup is for today only", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: "main@2027-01-10", slot: "11:30" } }, { ...ctx, bag: [latte] }))
    .toEqual(["We only take pickup orders for today."]));
test("delivery by shared location: near is fine, far is refused, nothing shared asks for it", () => {
  const go = (extra: object) => validateCheckout({ ...base, payment: "cod", fulfilment: { mode: "delivery", address: "14 Acacia St.", ...extra } }, { ...ctx, bag: [latte] });
  expect(go({ pin: { lat: 14.6, lng: 121, km: 2.3 } })).toEqual([]);
  expect(go({ pin: { lat: 14.6, lng: 121, km: 7.9 } })).toEqual(["That area is outside our delivery area."]);
  expect(go({})).toEqual(["Share your location or pick your area."]);
});
