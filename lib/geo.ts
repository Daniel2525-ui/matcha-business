export interface Point { lat: number; lng: number }

/** Straight-line distance (haversine); roads are longer, so the delivery limit should allow for that. */
export function kmBetween(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const mapsLink = (p: Point) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;


/** "Street, Barangay" from an OpenStreetMap address. Butuan barangays sit in "quarter" when the spot has one, else "suburb". */
export function addressFromOsm(a: Record<string, string | undefined>): string {
  const street = a.road ?? a.neighbourhood, barangay = a.quarter ?? a.suburb ?? a.village;
  return [street, barangay].filter(Boolean).join(", ");
}

/** Street and barangay for a map spot via OpenStreetMap's free lookup (about 1 request a second; fine for a demo). */
export async function lookupAddress(p: Point, signal: AbortSignal): Promise<string> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${p.lat}&lon=${p.lng}&zoom=18&addressdetails=1&accept-language=en`;
  const res = await fetch(url, { signal });
  if (!res.ok) return "";
  return addressFromOsm((await res.json()).address ?? {});
}
