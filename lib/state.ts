// What stays on this phone: the order being built and the numbers of orders placed here.
import { parseBag } from "./shared";
import type { BagLine } from "./types";

export const BAG_KEY = "matcha-bag";
export const MINE_KEY = "matcha-my-orders";

const parse = (raw: string | null): unknown => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };

/** A saved bag that no longer checks out (old items, tampering) is dropped whole. */
export const loadBag = (raw: string | null): BagLine[] => parseBag(parse(raw)) ?? [];

export function loadMine(raw: string | null): number[] {
  const v = parse(raw);
  return Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : [];
}
