import { expect, test } from "vitest";
import { kmBetween, pickBarangay } from "./geo";

test("distance between two points in km", () => {
  expect(kmBetween({ lat: 14.6, lng: 121.0 }, { lat: 14.6, lng: 121.0 })).toBe(0);
  expect(kmBetween({ lat: 14.6, lng: 121.0 }, { lat: 14.618, lng: 121.0 })).toBeCloseTo(2.0, 1);
});
test("barangay from an OpenStreetMap address (real Butuan lookups)", () => {
  expect(pickBarangay({ road: "North Montilla Boulevard", quarter: "San Ignacio", suburb: "Mahogany", village: "Banza", city: "Butuan" })).toBe("San Ignacio");
  expect(pickBarangay({ neighbourhood: "Gabriel Village", suburb: "Libertad", city: "Butuan" })).toBe("Libertad");
  expect(pickBarangay({ city: "Butuan" })).toBe("");
});
