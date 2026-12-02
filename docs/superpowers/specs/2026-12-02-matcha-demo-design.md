# Matcha pop-up stand: demo web app — design

Date: 2026-12-02
Status: draft for approval
Approved UI: `2026-12-02-matcha-demo-mockup.html` (same folder; open it in a browser — it is an HTML fragment, so headings render unstyled, but the phone screens are complete)

## 1. Intent and why

A developer is pitching a website to the owner of a matcha business that sells from a pop-up stand. The owner said "build what you have in mind", so the developer is showing a **clickable demo** of one brand with four jobs:

1. Drink ordering with customizable drinks
2. Pickup (scheduled) or delivery for those orders
3. Catering requests (someone books the stand to sell at their event)
4. A small shop for matcha powder and tools

The demo exists to **win the owner's approval and gather feedback** before a real build. It must feel like a real product on a phone, and every flow must be logical when clicked through, because the owner will judge the idea by it. The owner interview (separate) may cut scope later; the demo should make that easy.

## 2. Goals, non-goals, anti-goals

**Goals**
- A customer can, on a phone: see where the stand is today and this week, browse the menu, customize a drink, add drinks and powder to one bag, check out for pickup or delivery, and watch their order's status.
- A customer can send a catering request.
- The owner can, on a phone: work the order queue, pause online orders, accept or decline catering requests, manage the schedule, and mark items sold out.
- Owner actions visibly change the customer side (status, sold-out items, schedule, paused ordering).
- Runs with no backend: data lives in the browser.

**Non-goals**
- No database, server API, or authentication. The owner view is reached by a link that isn't shown in the customer navigation.
- No real payments, SMS, email, maps or geocoding.
- No cross-device sync. Customer and owner views must be open in the same browser (two tabs are fine).
- No desktop-specific layout. Desktop just shows the mobile layout centered in a narrow column.
- No i18n. English only, prices in Philippine pesos (₱).

**Anti-goals (would make the demo fail even if it "works")**
- Looking generic or AI-made: rounded card grids, pill chips everywhere, emoji icons, gradient text. Follow the approved mockup's look.
- Illogical flows: a latte with no milk, pickup at a stand that isn't there, delivery when the stand is closed, payment options that don't match the mode, a dead end after "Place order".
- A demo that shows an empty or "closed" stand because of the time of day it's presented (see §6.6).

## 3. Constraints

- Existing project: Next.js **16.4.6** (App Router), React **19.3**, Tailwind CSS **4.3**, TypeScript. Created with create-next-app; only the default page exists.
- `AGENTS.md`: this Next.js has breaking changes vs. older versions. **Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.**
- No new runtime dependencies unless clearly needed. A test runner as a dev dependency is fine.
- Must be deployable as a static/serverless Next app (e.g. Vercel) with no environment variables.

## 4. Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | **One Next.js app, all state in the browser** (React context + `localStorage`), seed data in TypeScript files | Fast to build, no infra, screens carry over to a real build later (swap the data layer). Demo only works on one device. | **Chosen** |
| B | Static HTML/JS prototype (like the mockup) | Quickest, but throwaway: nothing carries over to the real build, and logic (pricing, slots, statuses) gets hacked. | Rejected |
| C | Next.js with mock API routes and an in-memory server store | Would let two devices share orders on one running server, but serverless instances don't share memory, so it breaks when deployed. More code, no reliable gain. | Rejected |

The developer decided "demo only, no database"; approach A is the one sensible way within that.

## 5. Screens and routes

Visual reference for every screen is the approved mockup (round 3). Route names are a suggestion; the builder may adjust.

**Customer** (bottom tab bar: Home, Menu, Catering, Shop; bag icon top right with item count)

| Route | Screen | Notes |
|---|---|---|
| `/` | Home | Hero photo + headline; "Today at …" (or "Next stop: …" if none today); "Order ahead" button; links to Catering and Shop; "This week" list of public stops |
| `/menu` | Menu | Category tabs: Lattes, Pure matcha, Seasonal. Row = photo, name, one line, base price. Sold-out rows faded and not tappable. Banner when ordering is paused |
| `/menu/[id]` | Drink | Full page. Option groups per §6.1. Quantity stepper. "Add to bag · ₱total" |
| `/bag` | Bag | Line items with options summary, qty stepper, Edit (drinks → back to drink page pre-filled), Remove. Subtotal. "Checkout" |
| `/checkout` | Checkout | Pickup / Delivery switch, rules per §6.2–6.4 |
| `/order/[id]` | Order placed | Order number, where/when, status timeline, items, total and payment method |
| `/catering` | Catering request | Calendar, start time, hours, venue, guest number, how guests pay, name + phone, optional notes. On send → confirmation message on the same page |
| `/shop` | Shop | 2-column product grid with Add buttons; out-of-stock faded |

