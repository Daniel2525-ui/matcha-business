# Shared database for the matcha demo (Neon)

## Why

Today every visitor's data lives in their own browser, so an order placed on a
customer's phone never reaches the owner's phone. The owner needs to try the demo
the way it will really work: customers order on their phones, the owner sees the
order on theirs, and the customer sees the owner's status changes.

Neon (Postgres) was chosen over Convex and Firebase because the same SQL tables
can carry over to the real system, which may be built in PHP.

## Goals

- An order or catering request placed on any phone appears on the owner's phone
  within about 5 seconds.
- Owner changes (order status, GCash received, sold out, pause, schedule, accept or
  decline a request) reach customers' phones within about 5 seconds.
- Two customers ordering at the same moment both get saved, with different order
  numbers.
- Orders are checked and priced on the server, not trusted from the browser.

## Non-goals

- Owner login. The owner page stays open to anyone with the link for the demo.
- Menu editing. Drinks, toppings and powders stay in `lib/catalog.ts`.
- Instant push updates. Checking every few seconds is enough.
- Payments, SMS or email.

## Anti-goals (a failure even if it works)

- An order disappears, or two orders share a number.
- The demo becomes slow to open or to place an order on a phone.
- The customer screens change. This is a change underneath; the pages look and
  behave as they do now.

## Approaches considered

1. **One shared record holding the whole demo.** Smallest change, but two orders
   placed together can overwrite each other. Rejected.
2. **Tables for the shared parts (chosen).** Orders and requests as rows, owner
   settings in the database, server checks before saving.
3. **Only orders and requests shared.** Sold out and pause wouldn't reach
   customers. Rejected.

Database: Neon over Convex (live by default, but doesn't carry over to PHP) and
Firebase (server checks need a paid plan).

## Decisions

- **Shared in the database:** orders, catering requests, stays (the schedule),
  shop settings (sold-out item ids, drinks paused).
- **Stays on each phone (localStorage):** the order-in-progress ("Your order") and
  the saved delivery address.
- **Writes go through Next.js server actions.** `placeOrder` runs the existing
  `validateCheckout` and pricing on the server and inserts the order; the order
  number comes from a database sequence starting at 1001. Owner actions keep their
  current rules (`nextStatus`, `canCancel`, `stayInUse`) on the server.
- **Reads:** pages keep using `useDemo()`. The provider loads shared data from the
  server and re-checks every 5 seconds, and immediately after this phone makes a
  change.
- **Customer order page** shows one order by its number, as now.
- **Reset:** no automatic daily reset. The owner's "Reset demo data" clears orders
  and requests and puts back the sample schedule and settings. An empty database
  gets the sample data on first load.
- **Provisioning:** Neon through Vercel Marketplace, so the connection string is a
  Vercel environment variable; pulled locally with `vercel env pull`.
- **Notice:** the owner page header and the checkout say this is a demo and ask
  people not to enter real details, since anyone with the owner link can see them.
  (My call, because there's no login.)

## Left to the builder

- Table and column names, and whether fulfilment and bag lines are JSON columns or
  split tables (JSON is fine for the demo).
- How the 5-second refresh is done (interval in the provider is fine).
- Tests for the server checks, reusing the existing `lib/*.test.ts` style.

## Risks

- Anyone with the `/owner` link sees names and phone numbers, and can change
  orders. Accepted for the demo; owner login comes with the real system.
- Neon's free plan sleeps when idle, so the first load after a quiet spell can take
  a second or two longer.
- The 5-second refresh means up to 5 seconds' delay, and more requests than push
  updates would need. Fine at demo traffic.
