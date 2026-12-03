"use client";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap } from "leaflet";
import { useEffect, useEffectEvent, useRef } from "react";
import type { Point } from "@/lib/geo";

/** Map with a fixed centre pin, as in Grab or Foodpanda: the customer drags the map, not the pin. */
export function PinMap({ center, onMove, children }: { center: Point; onMove: (p: Point) => void; children?: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const moved = useEffectEvent((p: Point) => onMove(p));

  useEffect(() => {
    let cancelled = false;
    // Leaflet touches window on import, so load it in the browser only.
    import("leaflet").then((L) => {
      if (cancelled || !el.current) return;
      const m = L.map(el.current, { zoomControl: false }).setView([center.lat, center.lng], 16);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
      m.on("moveend", () => { const c = m.getCenter(); moved({ lat: c.lat, lng: c.lng }); });
      map.current = m;
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create the map once; recentring is the effect below
  }, []);

  useEffect(() => {
    const m = map.current;
    if (m && m.getCenter().distanceTo([center.lat, center.lng]) > 1) m.setView([center.lat, center.lng], 17);
  }, [center.lat, center.lng]);

  return (
    <div className="relative isolate h-56 overflow-hidden rounded border border-line">
      <div ref={el} className="absolute inset-0" aria-label="Map: drag to put the pin on your spot" role="application" />
      <svg viewBox="0 0 24 32" aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-[1000] h-9 w-7 -translate-x-1/2 -translate-y-full drop-shadow">
        <path d="M12 31s10-11.2 10-19A10 10 0 0 0 2 12c0 7.8 10 19 10 19Z" className="fill-matcha" stroke="#fff" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="3.6" fill="#fff" />
      </svg>
      {children && <div className="absolute bottom-3 left-3 z-[1000]">{children}</div>}
    </div>
  );
}
