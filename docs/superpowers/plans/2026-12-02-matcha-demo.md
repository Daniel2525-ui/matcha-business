# Matcha Stand Demo App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A clickable, mobile-first demo of one matcha brand with drink ordering (pickup/delivery), catering requests, a powder shop, and an owner view — all data in the browser.

**Architecture:** One Next.js App Router app. All business rules live in pure TypeScript modules under `lib/` with Vitest tests. A single client-side `DemoProvider` holds state, persists it to `localStorage`, and syncs tabs via the `storage` event. Pages are client components that read the provider and call its actions.

**Tech Stack:** Next.js 16.4.6, React 19.3, TypeScript, Tailwind CSS 4.3, Vitest (new dev dependency), `next/font/google` (Fraunces, Instrument Sans), `next/image` with Unsplash.

**Spec:** `docs/superpowers/specs/2026-12-02-matcha-demo-design.md` (approved UI: `docs/superpowers/specs/2026-12-02-matcha-demo-mockup.html`)

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code (AGENTS.md). Dynamic `params` are Promises in server components; in client pages use `useParams()` from `next/navigation`.
- No database, API routes, auth, real payments, maps, SMS or email.
- No new runtime dependencies. Dev dependency allowed: `vitest`.
- Prices in whole Philippine pesos, shown as `₱1,200` (use `toLocaleString("en-PH")`).
- Look: paper `#f3eee2`, ink `#1e1f19`, soft text `#55564a`, hairline `#d8d0bd`, matcha `#46621f` (main action only), matcha tint `#e3e8d3`, amber tint `#f1e2c6`. Fraunces for headings/brand, Instrument Sans for the rest, tabular numbers for prices/times. Radius ≈4px, hairline dividers, no card grids, no pill chips, no emoji, SVG line icons.
- Mobile-first, content max width 430px centered. Tap targets ≥44px, visible focus, text contrast ≥4.5:1.
- Brand "Matcha Co." and all prices, sizes, fees and distances are placeholders, kept in `lib/settings.ts` and `lib/catalog.ts`.
- Settings (exact): prep 15 min, slot 15 min, slot capacity 4, delivery radius 5 km, delivery fee ₱60, delivery cutoff 30 min before close, shipping fee ₱120, catering notice 7 days, pickup window 7 days, order numbers from 1001.

## Review Focus

1. **Stored data is missing, corrupt, or from an older version** → the app silently starts from fresh seed data, never a blank screen or crash. Test: Task 6 `loadState` with `"{not json"` and `{version: 0}`.
2. **Ordering after today's last slot** (demo shown late) → today's stop offers no drink pickup times and checkout says so; it does not offer times in the past. Test: Task 3 `slotsFor` returns `[]` when now is after end − 15 min.
3. **A bag line becomes sold out after it was added** (owner toggles it in another tab) → bag marks the line and checkout refuses to place the order until it's removed. Test: Task 2 `unavailableLines`, Task 5 `validateCheckout`.
4. **State changes between opening checkout and pressing Place order** (ordering paused, slot fills, delivery cutoff passes) → the order is re-validated at submit and the customer sees why it failed. Test: Task 5 `validateCheckout` cases for paused, full slot, delivery closed.
5. **Unknown IDs in the URL** (`/menu/nope`, `/order/99999`) → a short "not found" message with a link back, not a crash. Manual check in Tasks 7 and 8.

---

## File Structure

```
lib/
  types.ts        shared types
  settings.ts     SETTINGS constants
  money.ts        peso()
  catalog.ts      drinks, option prices, toppings, products, delivery areas, find helpers
  pricing.ts      lineKey, linePrice, bagSubtotal, bagHasDrinks, unavailableLines
  dates.ts        dateKey, addDays, parseHM, formatHM
  schedule.ts     seedStops, applyTodayHours, todayStop, upcomingPublicStops, slotsFor
  rules.ts        deliveryStatus, areaInRange, isCateringDateOpen, statusFlow, nextStatus, canCancel
  checkout.ts     validateCheckout, feeFor
  state.ts        DemoState helpers: freshState, loadState, STORAGE_KEY
  store.tsx       DemoProvider + useDemo() (client)
  *.test.ts       tests next to each module
components/       AppShell, TabBar, TopBar, Icon, OptionGrid, QtyStepper, Field, Tag
app/
  layout.tsx, globals.css, page.tsx (Home)
  menu/page.tsx, menu/[id]/page.tsx, bag/page.tsx, checkout/page.tsx,
  order/[id]/page.tsx, orders/page.tsx, catering/page.tsx, shop/page.tsx,
  owner/page.tsx
next.config.ts    images.remotePatterns for images.unsplash.com
vitest.config.ts
```

---

### Task 1: Look, shell and test runner

**Files:**
- Modify: `app/layout.tsx`, `app/globals.css`, `app/page.tsx` (placeholder "Matcha Co." heading), `next.config.ts`, `package.json`
- Create: `vitest.config.ts`, `components/AppShell.tsx`, `components/TabBar.tsx`, `components/TopBar.tsx`, `components/Icon.tsx`, `lib/money.ts`, `lib/money.test.ts`

