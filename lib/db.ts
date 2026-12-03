import "server-only";
import { neon } from "@neondatabase/serverless";
import { manilaNow } from "./dates";
import { seedShared, type Shared } from "./shared";
import type { CateringRequest, Order, OrderStatus, Stay } from "./types";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. Run: vercel env pull .env.local --yes");
export const sql = neon(process.env.DATABASE_URL);

type Row = Record<string, unknown>;
const iso = (v: unknown) => new Date(v as string).toISOString();

const toOrder = (r: Row): Order => ({
  id: r.id as number, createdAt: iso(r.created_at), lines: r.lines as Order["lines"], fulfilment: r.fulfilment as Order["fulfilment"],
  name: r.name as string, phone: r.phone as string, payment: r.payment as Order["payment"],
  ...(r.gcash_ref ? { gcashRef: r.gcash_ref as string } : {}), gcashReceived: r.gcash_received as boolean,
  subtotal: r.subtotal as number, fee: r.fee as number, total: r.total as number, status: r.status as OrderStatus,
});
const toRequest = (r: Row): CateringRequest => ({
  id: r.id as string, createdAt: iso(r.created_at), date: r.date as string, start: r.start_time as string, end: r.end_time as string,
  venue: r.venue as string, guests: r.guests as string, payer: r.payer as CateringRequest["payer"], name: r.name as string, phone: r.phone as string,
  ...(r.notes ? { notes: r.notes as string } : {}), status: r.status as CateringRequest["status"],
});

/** Sample schedule and settings; "on conflict" makes two first visits at once harmless. */
const seedQueries = (now: Date) => {
  const s = seedShared(now);
  return [
    ...s.stays.map((st) => sql`insert into stays (id, data) values (${st.id}, ${JSON.stringify(st)}::jsonb) on conflict do nothing`),
    sql`insert into settings (id, sold_out, paused) values (1, ${s.soldOut}, ${s.paused}) on conflict do nothing`,
  ];
};

export async function loadShared(): Promise<Shared> {
  const [orders, requests, firstStays, firstSettings] = await sql.transaction([
    sql`select * from orders order by id`,
    sql`select * from requests order by created_at`,
    sql`select data from stays`,
    sql`select sold_out, paused from settings where id = 1`,
  ]);
  let stays = firstStays, settings = firstSettings;
  if (settings.length === 0) {
    await sql.transaction(seedQueries(manilaNow()));
    [stays, settings] = await sql.transaction([sql`select data from stays`, sql`select sold_out, paused from settings where id = 1`]);
  }
  return {
    orders: orders.map(toOrder), requests: requests.map(toRequest), stays: stays.map((r) => r.data as Stay),
    soldOut: settings[0].sold_out as string[], paused: settings[0].paused as boolean,
  };
}

export async function insertOrder(o: Omit<Order, "id" | "createdAt" | "status">): Promise<number> {
  const [r] = await sql`insert into orders (lines, fulfilment, name, phone, payment, gcash_ref, subtotal, fee, total)
    values (${JSON.stringify(o.lines)}::jsonb, ${JSON.stringify(o.fulfilment)}::jsonb, ${o.name}, ${o.phone}, ${o.payment},
            ${o.gcashRef ?? null}, ${o.subtotal}, ${o.fee}, ${o.total}) returning id`;
  return r.id as number;
}

export async function setOrder(id: number, patch: { status?: OrderStatus; gcashReceived?: boolean }) {
  if (patch.status) await sql`update orders set status = ${patch.status} where id = ${id}`;
  if (patch.gcashReceived) await sql`update orders set gcash_received = true where id = ${id}`;
}

export async function insertRequest(r: Omit<CateringRequest, "id" | "createdAt" | "status">) {
  await sql`insert into requests (id, date, start_time, end_time, venue, guests, payer, name, phone, notes)
    values (${crypto.randomUUID()}, ${r.date}, ${r.start}, ${r.end}, ${r.venue}, ${r.guests}, ${r.payer}, ${r.name}, ${r.phone}, ${r.notes ?? null})`;
}

/** Accepting a request also books the private stay, in one step. */
export async function decide(id: string, status: "accepted" | "declined", stay?: Stay) {
  await sql.transaction([
    sql`update requests set status = ${status} where id = ${id} and status = 'pending'`,
    ...(stay ? [sql`insert into stays (id, data) values (${stay.id}, ${JSON.stringify(stay)}::jsonb)`] : []),
  ]);
}

export async function insertStay(stay: Stay) { await sql`insert into stays (id, data) values (${stay.id}, ${JSON.stringify(stay)}::jsonb)`; }
export async function removeStay(id: string) { await sql`delete from stays where id = ${id}`; }

export async function setSettings(patch: { soldOut?: string[]; paused?: boolean }) {
  if (patch.soldOut) await sql`update settings set sold_out = ${patch.soldOut} where id = 1`;
  if (patch.paused !== undefined) await sql`update settings set paused = ${patch.paused} where id = 1`;
}

/** Owner's "Reset demo data": empty everything, numbers back to 1001, sample schedule back. */
export async function resetAll(now: Date) {
  await sql.transaction([
    sql`truncate orders, requests, stays restart identity`,
    sql`delete from settings`,
    ...seedQueries(now),
  ]);
}
