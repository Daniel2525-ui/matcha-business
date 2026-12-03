"use server";
// Every action is a public POST endpoint: arguments are untrusted, rows are re-read before any change.
// No owner login for the demo (decided), so owner actions are open to anyone with the link.
import { manilaNow } from "@/lib/dates";
import * as db from "@/lib/db";
import { cancellable, checkOrder, checkRequest, checkStay, isCatalogId, nextFor, stayInUse, type Shared } from "@/lib/shared";
import type { Stay } from "@/lib/types";

const UNREACHABLE = "We couldn't reach the shop. Try again.";
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const newId = () => crypto.randomUUID();

export async function loadAction(): Promise<Shared> { return db.loadShared(); }

export async function placeOrderAction(input: unknown, bag: unknown): Promise<{ ok: true; id: number; shared: Shared } | { ok: false; errors: string[] }> {
  try {
    const shared = await db.loadShared();
    const r = checkOrder(input, bag, shared, manilaNow());
    if (!r.ok) return r;
    const id = await db.insertOrder(r.row);
    return { ok: true, id, shared: await db.loadShared() };
  } catch (e) {
    console.error("placeOrder failed", e);
    return { ok: false, errors: [UNREACHABLE] };
  }
}

async function withOrder(id: unknown, change: (o: Shared["orders"][number]) => Parameters<typeof db.setOrder>[1] | null): Promise<Shared> {
  const shared = await db.loadShared();
  const o = isId(id) ? shared.orders.find((x) => x.id === id) : undefined;
  const patch = o && change(o);
  if (!o || !patch) return shared;
  await db.setOrder(o.id, patch);
  return db.loadShared();
}
export async function advanceOrderAction(id: unknown) { return withOrder(id, (o) => { const n = nextFor(o); return n && o.status !== "cancelled" ? { status: n } : null; }); }
export async function cancelOrderAction(id: unknown) { return withOrder(id, (o) => (cancellable(o) ? { status: "cancelled" } : null)); }
export async function confirmGcashAction(id: unknown) { return withOrder(id, (o) => (o.payment === "ewallet" ? { gcashReceived: true } : null)); }

export async function setPausedAction(v: unknown): Promise<Shared> {
  if (typeof v === "boolean") await db.setSettings({ paused: v });
  return db.loadShared();
}
export async function toggleSoldOutAction(id: unknown): Promise<Shared> {
  if (!isCatalogId(id)) return db.loadShared();
  const { soldOut } = await db.loadShared();
  await db.setSettings({ soldOut: soldOut.includes(id as string) ? soldOut.filter((x) => x !== id) : [...soldOut, id as string] });
  return db.loadShared();
}

export async function submitRequestAction(raw: unknown): Promise<{ ok: true; shared: Shared } | { ok: false; errors: string[] }> {
  try {
    const r = checkRequest(raw, await db.loadShared(), manilaNow());
    if (!r.ok) return r;
    await db.insertRequest(r.row);
    return { ok: true, shared: await db.loadShared() };
  } catch (e) {
    console.error("submitRequest failed", e);
    return { ok: false, errors: [UNREACHABLE] };
  }
}

export async function decideRequestAction(id: unknown, accept: unknown): Promise<Shared> {
  const shared = await db.loadShared();
  const r = shared.requests.find((x) => x.id === id);
  if (!r || r.status !== "pending" || typeof accept !== "boolean") return shared;
  const stay: Stay | undefined = accept
    ? { id: newId(), place: r.venue, from: r.date, to: r.date, days: [0, 1, 2, 3, 4, 5, 6], start: r.start, end: r.end, closed: [], visibility: "private", requestId: r.id }
    : undefined;
  await db.decide(r.id, accept ? "accepted" : "declined", stay);
  return db.loadShared();
}

export async function addStayAction(raw: unknown): Promise<{ ok: true; shared: Shared } | { ok: false; errors: string[] }> {
  const r = checkStay(raw, manilaNow());
  if (!r.ok) return r;
  await db.insertStay({ ...r.row, id: newId(), closed: [] });
  return { ok: true, shared: await db.loadShared() };
}
export async function deleteStayAction(id: unknown): Promise<Shared> {
  const shared = await db.loadShared();
  if (typeof id === "string" && shared.stays.some((s) => s.id === id) && !stayInUse(shared, id)) await db.removeStay(id);
  return db.loadShared();
}

export async function resetAction(): Promise<Shared> {
  await db.resetAll(manilaNow());
  return db.loadShared();
}
