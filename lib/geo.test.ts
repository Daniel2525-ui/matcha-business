import { expect, test } from "vitest";
import { addressFromOsm, kmBetween } from "./geo";

test("distance between two points in km", () => {
  expect(kmBetween({ lat: 14.6, lng: 121.0 }, { lat: 14.6, lng: 121.0 })).toBe(0);
  expect(kmBetween({ lat: 14.6, lng: 121.0 }, { lat: 14.618, lng: 121.0 })).toBeCloseTo(2.0, 1);
});
test("street and barangay from an OpenStreetMap address (real Butuan lookups)", () => {
  expect(addressFromOsm({ road: "North Montilla Boulevard", quarter: "San Ignacio", suburb: "Mahogany", village: "Banza", city: "Butuan" })).toBe("North Montilla Boulevard, San Ignacio");
  expect(addressFromOsm({ road: "Ester Luna Street", quarter: "Humabon", suburb: "Poblacion", city: "Butuan" })).toBe("Ester Luna Street, Humabon");
  expect(addressFromOsm({ neighbourhood: "Gabriel Village", suburb: "Libertad", city: "Butuan" })).toBe("Gabriel Village, Libertad");
  expect(addressFromOsm({ city: "Butuan" })).toBe("");
});