**Owner** (`/owner`, tabs; not linked from customer nav)

| Tab | Contents |
|---|---|
| Orders | "Pause online orders" switch. Three sections *(my call)*: **Today** (today's pickups and deliveries, by slot time), **Upcoming** (pickups at later stops, grouped by day), **Shipping** (courier orders). Each order has one next-step button (§6.5) and Cancel while New. Completed orders collapsed at the bottom of each section |
| Requests | Catering requests: Pending first, with Accept / Decline; then decided ones |
| Schedule | Stops list (public and private), "Add a stop" (date, place name, start, end), delete a public stop that has no orders |
| Menu | Toggle sold-out for each drink, topping and shop product |
| — | "Reset demo data" button (restores seed data, clears orders and requests) |

## 6. Behavior rules

### 6.1 Drinks and pricing
- Each drink defines which option groups it uses and its allowed values. Placeholder defaults:
  - **Hot or iced:** per drink (e.g. Strawberry Matcha is iced only → the group is hidden or shows only Iced).
  - **Size:** Small 12 oz (+₱0), Medium 16 oz (+₱20), Large 22 oz (+₱40). All three always shown.
  - **Milk** (lattes only): Fresh (+₱0), Oat (+₱20), Almond (+₱20). Lattes have no "None". Pure matcha drinks have no milk group.
  - **Sweetness:** 0%, 25%, 50%, 75%, 100%. All five always shown.
  - **Toppings** (optional, any number): Cream foam +₱25, Boba +₱20, Red bean +₱20, Mochi +₱20.
- Every required group has a default pre-selected, so "Add to bag" is always enabled.
- Sold-out toppings are shown struck through and can't be selected.
- Line price = (base + size + milk + toppings) × quantity. All prices are whole pesos.
- Identical drinks (same options) merge into one bag line; different options make separate lines.

### 6.2 Pickup
- The customer first picks a **public stop**: today's (if any) or one of the next public stops within 7 days. Private (catering) stops never appear.
- Time slots are every 15 minutes within the stop's hours.
  - For today: the earliest slot is at least **15 minutes** (prep time) after now, rounded up to the next slot.
  - The last slot is 15 minutes before the stop closes.
  - A slot holding **4 or more** orders is full (struck out, not selectable).
- Required: name for the order; phone.
- Payment: "Pay at pickup" or "E-wallet".

### 6.3 Delivery
- Available only **today**, only while today's public stop is open, and until **30 minutes before closing**. Otherwise the Delivery option is disabled with a one-line reason.
- Delivery happens as soon as possible; there's no time picker.
- Address check (demo, no maps): the customer picks their **area** from a short preset list, each with a distance in km, then types the street address. Areas within **5 km** of today's stop are accepted; others show "Outside our delivery area". *(Builder's call on the list; ~6 areas, a couple of them out of range.)*
- Delivery fee: flat **₱60**, shown before placing the order.
- Required: area, address, name, phone. Optional: note for the rider.
- Payment: "Cash on delivery" or "E-wallet".

### 6.4 Shop items, mixed bags, and paused ordering
- Bag with drinks (with or without shop items): pickup or delivery as above. Shop items go with the order.
- Bag with **only shop items**: checkout offers **Ship by courier** (2–4 days, flat ₱120 placeholder) or **Pickup** at a stop. Delivery-from-the-stand rules don't apply. *(My call:)* shop-only pickup picks a public stop (day) only, **no time slot**, and doesn't count toward slot capacity; nothing needs preparing.
- When ordering is **paused**: the menu shows a banner, drinks can't be added, and checkout can't place an order that includes drinks. Shop-only orders (shipping or pickup) can still be placed, since they don't add to the line.
- E-wallet in the demo: the order is placed and marked "Paid (demo)". No payment screen.

