import { expect, test } from "vitest";
import type { BagLine } from "./types";
import { bagHasDrinks, bagSubtotal, lineKey, linePrice, unavailableLines } from "./pricing";
import { defaultChoice, findDrink } from "./catalog";

const latte: BagLine = { kind: "drink", drinkId: "classic-latte", qty: 1,
  choice: { temp: "iced", size: "M", milk: "oat", sweetness: 50, toppings: ["cream-foam"] } };
const straw: BagLine = { kind: "drink", drinkId: "strawberry", qty: 1,
  choice: { temp: "iced", size: "L", milk: "fresh", sweetness: 25, toppings: [] } };
const powder: BagLine = { kind: "product", productId: "ceremonial-30", qty: 1 };

test("prices a customized latte", () => expect(linePrice(latte)).toBe(215));
test("prices large strawberry", () => expect(linePrice(straw)).toBe(220));
test("multiplies by quantity", () => expect(linePrice({ ...latte, qty: 2 })).toBe(430));
test("subtotal of mixed bag", () => expect(bagSubtotal([latte, straw, powder])).toBe(885));
test("same options → same key regardless of topping order", () => {
  const a = { ...latte, choice: { ...latte.choice, toppings: ["boba", "cream-foam"] } };
  const b = { ...latte, choice: { ...latte.choice, toppings: ["cream-foam", "boba"] } };
  expect(lineKey(a)).toBe(lineKey(b));
  expect(lineKey(a)).not.toBe(lineKey(latte));
});
test("bagHasDrinks", () => {
  expect(bagHasDrinks([powder])).toBe(false);
  expect(bagHasDrinks([powder, latte])).toBe(true);
});
test("flags lines with a sold-out drink, topping or product", () => {
  expect(unavailableLines([latte, straw, powder], ["cream-foam", "ceremonial-30"])).toEqual([0, 2]);
});
test("pure matcha drinks have no milk and defaults pick hot first", () => {
  const u = findDrink("usucha")!;
  expect(u.hasMilk).toBe(false);
  expect(defaultChoice(u).milk).toBeUndefined();
  expect(defaultChoice(findDrink("strawberry")!).temp).toBe("iced");
});
