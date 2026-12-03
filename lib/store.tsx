"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { feeFor, validateCheckout, type CheckoutInput } from "./checkout";
import { formatHM, parseHM } from "./dates";
import { bagSubtotal, lineKey } from "./pricing";
import { nextStatus, canCancel } from "./rules";
import { stopsFrom } from "./schedule";
import { freshState, loadState, STORAGE_KEY, type DemoState } from "./state";
import type { BagLine, CateringRequest, Stay, Stop } from "./types";

type RequestInput = Omit<CateringRequest, "id" | "createdAt" | "status">;
type PlaceResult = { ok: true; id: number } | { ok: false; errors: string[] };

interface Demo {
  ready: boolean; state: DemoState & { stops: Stop[] }; now: Date;
  addToBag(line: BagLine): void;
  setLine(index: number, line: BagLine | null): void;
  placeOrder(input: CheckoutInput): PlaceResult;
  advanceOrder(id: number): void;
  cancelOrder(id: number): void;
  confirmGcash(id: number): void;
  setPaused(v: boolean): void;
  toggleSoldOut(id: string): void;
  submitRequest(r: RequestInput): void;
  decideRequest(id: string, accept: boolean): void;
  addStay(s: Omit<Stay, "id" | "closed">): void;
  deleteStay(id: string): void;
  toggleClosed(stayId: string, date: string): void;
  reset(): void;
}

// Prerender must not read the clock; real time arrives after mount (ready=false until then).
const EPOCH = new Date(0);

const Ctx = createContext<Demo | null>(null);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function read(): string | null {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}
function write(s: DemoState) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch { /* private mode: keep in memory */ }
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [now, setNow] = useState(EPOCH);
  const [state, setState] = useState<DemoState>(() => freshState(EPOCH));
  const [ready, setReady] = useState(false);
  const ref = useRef(state);
  useLayoutEffect(() => { ref.current = state; }, [state]);

  useEffect(() => {
    // Hydrate from localStorage after mount: the server render can't see it.
    const t = new Date();
    /* eslint-disable react-hooks/set-state-in-effect */
    setNow(t);
    setState(loadState(read(), t));
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY) setState(loadState(e.newValue, new Date())); };
    window.addEventListener("storage", onStorage);
    // Ticking also rolls the demo to a new day and keeps today's stop open.
    const tick = setInterval(() => {
      const t = new Date();
      setNow(t);
      setState((s) => loadState(JSON.stringify(s), t));
    }, 30_000);
    return () => { window.removeEventListener("storage", onStorage); clearInterval(tick); };
  }, []);

  useEffect(() => { if (ready) write(state); }, [state, ready]);

  const update = useCallback((fn: (s: DemoState) => DemoState) => {
    const next = fn(ref.current);
    ref.current = next;
    setState(next);
  }, []);

  const demo = useMemo<Demo>(() => ({
    ready, now, state: { ...state, stops: stopsFrom(state.stays, now) },
    addToBag(line) {
      update((s) => {
        const i = s.bag.findIndex((l) => lineKey(l) === lineKey(line));
        const bag = i < 0 ? [...s.bag, line] : s.bag.map((l, j) => (j === i ? { ...l, qty: l.qty + line.qty } : l));
        return { ...s, bag };
      });
    },
    setLine(index, line) {
      update((s) => ({ ...s, bag: s.bag.flatMap((l, i) => (i !== index ? [l] : line && line.qty > 0 ? [line] : [])) }));
    },
    placeOrder(input) {
      const s = ref.current, t = new Date();
      const errors = validateCheckout(input, { ...s, stops: stopsFrom(s.stays, t), now: t });
      setNow(t); // re-render against the clock the order was checked with
      if (errors.length) return { ok: false, errors };
      const subtotal = bagSubtotal(s.bag), fee = feeFor(input.fulfilment), id = s.nextOrderId;
      update((st) => ({
        ...st, bag: [], nextOrderId: id + 1,
        orders: [...st.orders, { id, createdAt: t.toISOString(), lines: st.bag, ...input, name: input.name.trim(), subtotal, fee, total: subtotal + fee, status: "new" }],
      }));
      return { ok: true, id };
    },
    advanceOrder(id) {
      update((s) => ({ ...s, orders: s.orders.map((o) => { const n = o.id === id && nextStatus(o); return n ? { ...o, status: n } : o; }) }));
    },
    cancelOrder(id) {
      update((s) => ({ ...s, orders: s.orders.map((o) => (o.id === id && canCancel(o) ? { ...o, status: "cancelled" } : o)) }));
    },
    confirmGcash(id) {
      update((s) => ({ ...s, orders: s.orders.map((o) => (o.id === id && o.payment === "ewallet" ? { ...o, gcashReceived: true } : o)) }));
    },
    setPaused(v) { update((s) => ({ ...s, paused: v })); },
    toggleSoldOut(id) {
      update((s) => ({ ...s, soldOut: s.soldOut.includes(id) ? s.soldOut.filter((x) => x !== id) : [...s.soldOut, id] }));
    },
    submitRequest(r) {
      update((s) => ({ ...s, requests: [...s.requests, { ...r, id: newId(), createdAt: new Date().toISOString(), status: "pending" }] }));
    },
    decideRequest(id, accept) {
      update((s) => {
        const r = s.requests.find((x) => x.id === id);
        if (!r || r.status !== "pending") return s;
        const requests = s.requests.map((x) => (x.id === id ? { ...x, status: accept ? "accepted" as const : "declined" as const } : x));
        if (!accept) return { ...s, requests };
        const end = formatHM(Math.min(parseHM(r.start) + r.hours * 60, 23 * 60 + 59));
        const stay: Stay = { id: newId(), place: r.venue, from: r.date, to: r.date, days: [0, 1, 2, 3, 4, 5, 6], start: r.start, end, closed: [], visibility: "private", requestId: r.id };
        return { ...s, requests, stays: [...s.stays, stay] };
      });
    },
    addStay(stay) { update((s) => ({ ...s, stays: [...s.stays, { ...stay, id: newId(), closed: [] }] })); },
    deleteStay(id) {
      update((s) => (stayInUse(s, id) ? s : { ...s, stays: s.stays.filter((x) => x.id !== id) }));
    },
    toggleClosed(stayId, date) {
      update((s) => ({ ...s, stays: s.stays.map((x) => (x.id !== stayId ? x : { ...x, closed: x.closed.includes(date) ? x.closed.filter((d) => d !== date) : [...x.closed, date].sort() })) }));
    },
    reset() { update(() => freshState(new Date())); },
  }), [ready, state, now, update]);

  return <Ctx value={demo}>{children}</Ctx>;
}

/** Orders still counting on this stay (pickup stop ids are "<stayId>@<date>"). */
export const stayInUse = (s: DemoState, id: string) =>
  s.orders.some((o) => o.status !== "cancelled" && o.fulfilment.mode === "pickup" && o.fulfilment.stopId.startsWith(id + "@"));

export function useDemo(): Demo {
  const d = useContext(Ctx);
  if (!d) throw new Error("useDemo must be used inside <DemoProvider>");
  return d;
}
