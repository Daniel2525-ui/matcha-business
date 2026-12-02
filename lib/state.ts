import { dateKey } from "./dates";
import { applyTodayHours, seedStops } from "./schedule";
import { SETTINGS } from "./settings";
import type { BagLine, CateringRequest, Order, Stop } from "./types";

export const STORAGE_KEY = "matcha-demo";

export interface DemoState {
  version: 1; seedDate: string; bag: BagLine[]; orders: Order[]; requests: CateringRequest[];
  stops: Stop[]; soldOut: string[]; paused: boolean; nextOrderId: number;
}

export function freshState(now: Date): DemoState {
  return {
    version: 1, seedDate: dateKey(now), bag: [], orders: [], requests: [],
    stops: applyTodayHours(seedStops(now), now),
    soldOut: ["coconut-cloud", "mochi", "hojicha-50"],
    paused: false, nextOrderId: SETTINGS.firstOrderId,
  };
}

const isComplete = (s: DemoState) =>
  [s.bag, s.orders, s.requests, s.stops, s.soldOut].every(Array.isArray) && typeof s.nextOrderId === "number";

/** Anything unreadable, outdated or from another day starts the demo over. */
export function loadState(raw: string | null, now: Date): DemoState {
  try {
    const s = raw ? (JSON.parse(raw) as DemoState) : null;
    if (s && s.version === 1 && s.seedDate === dateKey(now) && isComplete(s)) return { ...s, stops: applyTodayHours(s.stops, now) };
  } catch {}
  return freshState(now);
}
