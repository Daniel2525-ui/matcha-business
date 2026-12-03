import { expect, test } from "vitest";
import type { BagLine, Order } from "./types";
import { feeFor, validateCheckout } from "./checkout";
import { seedStays, stopsFrom } from "./schedule";

const now = new Date(2027, 0, 9, 11, 2);
const ctx = { bag: [] as BagLine[], orders: [] as Order[], stops: stopsFrom(seedStays(now), now), soldOut: [] as string[], paused: false, now };
const today = ctx.stops.find((s) => s.date === "2027-01-09")!;
const latte: BagLine = { kind: "drink", drinkId: "classic-latte", qty: 1,
  choice: { temp: "iced", size: "M", milk: "oat", sweetness: 50, toppings: ["cream-foam"] } };
const near = { lat: 8.96, lng: 125.543, km: 1.4 }, far = { lat: 9.02, lng: 125.543, km: 8.1 };
const deliver = (pin?: object) => ({ mode: "delivery" as const, address: "Blk 5 Lot 3", barangay: "Libertad", pin: pin as typeof near });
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
test("delivery: out of range spot, wrong payment", () => {
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: deliver(far) }, { ...ctx, bag: [latte] }))
    .toEqual(["That spot is outside our delivery area.", "Choose a payment that fits this order."]);
});
test("delivery after cutoff", () => {
  const late = new Date(2027, 0, 9, 15, 45); // ctx.stops has today 10:00–16:00; cutoff 15:30
  expect(validateCheckout({ ...base, payment: "cod", fulfilment: deliver(near) }, { ...ctx, bag: [latte], now: late }))
    .toEqual(["Delivery has closed for today."]);
});
test("delivery and shipping match the bag", () => {
  expect(validateCheckout({ ...base, payment: "cod", fulfilment: deliver(near) }, { ...ctx, bag: [powder] }))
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
  expect(feeFor(deliver(near))).toBe(60);
  expect(feeFor({ mode: "ship", address: "x" })).toBe(120);
  expect(feeFor({ mode: "pickup", stopId: "t" })).toBe(0);
});
test("GCash needs the reference number from the payment, letters allowed", () => {
  const ship = { mode: "ship", address: "x" } as const;
  expect(validateCheckout({ ...base, gcashRef: "", payment: "ewallet", fulfilment: ship }, { ...ctx, bag: [powder] }))
    .toEqual(["Enter the reference number from your GCash receipt."]);
  expect(validateCheckout({ ...base, gcashRef: "MRCJ 2024 0714", payment: "ewallet", fulfilment: ship }, { ...ctx, bag: [powder] })).toEqual([]);
  expect(validateCheckout({ ...base, gcashRef: "12-34", payment: "ewallet", fulfilment: ship }, { ...ctx, bag: [powder] }))
    .toEqual(["Enter the reference number from your GCash receipt."]);
  expect(validateCheckout({ ...base, gcashRef: "1234 567 890123", payment: "ewallet", fulfilment: ship }, { ...ctx, bag: [powder] })).toEqual([]);
  expect(validateCheckout({ ...base, gcashRef: "", payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }, { ...ctx, bag: [latte] })).toEqual([]);
});
test("pickup is for today only", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: "main@2027-01-10", slot: "11:30" } }, { ...ctx, bag: [latte] }))
    .toEqual(["We only take pickup orders for today."]));
test("delivery by map pin: near is fine, far is refused, no pin or barangay asks for it", () => {
  const go = (f: object) => validateCheckout({ ...base, payment: "cod", fulfilment: { ...deliver(near), ...f } }, { ...ctx, bag: [latte] });
  expect(go({})).toEqual([]);
  expect(go({ pin: far })).toEqual(["That spot is outside our delivery area."]);
  expect(go({ pin: undefined })).toEqual(["Set your delivery spot on the map."]);
  expect(go({ barangay: " " })).toEqual(["Add your barangay."]);
});
