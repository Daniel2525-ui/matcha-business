import { expect, test } from "vitest";
import { peso } from "./money";

test("formats whole pesos", () => {
  expect(peso(885)).toBe("₱885");
  expect(peso(1200)).toBe("₱1,200");
});
