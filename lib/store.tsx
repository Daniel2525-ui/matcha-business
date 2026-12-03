"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  addStayAction, advanceOrderAction, cancelOrderAction, confirmGcashAction, decideRequestAction, deleteStayAction,
  placeOrderAction, resetAction, setPausedAction, submitRequestAction, toggleSoldOutAction,
} from "@/app/actions";
import type { CheckoutInput } from "./checkout";
import { lineKey } from "./pricing";
import { stopsFrom } from "./schedule";
import type { Shared } from "./shared";
import { BAG_KEY, loadBag, loadMine, MINE_KEY } from "./state";
import type { BagLine, CateringRequest, Order, Stay, Stop } from "./types";

type RequestInput = Omit<CateringRequest, "id" | "createdAt" | "status">;
type PlaceResult = { ok: true; id: number } | { ok: false; errors: string[] };
type Sent = { ok: true } | { ok: false; errors: string[] };

interface Demo {
  ready: boolean; now: Date;
  /** Shared with every phone (from the database) plus this phone's bag. */
  state: Shared & { bag: BagLine[]; stops: Stop[] };
  /** Orders placed on this phone; customer pages show only these. */
  myOrders: Order[];
  addToBag(line: BagLine): void;
  setLine(index: number, line: BagLine | null): void;
  placeOrder(input: CheckoutInput): Promise<PlaceResult>;
  advanceOrder(id: number): Promise<void>;
  cancelOrder(id: number): Promise<void>;
  confirmGcash(id: number): Promise<void>;
  setPaused(v: boolean): Promise<void>;
  toggleSoldOut(id: string): Promise<void>;
  submitRequest(r: RequestInput): Promise<Sent>;
  decideRequest(id: string, accept: boolean): Promise<void>;
  addStay(s: Omit<Stay, "id" | "closed" | "visibility">): Promise<Sent>;
  deleteStay(id: string): Promise<void>;
  reset(): Promise<void>;
}

const POLL_MS = 5_000;
// Prerender must not read the clock; real time arrives after mount (ready=false until then).
const EPOCH = new Date(0);
const EMPTY: Shared = { orders: [], requests: [], stays: [], soldOut: [], paused: false };
const UNREACHABLE = "We couldn't reach the shop. Try again.";

const Ctx = createContext<Demo | null>(null);

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode: keep in memory */ }
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [now, setNow] = useState(EPOCH);
  const [shared, setShared] = useState<Shared>(EMPTY);
  const [bag, setBag] = useState<BagLine[]>([]);
  const [mine, setMine] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const bagRef = useRef(bag);
  // A poll that started before an action's result arrived must not overwrite that newer result.
  const version = useRef(0);

  const apply = useCallback((s: Shared) => { version.current++; setShared(s); setReady(true); }, []);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- hydrate from localStorage after mount: the server render can't see it */
    setNow(new Date());
    setBag((bagRef.current = loadBag(read(BAG_KEY))));
    setMine(loadMine(read(MINE_KEY)));
    /* eslint-enable react-hooks/set-state-in-effect */
    let stopped = false;
    const poll = async () => {
      const v = version.current;
      try {
        const res = await fetch("/api/shared", { cache: "no-store" });
        if (res.ok && !stopped && v === version.current) apply(await res.json());
      } catch { /* offline: keep the last data and try again next time */ }
    };
    void poll();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void poll(); }, POLL_MS);
    const tick = setInterval(() => setNow(new Date()), 30_000);
    const onVisible = () => { if (document.visibilityState === "visible") { setNow(new Date()); void poll(); } };
    const onStorage = (e: StorageEvent) => {
      if (e.key === BAG_KEY) setBag((bagRef.current = loadBag(e.newValue)));
      if (e.key === MINE_KEY) setMine(loadMine(e.newValue));
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);
    return () => {
      stopped = true; clearInterval(timer); clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
  }, [apply]);

  const changeBag = useCallback((fn: (b: BagLine[]) => BagLine[]) => {
    const next = fn(bagRef.current);
    bagRef.current = next;
    setBag(next);
    write(BAG_KEY, next);
  }, []);

  /** Owner taps: show the server's answer; if the shop can't be reached, the next poll catches up. */
  const run = useCallback(async (action: () => Promise<Shared>) => {
    try { apply(await action()); } catch (e) { console.error(e); }
  }, [apply]);

  const demo = useMemo<Demo>(() => ({
    ready, now,
    state: { ...shared, bag, stops: stopsFrom(shared.stays, now) },
    myOrders: shared.orders.filter((o) => mine.includes(o.id)),
    addToBag(line) {
      changeBag((b) => {
        const i = b.findIndex((l) => lineKey(l) === lineKey(line));
        return i < 0 ? [...b, line] : b.map((l, j) => (j === i ? { ...l, qty: l.qty + line.qty } : l));
      });
    },
    setLine(index, line) {
      changeBag((b) => b.flatMap((l, i) => (i !== index ? [l] : line && line.qty > 0 ? [line] : [])));
    },
    async placeOrder(input) {
      setNow(new Date());
      let r;
      try { r = await placeOrderAction(input, bagRef.current); } catch { return { ok: false, errors: [UNREACHABLE] }; }
      if (!r.ok) return r;
      apply(r.shared);
      changeBag(() => []);
      setMine((m) => { const next = [...m, r.id]; write(MINE_KEY, next); return next; });
      return { ok: true, id: r.id };
    },
    advanceOrder: (id) => run(() => advanceOrderAction(id)),
    cancelOrder: (id) => run(() => cancelOrderAction(id)),
    confirmGcash: (id) => run(() => confirmGcashAction(id)),
    setPaused: (v) => run(() => setPausedAction(v)),
    toggleSoldOut: (id) => run(() => toggleSoldOutAction(id)),
    async submitRequest(req) {
      try {
        const r = await submitRequestAction(req);
        if (!r.ok) return r;
        apply(r.shared);
        return { ok: true };
      } catch { return { ok: false, errors: [UNREACHABLE] }; }
    },
    decideRequest: (id, accept) => run(() => decideRequestAction(id, accept)),
    async addStay(stay) {
      try {
        const r = await addStayAction(stay);
        if (!r.ok) return r;
        apply(r.shared);
        return { ok: true };
      } catch { return { ok: false, errors: [UNREACHABLE] }; }
    },
    deleteStay: (id) => run(() => deleteStayAction(id)),
    reset: () => run(() => resetAction()),
  }), [ready, now, shared, bag, mine, apply, changeBag, run]);

  return <Ctx value={demo}>{children}</Ctx>;
}

export { stayInUse } from "./shared";

export function useDemo(): Demo {
  const d = useContext(Ctx);
  if (!d) throw new Error("useDemo must be used inside <DemoProvider>");
  return d;
}
