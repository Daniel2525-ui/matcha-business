import { expect, test } from "vitest";
import { loadBag, loadMine } from "./state";
import type { BagLine } from "./types";

const okLine: BagLine = { kind: "product", productId: "culinary-100", qty: 2 };

test("an empty or broken saved bag is empty", () => {
  expect(loadBag(null)).toEqual([]);
  expect(loadBag("{bad")).toEqual([]);
  expect(loadBag(JSON.stringify({ not: "a bag" }))).toEqual([]);
});
test("a saved bag comes back", () => expect(loadBag(JSON.stringify([okLine]))).toEqual([okLine]));
test("a bag with an item no longer sold is dropped", () =>
  expect(loadBag(JSON.stringify([{ ...okLine, productId: "hojicha-50" }]))).toEqual([]));
test("my order numbers: only whole numbers survive", () => {
  expect(loadMine(null)).toEqual([]);
  expect(loadMine("[1001, 1002]")).toEqual([1001, 1002]);
  expect(loadMine('[1001, "x", 2.5]')).toEqual([1001]);
  expect(loadMine("oops")).toEqual([]);
});