**Interfaces:**
- Produces: `peso(n: number): string` → `"₱1,200"`; `<AppShell tabs?: boolean>` (centered 430px column, paper background, bottom `TabBar` when `tabs`); `<TabBar />` (Home `/`, Menu `/menu`, Catering `/catering`, Shop `/shop`, active by pathname); `<TopBar title?: string, back?: boolean, bag?: boolean, overlay?: boolean>` (bag icon shows count from `useDemo()` once Task 6 exists — until then hard-code 0); `<Icon name: "bag"|"home"|"cup"|"cal"|"tin"|"pin"|"back"|"check" className?>` (24px viewBox, 1.5 stroke, paths from the mockup's `<symbol>`s).
- Tailwind theme tokens in `globals.css` `@theme`: `--color-paper`, `--color-ink`, `--color-soft`, `--color-line`, `--color-matcha`, `--color-matcha-tint`, `--color-amber-tint`, `--font-serif`, `--font-sans`. Remove the dark-mode block and the Arial body font.

- [ ] **Step 1:** `npm i -D vitest`; add `"test": "vitest run"` to scripts; `vitest.config.ts` with `test: { environment: "node" }` and `resolve.alias` `@` → project root.
- [ ] **Step 2: Write the failing test** `lib/money.test.ts`

```ts
import { expect, test } from "vitest";
import { peso } from "./money";
test("formats whole pesos", () => {
  expect(peso(885)).toBe("₱885");
  expect(peso(1200)).toBe("₱1,200");
});
```
- [ ] **Step 3:** Run `npm test` → FAIL (module not found).
- [ ] **Step 4:** Implement `peso`. Run `npm test` → PASS.
- [ ] **Step 5:** Fonts via `next/font/google` `Fraunces` (weights 400, 600) and `Instrument_Sans` (400, 500, 600) as CSS variables; metadata title "Matcha Co.". `next.config.ts`: `images.remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }]`. Build the shell components. Theme text selection (`::selection` matcha tint) and focus ring (`outline: 2px solid ink, offset 2px`).
- [ ] **Step 6:** Run `npm run build` → succeeds; `npm run dev`, open `/` at 390px wide → cream page, serif "Matcha Co.", tab bar with four icons.
- [ ] **Step 7: Commit** `git commit -m "feat: app shell, theme, fonts and test runner"`

---

### Task 2: Catalog and pricing

**Files:**
- Create: `lib/types.ts`, `lib/settings.ts`, `lib/catalog.ts`, `lib/pricing.ts`, `lib/pricing.test.ts`

**Interfaces:**
- Produces (types, `lib/types.ts`):
```ts
export type Temp = "hot" | "iced";
export type Size = "S" | "M" | "L";
export type Milk = "fresh" | "oat" | "almond";
export type Sweetness = 0 | 25 | 50 | 75 | 100;
export type Category = "lattes" | "pure" | "seasonal";
export interface Drink { id: string; name: string; blurb: string; category: Category; basePrice: number; photo: string; temps: Temp[]; hasMilk: boolean }
export interface Topping { id: string; name: string; price: number }
export interface Product { id: string; name: string; blurb?: string; price: number; photo: string }
export interface DrinkChoice { temp: Temp; size: Size; milk?: Milk; sweetness: Sweetness; toppings: string[] }
export type BagLine =
  | { kind: "drink"; drinkId: string; choice: DrinkChoice; qty: number }
  | { kind: "product"; productId: string; qty: number };
export interface Area { id: string; name: string; km: number }
```
- Produces (`lib/settings.ts`): `SETTINGS = { prepMin: 15, slotMin: 15, slotCapacity: 4, deliveryKm: 5, deliveryFee: 60, deliveryCutoffMin: 30, shipFee: 120, cateringNoticeDays: 7, pickupWindowDays: 7, firstOrderId: 1001 } as const`.
- Produces (`lib/catalog.ts`): `DRINKS: Drink[]`, `TOPPINGS: Topping[]`, `PRODUCTS: Product[]`, `AREAS: Area[]`, `SIZE_PRICE: Record<Size, number>` = `{S:0,M:20,L:40}`, `SIZE_OZ` = `{S:12,M:16,L:22}`, `MILK_PRICE: Record<Milk, number>` = `{fresh:0,oat:20,almond:20}`, `SWEETNESS: Sweetness[]` = `[0,25,50,75,100]`, `findDrink(id)`, `findProduct(id)`, `findTopping(id)`, `defaultChoice(drink: Drink): DrinkChoice` (first temp, M, milk "fresh" if `hasMilk`, 50, no toppings).
  - Drinks (photos from the mockup's Unsplash URLs): `classic-latte` "Classic Matcha Latte" lattes ₱150 hot+iced milk; `strawberry` "Strawberry Matcha" lattes ₱180 iced only milk; `vanilla-latte` "Vanilla Matcha Latte" lattes ₱170 hot+iced milk; `usucha` "Usucha" pure ₱120 hot+iced no milk; `matcha-tonic` "Matcha Tonic" pure ₱160 iced no milk; `coconut-cloud` "Coconut Cloud" seasonal ₱190 iced milk.
  - Toppings: `cream-foam` ₱25, `boba` ₱20, `red-bean` ₱20, `mochi` ₱20.
  - Products: `ceremonial-30` "Ceremonial, 30 g" ₱450; `culinary-100` "Culinary, 100 g" ₱380; `starter-kit` "Starter kit" "Whisk, bowl, 30 g" ₱1,200; `hojicha-50` "Hojicha, 50 g" ₱320.
  - Areas: 6 entries, 4 with `km ≤ 5`, 2 above (e.g. 7.5, 9).
- Produces (`lib/pricing.ts`): `lineKey(line: BagLine): string` (equal for identical drink + choice, toppings order-insensitive); `linePrice(line: BagLine): number` (unit × qty); `bagSubtotal(bag: BagLine[]): number`; `bagHasDrinks(bag: BagLine[]): boolean`; `unavailableLines(bag: BagLine[], soldOut: string[]): number[]` (indexes whose drink, product, or any chosen topping id is in `soldOut`).

- [ ] **Step 1: Write the failing tests** `lib/pricing.test.ts`

```ts
const latte: BagLine = { kind: "drink", drinkId: "classic-latte", qty: 1,
  choice: { temp: "iced", size: "M", milk: "oat", sweetness: 50, toppings: ["cream-foam"] } };
const straw: BagLine = { kind: "drink", drinkId: "strawberry", qty: 1,
  choice: { temp: "iced", size: "L", milk: "fresh", sweetness: 25, toppings: [] } };
const powder: BagLine = { kind: "product", productId: "ceremonial-30", qty: 1 };

test("prices a customized latte", () => expect(linePrice(latte)).toBe(215));
test("prices large strawberry", () => expect(linePrice(straw)).toBe(220));
test("multiplies by quantity", () => expect(linePrice({ ...latte, qty: 2 })).toBe(430));
test("subtotal of mixed bag", () => expect(bagSubtotal([latte, straw, powder])).toBe(885));
test("same options → same key regardless of topping order", () => {
  const a = { ...latte, choice: { ...latte.choice, toppings: ["boba", "cream-foam"] } };
  const b = { ...latte, choice: { ...latte.choice, toppings: ["cream-foam", "boba"] } };
  expect(lineKey(a)).toBe(lineKey(b));
  expect(lineKey(a)).not.toBe(lineKey(latte));
});
test("bagHasDrinks", () => {
  expect(bagHasDrinks([powder])).toBe(false);
  expect(bagHasDrinks([powder, latte])).toBe(true);
});
test("flags lines with a sold-out drink, topping or product", () => {
  expect(unavailableLines([latte, straw, powder], ["cream-foam", "ceremonial-30"])).toEqual([0, 2]);
});
test("pure matcha drinks have no milk and defaults pick hot first", () => {
  const u = findDrink("usucha")!;
  expect(u.hasMilk).toBe(false);
  expect(defaultChoice(u).milk).toBeUndefined();
  expect(defaultChoice(findDrink("strawberry")!).temp).toBe("iced");
});
```
- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implement the types, settings, catalog and pricing per Interfaces.
- [ ] **Step 4:** Run `npm test` → all PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: catalog and pricing rules"`

---

### Task 3: Dates, schedule and pickup slots

**Files:**
- Create: `lib/dates.ts`, `lib/schedule.ts`, `lib/schedule.test.ts`
- Modify: `lib/types.ts` (add `Stop`, `Order` types below)

**Interfaces:**
- Consumes: `SETTINGS`.
- Produces (types):
```ts
export interface Stop { id: string; date: string /* YYYY-MM-DD local */; place: string; start: string /* "HH:MM" */; end: string; visibility: "public" | "private"; isToday?: boolean /* the seeded always-open stop */; requestId?: string }
export type Fulfilment =
  | { mode: "pickup"; stopId: string; slot?: string /* "HH:MM"; absent for shop-only */ }
  | { mode: "delivery"; areaId: string; address: string; note?: string }
  | { mode: "ship"; address: string };
export type Payment = "at_pickup" | "cod" | "ewallet";
export type OrderStatus = "new" | "making" | "packed" | "ready" | "out" | "delivered" | "picked_up" | "shipped" | "cancelled";
export interface Order { id: number; createdAt: string; lines: BagLine[]; fulfilment: Fulfilment; name: string; phone: string; payment: Payment; subtotal: number; fee: number; total: number; status: OrderStatus }
```
- Produces (`lib/dates.ts`): `dateKey(d: Date): string` (local), `addDays(key: string, n: number): string`, `parseHM(hm: string): number` (minutes since midnight), `formatHM(min: number): string` ("HH:MM"), `nowMinutes(d: Date): number`.
- Produces (`lib/schedule.ts`):
  - `seedStops(now: Date): Stop[]` — today `Weekend Market, Main St.` public `isToday`; +2 days `City Park` 10:00–16:00 public; +3 days `Uptown Fair` 09:00–14:00 public; +9 days `Office event` 14:00–17:00 private.
  - `applyTodayHours(stops: Stop[], now: Date): Stop[]` — for the `isToday` stop: set `date` to today, `start` = max(hour(now) − 1, 0):00, `end` = min(start + 6h, 23:45).
  - `todayStop(stops, now): Stop | undefined` (public, date = today).
  - `upcomingPublicStops(stops, now): Stop[]` — public, date from today to today + `pickupWindowDays` − 1, sorted by date then start.
  - `slotsFor(stop: Stop, now: Date, orders: Order[]): { time: string; full: boolean }[]` — every `slotMin` from `start` to `end − slotMin` inclusive; if stop is today, drop times earlier than now + `prepMin` rounded up to the next slot; `full` when ≥ `slotCapacity` non-cancelled orders have that `stopId` + `slot`.

- [ ] **Step 1: Write the failing tests** `lib/schedule.test.ts` (use a fixed `const now = new Date(2027, 0, 9, 11, 2)`; stop literals built in the test)

```ts
test("seeds four stops relative to today", () => {
  const s = seedStops(now);
  expect(s.map(x => [x.date, x.visibility])).toEqual([
    ["2027-01-09", "public"], ["2027-01-11", "public"], ["2027-01-12", "public"], ["2027-01-18", "private"]]);
});
test("today's stop is always open around now", () => {
  const t = applyTodayHours(seedStops(now), now).find(x => x.isToday)!;
  expect([t.start, t.end]).toEqual(["10:00", "16:00"]);
});
test("today's hours follow a later load", () => {
  const later = new Date(2027, 0, 9, 19, 40);
  const t = applyTodayHours(seedStops(now), later).find(x => x.isToday)!;
  expect([t.start, t.end]).toEqual(["18:00", "23:45"]);
});
test("today's slots start after prep time", () => {
  const stop = { id: "a", date: "2027-01-09", place: "x", start: "09:00", end: "15:00", visibility: "public" } as Stop;
  const s = slotsFor(stop, now, []);
  expect(s[0].time).toBe("11:30");
  expect(s.at(-1)!.time).toBe("14:45");
});
test("future stop has every slot", () => {
  const stop = { id: "b", date: "2027-01-11", place: "x", start: "10:00", end: "16:00", visibility: "public" } as Stop;
  expect(slotsFor(stop, now, [])).toHaveLength(24);
});
test("no slots after today's last slot", () => {
  const stop = { id: "a", date: "2027-01-09", place: "x", start: "09:00", end: "11:10", visibility: "public" } as Stop;
  expect(slotsFor(stop, now, [])).toEqual([]);
});
test("slot with 4 live orders is full; cancelled ones don't count", () => {
  const stop = { id: "b", date: "2027-01-11", place: "x", start: "10:00", end: "11:00", visibility: "public" } as Stop;
  const o = (status: OrderStatus) => ({ status, fulfilment: { mode: "pickup", stopId: "b", slot: "10:15" } }) as Order;
  const s = slotsFor(stop, now, [o("new"), o("making"), o("ready"), o("cancelled")]);
  expect(s.find(x => x.time === "10:15")!.full).toBe(false);
  expect(slotsFor(stop, now, [o("new"), o("new"), o("new"), o("new")]).find(x => x.time === "10:15")!.full).toBe(true);
});
test("upcoming public stops exclude private and far-off stops", () => {
  const list = upcomingPublicStops(applyTodayHours(seedStops(now), now), now);
  expect(list.map(x => x.place)).toEqual(["Weekend Market, Main St.", "City Park", "Uptown Fair"]);
});
```
- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implement per Interfaces.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: schedule seeding and pickup slots"`

---

### Task 4: Delivery, catering dates and order statuses

**Files:**
- Create: `lib/rules.ts`, `lib/rules.test.ts`
- Modify: `lib/types.ts` (add `CateringRequest`)

**Interfaces:**
- Produces (type): `export interface CateringRequest { id: string; createdAt: string; date: string; start: string; hours: number; venue: string; guests: number; payer: "guests" | "host"; name: string; phone: string; notes?: string; status: "pending" | "accepted" | "declined" }`
- Produces (`lib/rules.ts`):
  - `deliveryStatus(stops: Stop[], now: Date): { ok: true; stop: Stop } | { ok: false; reason: string }` — ok only if today's public stop exists, now ≥ start and now < end − `deliveryCutoffMin`. Reasons (exact copy): `"We're not out today, so delivery is off."`, `"Delivery starts when we open at HH:MM."`, `"Delivery has closed for today."`
  - `areaInRange(area: Area): boolean` (`km ≤ deliveryKm`).
  - `isCateringDateOpen(date: string, now: Date, stops: Stop[]): boolean` — false if date < today + `cateringNoticeDays`, or any private stop on that date.
  - `statusFlow(order: Pick<Order, "fulfilment" | "lines">): OrderStatus[]` — pickup with drinks `new, making, ready, picked_up`; pickup shop-only `new, packed, picked_up`; delivery `new, making, out, delivered`; ship `new, packed, shipped`.
  - `nextStatus(order: Order): OrderStatus | null` (null when last or cancelled); `canCancel(order: Order): boolean` (status `new`).
  - `STATUS_LABEL: Record<OrderStatus, string>` = Received, Making, Packed, Ready for pickup, Out for delivery, Delivered, Picked up, Shipped, Cancelled. `ACTION_LABEL` for the owner's next-step button: making → "Start making", packed → "Mark packed", ready → "Mark ready", out → "Handed to rider", delivered → "Mark delivered", picked_up → "Mark picked up", shipped → "Mark shipped".

- [ ] **Step 1: Write the failing tests** `lib/rules.test.ts` (`now = new Date(2027, 0, 9, 11, 2)`)

```ts
const today = (start: string, end: string) => [{ id: "t", date: "2027-01-09", place: "M", start, end, visibility: "public" } as Stop];
test("delivery open mid-day", () => expect(deliveryStatus(today("10:00", "16:00"), now).ok).toBe(true));
test("delivery closes 30 min before close", () =>
  expect(deliveryStatus(today("09:00", "11:30"), now)).toEqual({ ok: false, reason: "Delivery has closed for today." }));
test("delivery off when no stop today", () =>
  expect(deliveryStatus([], now)).toEqual({ ok: false, reason: "We're not out today, so delivery is off." }));
test("area range", () => {
  expect(areaInRange({ id: "a", name: "A", km: 5 })).toBe(true);
  expect(areaInRange({ id: "b", name: "B", km: 5.1 })).toBe(false);
});
test("catering needs 7 days notice and a free date", () => {
  const priv = [{ id: "p", date: "2027-01-20", place: "x", start: "14:00", end: "17:00", visibility: "private" } as Stop];
  expect(isCateringDateOpen("2027-01-15", now, priv)).toBe(false);
  expect(isCateringDateOpen("2027-01-16", now, priv)).toBe(true);
  expect(isCateringDateOpen("2027-01-20", now, priv)).toBe(false);
});
test("status flows", () => {
  const drink = [{ kind: "drink", drinkId: "usucha", qty: 1, choice: { temp: "hot", size: "S", sweetness: 0, toppings: [] } }] as BagLine[];
  const prod = [{ kind: "product", productId: "ceremonial-30", qty: 1 }] as BagLine[];
  expect(statusFlow({ lines: drink, fulfilment: { mode: "pickup", stopId: "t", slot: "12:00" } })).toEqual(["new", "making", "ready", "picked_up"]);
  expect(statusFlow({ lines: prod, fulfilment: { mode: "pickup", stopId: "t" } })).toEqual(["new", "packed", "picked_up"]);
  expect(statusFlow({ lines: drink, fulfilment: { mode: "delivery", areaId: "a", address: "x" } })).toEqual(["new", "making", "out", "delivered"]);
  expect(statusFlow({ lines: prod, fulfilment: { mode: "ship", address: "x" } })).toEqual(["new", "packed", "shipped"]);
});
test("next step and cancel", () => {
  const o = { lines: [{ kind: "product", productId: "ceremonial-30", qty: 1 }], fulfilment: { mode: "ship", address: "x" }, status: "new" } as Order;
  expect(nextStatus(o)).toBe("packed");
  expect(canCancel(o)).toBe(true);
  expect(nextStatus({ ...o, status: "shipped" })).toBeNull();
  expect(nextStatus({ ...o, status: "cancelled" })).toBeNull();
  expect(canCancel({ ...o, status: "packed" })).toBe(false);
});
```
- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implement per Interfaces.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: delivery, catering date and order status rules"`

---

### Task 5: Checkout validation

**Files:**
- Create: `lib/checkout.ts`, `lib/checkout.test.ts`

**Interfaces:**
- Consumes: `slotsFor`, `upcomingPublicStops`, `deliveryStatus`, `areaInRange`, `unavailableLines`, `bagHasDrinks`, `bagSubtotal`, `AREAS`, `SETTINGS`.
- Produces:
```ts
export interface CheckoutInput { fulfilment: Fulfilment; name: string; phone: string; payment: Payment }
export function feeFor(f: Fulfilment): number   // delivery 60, ship 120, pickup 0
export function validateCheckout(input: CheckoutInput, ctx: { bag: BagLine[]; orders: Order[]; stops: Stop[]; soldOut: string[]; paused: boolean; now: Date }): string[]
```
- Error copy (exact, one per failed rule, in this order):
  - `"Your bag is empty."`
  - `"Some items sold out. Remove them from your bag."` (any `unavailableLines`)
  - `"We've paused drink orders for a moment. Try again soon."` (paused and bag has drinks)
  - `"Choose a pickup stop."` (pickup stop not in `upcomingPublicStops`)
  - `"Choose a pickup time."` (drinks + pickup, slot missing or not in `slotsFor`) / `"That time just filled up. Pick another."` (slot is full)
  - `delivery` reason from `deliveryStatus` when not ok; `"Delivery is for drink orders. Choose shipping instead."` (delivery with no drinks); `"Shipping is for shop items only."` (ship with drinks)
  - `"That area is outside our delivery area."`; `"Add your address."` (delivery/ship with blank address)
  - `"Add your name."`; `"Add a phone number we can reach."` (fewer than 7 digits)
  - `"Choose a payment that fits this order."` (`at_pickup` only with pickup; `cod` only with delivery; `ewallet` any)

- [ ] **Step 1: Write the failing tests** `lib/checkout.test.ts` — build `ctx = { bag: [], orders: [], stops: applyTodayHours(seedStops(now), now), soldOut: [], paused: false, now }`, `now = new Date(2027, 0, 9, 11, 2)`, the Task 2 `latte` and `powder` lines, and `today = ctx.stops.find(s => s.isToday)!`:

```ts
const base = { name: "Bea", phone: "0917 123 4567" };
test("valid pickup", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }, { ...ctx, bag: [latte] })).toEqual([]));
test("rejects time already passed", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:00" } }, { ...ctx, bag: [latte] })).toEqual(["Choose a pickup time."]));
test("rejects a full slot", () => {
  const full = Array.from({ length: 4 }, () => ({ status: "new", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }) as Order);
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }, { ...ctx, bag: [latte], orders: full })).toEqual(["That time just filled up. Pick another."]);
});
test("paused blocks drinks but not shop-only shipping", () => {
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id, slot: "11:30" } }, { ...ctx, bag: [latte], paused: true }))
    .toContain("We've paused drink orders for a moment. Try again soon.");
  expect(validateCheckout({ ...base, payment: "ewallet", fulfilment: { mode: "ship", address: "14 Acacia St." } }, { ...ctx, bag: [powder], paused: true })).toEqual([]);
});
test("shop-only pickup needs no slot", () =>
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "pickup", stopId: today.id } }, { ...ctx, bag: [powder] })).toEqual([]));
test("sold-out line blocks order", () =>
  expect(validateCheckout({ ...base, payment: "ewallet", fulfilment: { mode: "ship", address: "x" } }, { ...ctx, bag: [powder], soldOut: ["ceremonial-30"] }))
    .toEqual(["Some items sold out. Remove them from your bag."]));
test("delivery: out of range area, wrong payment", () => {
  const far = AREAS.find(a => a.km > 5)!;
  expect(validateCheckout({ ...base, payment: "at_pickup", fulfilment: { mode: "delivery", areaId: far.id, address: "x" } }, { ...ctx, bag: [latte] }))
    .toEqual(["That area is outside our delivery area.", "Choose a payment that fits this order."]);
});
test("delivery after cutoff", () => {
  const late = new Date(2027, 0, 9, 15, 45); // ctx.stops has today 10:00–16:00; cutoff 15:30
  const near = AREAS.find(a => a.km <= 5)!;
  expect(validateCheckout({ ...base, payment: "cod", fulfilment: { mode: "delivery", areaId: near.id, address: "x" } }, { ...ctx, bag: [latte], now: late }))
    .toEqual(["Delivery has closed for today."]);
});
test("contact details", () =>
  expect(validateCheckout({ name: " ", phone: "123", payment: "ewallet", fulfilment: { mode: "ship", address: "x" } }, { ...ctx, bag: [powder] }))
    .toEqual(["Add your name.", "Add a phone number we can reach."]));
test("fees", () => {
  expect(feeFor({ mode: "delivery", areaId: "a", address: "x" })).toBe(60);
  expect(feeFor({ mode: "ship", address: "x" })).toBe(120);
  expect(feeFor({ mode: "pickup", stopId: "t" })).toBe(0);
});
```
- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implement per Interfaces.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: checkout validation and fees"`

---

### Task 6: Demo state and provider

**Files:**
- Create: `lib/state.ts`, `lib/state.test.ts`, `lib/store.tsx`
- Modify: `app/layout.tsx` (wrap children in `<DemoProvider>`), `components/TopBar.tsx` (real bag count)

**Interfaces:**
- Consumes: `seedStops`, `applyTodayHours`, `dateKey`, `SETTINGS`, `validateCheckout`, `feeFor`, `CheckoutInput`, `lineKey`, `bagSubtotal`, all types.
- Produces (`lib/state.ts`):
```ts
export const STORAGE_KEY = "matcha-demo";
export interface DemoState { version: 1; seedDate: string; bag: BagLine[]; orders: Order[]; requests: CateringRequest[]; stops: Stop[]; soldOut: string[]; paused: boolean; nextOrderId: number }
export function freshState(now: Date): DemoState      // seedDate today, seedStops, soldOut ["coconut-cloud", "mochi", "hojicha-50"], nextOrderId 1001
export function loadState(raw: string | null, now: Date): DemoState
// raw null, unparsable, version !== 1, or seedDate !== today → freshState(now); else applyTodayHours on stops
```
- Produces (`lib/store.tsx`, `"use client"`): `<DemoProvider>` and `useDemo()` returning `{ ready: boolean; state: DemoState; now: Date; addToBag(line: BagLine): void; setLine(index: number, line: BagLine | null): void /* null removes; qty 0 removes */; placeOrder(input: CheckoutInput): { ok: true; id: number } | { ok: false; errors: string[] }; advanceOrder(id: number): void; cancelOrder(id: number): void; setPaused(v: boolean): void; toggleSoldOut(id: string): void; submitRequest(r: Omit<CateringRequest, "id" | "createdAt" | "status">): void; decideRequest(id: string, accept: boolean): void; addStop(s: Omit<Stop, "id">): void; deleteStop(id: string): void; reset(): void }`.
  - `CheckoutInput`, `validateCheckout` and `feeFor` come from Task 5.
  - `addToBag` merges into an existing line with the same `lineKey` (adds qty).
  - `placeOrder`: validate; on success append order with `id = nextOrderId`, status `new`, `createdAt` ISO, totals from `feeFor`; increment `nextOrderId`; clear bag.
  - `decideRequest(accept=true)`: status accepted and add a private stop `{ date, place: venue, start, end: start + hours, visibility: "private", requestId }`.
  - `deleteStop`: refuse (no-op) if any non-cancelled order references it.
  - Persistence: read `localStorage` in an effect after mount (`ready` false until then; pages render nothing state-dependent while not ready); write on every change; listen to `storage` events for `STORAGE_KEY` and reload; tick `now` every 30 s. Wrap `localStorage` access in try/catch (private mode) and fall back to in-memory state.

- [ ] **Step 1: Write the failing tests** `lib/state.test.ts`

```ts
const now = new Date(2027, 0, 9, 11, 2);
test("fresh state when nothing stored", () => expect(loadState(null, now)).toEqual(freshState(now)));
test("fresh state on corrupt data", () => expect(loadState("{not json", now).seedDate).toBe("2027-01-09"));
test("fresh state on old version", () =>
  expect(loadState(JSON.stringify({ ...freshState(now), version: 0, paused: true }), now).paused).toBe(false));
test("resets when seeded on another day", () => {
  const old = { ...freshState(new Date(2027, 0, 8, 9)), nextOrderId: 1050 };
  expect(loadState(JSON.stringify(old), now).nextOrderId).toBe(1001);
});
test("keeps same-day data and moves today's hours", () => {
  const saved = { ...freshState(new Date(2027, 0, 9, 8, 0)), paused: true };
  const s = loadState(JSON.stringify(saved), new Date(2027, 0, 9, 18, 5));
  expect(s.paused).toBe(true);
  expect(s.stops.find(x => x.isToday)!.start).toBe("17:00");
});
```
- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implement `lib/state.ts`; run `npm test` → PASS.
- [ ] **Step 4:** Implement `lib/store.tsx` and wire into layout and TopBar.
- [ ] **Step 5:** `npm run build` → succeeds.
- [ ] **Step 6: Commit** `git commit -m "feat: demo state with persistence, daily reset and tab sync"`

---

### Task 7: Customer ordering screens

**Files:**
- Create: `components/OptionGrid.tsx`, `components/QtyStepper.tsx`, `components/Field.tsx`, `components/Tag.tsx`, `app/menu/page.tsx`, `app/menu/[id]/page.tsx`, `app/bag/page.tsx`, `app/checkout/page.tsx`, `app/order/[id]/page.tsx`, `app/orders/page.tsx`
- Modify: `app/page.tsx` (Home)

**Interfaces:**
- Consumes: `useDemo()`, catalog, pricing, schedule, rules, checkout, `peso`.
- Produces: `<OptionGrid<T> options: { value: T; label: string; sub?: string; disabled?: boolean }[] value: T | T[] onChange columns: number multi?: boolean label: string hint?: string>` (radio/checkbox semantics, `aria-pressed`, disabled shown struck through); `<QtyStepper value min onChange>`; `<Field label hint? ...inputProps>` (underlined input); `<Tag tone: "ok" | "warn">`.

Screens follow the mockup and spec §5–6. Behavior that isn't obvious from the mockup:
- **Home:** today's stop, or `Next stop: <Weekday>, <place>`; "Order ahead" → `/menu`; latest unfinished order strip `Order #1042 · Making · View` → `/order/1042`, plus `+N more` → `/orders` when several.
- **Menu:** tabs Lattes / Pure matcha / Seasonal; sold-out rows not links; paused banner "We've paused online drink orders for a moment."
- **Drink `/menu/[id]`:** `useParams()`. Unknown id → "We couldn't find that drink." + link to menu. Temp group hidden if one temp. Milk group only if `hasMilk`. Edit mode: `/menu/[id]?edit=<bagIndex>` pre-fills and the button reads "Update bag" (replaces that line via `setLine`). Add disabled while paused.
- **Bag:** unavailable lines get an amber "Sold out" tag; Checkout disabled while any exist; empty bag → "Your bag is empty" + link to menu.
- **Checkout:** mode switch shows Pickup + Delivery when bag has drinks, Pickup + Ship when shop-only. Delivery disabled with `deliveryStatus().reason`. Pickup: stop choices from `upcomingPublicStops`, time choices from `slotsFor` (hidden for shop-only); "No more pickup times today." if empty. Payment options per mode. On Place order run `placeOrder`; show returned errors above the button; on success `router.push('/order/'+id)`.
- **Order `/order/[id]`:** status timeline from `statusFlow`, current highlighted; cancelled shows "This order was cancelled."; "Paid (demo)" when e-wallet; unknown id → not-found message.
- **Orders `/orders`:** list of this browser's unfinished orders, newest first.

- [ ] **Step 1:** Build the components and screens.
- [ ] **Step 2:** `npm run build` and `npm run lint` → no errors.
- [ ] **Step 3: Manual check at 390px** (`npm run dev`): order an iced M oat 50% Classic Latte with cream foam → bag shows ₱215; add Strawberry L and Ceremonial 30 g → subtotal ₱885; Edit the latte to Large → ₱235; checkout pickup today at the first time → order page shows Received. Visit `/menu/nope` and `/order/99999` → not-found messages. Shop-only bag offers Pickup/Ship, not Delivery.
- [ ] **Step 4: Commit** `git commit -m "feat: customer ordering flow"`

---

### Task 8: Catering and shop screens

**Files:**
- Create: `app/catering/page.tsx`, `app/shop/page.tsx`

**Interfaces:**
- Consumes: `useDemo()`, `isCateringDateOpen`, `PRODUCTS`, `Field`, `OptionGrid`, `peso`.

- **Catering:** month calendar for today … today + 41 days; closed dates struck through and not focusable; start time select 07:00–20:00 every 30 min; hours select 2–8; guests number input 1–1000; payer choice "Guests buy cups" / "You cover drinks"; name, phone (≥7 digits), notes optional. Inline field errors on submit. On success replace the form with "Request sent. We reply within a day. Nothing is charged until we confirm." and a "Send another" link.
- **Shop:** 2-column grid, Add → `addToBag({ kind: "product", productId, qty: 1 })` with a brief "Added" state on the button; sold-out products faded with "Out of stock" tag and no button; note "Shipping by courier, 2–4 days. Or add drinks and get it with your order."

- [ ] **Step 1:** Build both screens.
- [ ] **Step 2:** `npm run build` and `npm run lint` → no errors.
- [ ] **Step 3: Manual check:** dates in the next 7 days and the seeded private date are struck; submitting with no venue shows an inline error; a valid request shows the sent message. Adding Culinary 100 g updates the bag count.
- [ ] **Step 4: Commit** `git commit -m "feat: catering request and shop"`

---

### Task 9: Owner view

**Files:**
- Create: `app/owner/page.tsx` (tabs as local state; split into `app/owner/*.tsx` components if it grows past ~200 lines)

**Interfaces:**
- Consumes: `useDemo()`, `nextStatus`, `canCancel`, `STATUS_LABEL`, `ACTION_LABEL`, `findDrink`, `findProduct`, `TOPPINGS`, `DRINKS`, `PRODUCTS`.

- Header `Today · <place> · <n> orders`. Tabs: Orders, Requests (`Requests <pending count>`), Schedule, Menu. No link to `/owner` anywhere in customer pages.
- **Orders:** Pause switch (`role="switch"`). Sections Today (today's pickups by slot + deliveries), Upcoming (later pickups grouped by day), Shipping. Each order: `#id · Pickup 11:30 · Bea` (or `Delivery`, `Ship`), status tag, item summaries, one next-step button (`ACTION_LABEL[nextStatus]`), Cancel while new. Finished and cancelled orders collapsed under "Done (n)".
- **Requests:** pending first with Accept / Decline; then decided with their status.
- **Schedule:** stops sorted by date with Public/Private tag; "Add a stop" form (date, place, start, end; end after start); Delete on public stops with no live orders.
- **Menu:** every drink, topping and product with an "Available / Sold out" switch.
- Footer: "Reset demo data" with `confirm()`.

- [ ] **Step 1:** Build the owner view.
- [ ] **Step 2:** `npm run build` and `npm run lint` → no errors.
- [ ] **Step 3: Manual check with two tabs** (`/order/<id>` and `/owner`): Start making → customer tab shows Making without reload; mark Classic Latte sold out → menu row fades, bag flags the line; pause → menu banner, Place order shows the paused error; accept a catering request → private stop on Schedule, date struck on `/catering`; Reset → everything back to seed.
- [ ] **Step 4: Commit** `git commit -m "feat: owner view"`

---

### Task 10: Final pass

- [ ] **Step 1:** `npm test`, `npm run lint`, `npm run build` → all pass.
- [ ] **Step 2:** Visual check of every route at 390×844 against the mockup (screenshots via `"C:/Users/Erle Daniel Sudario/.claude/plugins/cache/impeccable/impeccable/4.12.0/skills/impeccable/scripts/impeccable" shot <url>` or Playwright): fonts load, no emoji, no layout overflow, focus rings visible when tabbing, contrast passes.
- [ ] **Step 3:** Run the full manual script from Tasks 7–9 once more in a fresh browser profile (empty `localStorage`).
- [ ] **Step 4: Commit** any fixes: `git commit -m "chore: final polish"`
