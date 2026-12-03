import { dateKey } from "./dates";
import { seedStays } from "./schedule";
import { SETTINGS } from "./settings";
import type { BagLine, CateringRequest, Order, Stay } from "./types";

export const STORAGE_KEY = "matcha-demo";

export interface DemoState {
  version: 3; seedDate: string; bag: BagLine[]; orders: Order[]; requests: CateringRequest[];
  stays: Stay[]; soldOut: string[]; paused: boolean; nextOrderId: number;
}

export function freshState(now: Date): DemoState {
  return {
    version: 3, seedDate: dateKey(now), bag: [], orders: [], requests: [],
    stays: seedStays(now),
    soldOut: ["coconut-cloud", "mochi", "hojicha-50"],
    paused: false, nextOrderId: SETTINGS.firstOrderId,
  };
}

const isComplete = (s: DemoState) =>
  [s.bag, s.orders, s.requests, s.stays, s.soldOut].every(Array.isArray) && typeof s.nextOrderId === "number";

/** Anything unreadable, outdated or from another day starts the demo over. */
export function loadState(raw: string | null, now: Date): DemoState {
  try {
    const s = raw ? (JSON.parse(raw) as DemoState) : null;
    if (s && s.version === 3 && s.seedDate === dateKey(now) && isComplete(s)) return s;
  } catch {}
  return freshState(now);
}
