import { expect, test } from "vitest";
import { kmBetween } from "./geo";

test("distance between two points in km", () => {
  expect(kmBetween({ lat: 14.6, lng: 121.0 }, { lat: 14.6, lng: 121.0 })).toBe(0);
  expect(kmBetween({ lat: 14.6, lng: 121.0 }, { lat: 14.618, lng: 121.0 })).toBeCloseTo(2.0, 1);
});
