import { expect, test } from "vitest";
import { deliveryKm, kmBetween } from "./geo";

test("distance between two points in km", () => {
  expect(kmBetween({ lat: 14.6, lng: 121.0 }, { lat: 14.6, lng: 121.0 })).toBe(0);
  expect(kmBetween({ lat: 14.6, lng: 121.0 }, { lat: 14.618, lng: 121.0 })).toBeCloseTo(2.0, 1);
});
test("delivery distance: real near the stand, pretend 2 km for demos far away", () => {
  const stand = { lat: 8.9479, lng: 125.543 }; // downtown Butuan
  expect(deliveryKm({ lat: 8.9749, lng: 125.543 }, stand)).toBeCloseTo(3.0, 1);
  expect(deliveryKm({ lat: 14.5547, lng: 121.0244 }, stand)).toBe(2); // Manila
  expect(deliveryKm({ lat: 14.5547, lng: 121.0244 })).toBe(2); // no stand pin set
});