### 6.5 Order statuses
- Pickup: **New → Making → Ready → Picked up**.
- Delivery: **New → Making → Out for delivery → Delivered**.
- Shipping: **New → Packed → Shipped**.
- Shop-only pickup: **New → Packed → Picked up**.
- Owner moves an order one step at a time with a single button showing the next step. Cancel is allowed only while New.
- Order numbers count up from #1001.
- The customer's `/order/[id]` page shows the current status and updates without a refresh when the owner acts in another tab (listen for the `storage` event).
- *(My call, small addition to the approved Home screen:)* while the customer has an order that isn't finished, Home shows a one-line strip under the location — "Order #1042 · Making · View" — linking to `/order/[id]`. With several, it shows the latest and a "+1 more" link to a simple list. This is the way back to an order after leaving its page.
- The mockup's "Done" status label is replaced by the names above.

### 6.6 Schedule and "today"
- Seed data is generated **relative to the current date**, so dates never go stale. The stored data records the date it was seeded. *(My call:)* if that date is not today when the app loads, **all demo data is reset automatically** (schedule, orders, requests, bag); yesterday's orders have no meaning in a demo. "Reset demo data" does the same on demand.
- Today's seeded public stop is **open now**, and its hours are **recalculated on every load** (not stored): start = now rounded down to the hour minus 1 hour, end = start + 6 hours. So the stand is open whenever the demo is shown, even hours after it was first opened. Existing orders for today keep their chosen slot times. Other stops use fixed hours (e.g. 10:00–16:00).
- Seed: today's stop, two more public stops later this week, one private catering event next week.
- Home shows today's public stop, or "Next stop: <day>, <place>" if none today. "This week" lists the next 7 days of public stops.

### 6.7 Catering
- Calendar shows the next ~6 weeks. A date can't be picked if it is within **7 days** of today or already has a private (catering) stop. A day with a public stop can still be requested; the owner decides.
- Required: date, start time, hours (2–8), venue, guest number (1–1,000), how guests pay (guests buy their own cups / host covers drinks), name, phone. Optional notes.
- Sent requests are Pending and show a "We reply within a day. Nothing is charged until we confirm." message.
- Owner **Accept** → request becomes Accepted, a **private** stop is added to the schedule, and that date is blocked for new requests. **Decline** → request becomes Declined. Neither notifies the customer (no messaging in the demo).

## 7. Data

- **Seed files** (TypeScript, in the repo): drinks, option groups, toppings, shop products, schedule generator, settings.
- **Settings** in one place, since the owner will change them: prep minutes 15, slot minutes 15, slot capacity 4, delivery radius 5 km, delivery fee ₱60, delivery cutoff 30 min, shipping fee ₱120, catering notice 7 days.
- **Browser storage** (`localStorage`, one key per collection, versioned so a schema change resets cleanly): bag, orders, catering requests, schedule, sold-out IDs, paused flag, next order number.
- Customer and owner tabs in the same browser stay in sync through the `storage` event.

## 8. Look and feel

From the approved mockup:
- Mobile-first, max content width ~430 px, centered on larger screens.
- Colors: paper cream background `#f3eee2`, ink `#1e1f19`, secondary text `#55564a`, hairlines `#d8d0bd`, deep matcha `#46621f` for the main action only, light matcha tint `#e3e8d3` for positive tags, amber tint `#f1e2c6` for warnings and sold out.
- Type: **Fraunces** (headings, brand) and **Instrument Sans** (everything else), loaded with `next/font`. Tabular numbers for prices and times.
- Flat, low-radius shapes (≈4 px), hairline dividers instead of cards, underlined text links for secondary actions, line icons drawn as SVG (one stroke weight), no emoji.
- Photos: Unsplash placeholders from the mockup, to be replaced by the owner's photos. Brand "Matcha Co." is a placeholder.
- Accessible basics: real buttons and labels, visible focus, ≥4.5:1 text contrast, tap targets ≥44 px.

## 9. Decided vs. left to the builder

**Decided in conversation:** four systems in one brand; demo only, no database; the approved mockup's look and screens; all sizes and all sweetness levels shown; guest count as a number; the logic in §6.

**My calls (marked as placeholders, easy to change in settings/seed):** prices, sizes in oz, toppings, 15-min prep, slot capacity 4, 5 km radius, ₱60 delivery, ₱120 shipping, 7-day catering notice, "today's stop is always open" seeding, daily auto-reset of demo data, preset delivery areas instead of maps, order numbers from #1001, owner Orders tab split into Today / Upcoming / Shipping, shop-only pickup without a time slot, the "your order" strip on Home.

**Left to the builder:** component and file structure, state-management details within approach A, exact copy for empty states and errors, the delivery area list, how Edit pre-fills the drink page, and the test setup. Pricing, slot availability, and catering date rules should each have a small automated test.
