export interface Point { lat: number; lng: number }

/** Straight-line distance (haversine); roads are longer, so the delivery limit should allow for that. */
export function kmBetween(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const mapsLink = (p: Point) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

/** Real distance when the customer is near the stand; demos shown far from Butuan pretend the stand is 2 km away. */
export function deliveryKm(me: Point, stand?: Point): number {
  const km = stand ? kmBetween(me, stand) : Infinity;
  return km <= 50 ? Math.round(km * 10) / 10 : 2;
}
