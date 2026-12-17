# ATMOSFÉRA — ordering app

A mobile-first Progressive Web App for ATMOSFÉRA Café: order coffee ahead for pickup, shop the
collection, follow an order live, and belong to the ATMOSFÉRA Club. It ships with a separate,
protected dashboard for owners, managers and baristas.

It runs out of the box on demo data with a sandbox payment simulator. Add Supabase and Stripe
keys and the same code runs against a real database and real payments.

> This folder (`pickup-app/`) is self-contained. The static landing page at the repository root is
> a separate piece of work and is not touched by anything here.

---

## Run it

Requires Node 20.9 or newer.

```bash
cd pickup-app
npm install
npm run dev          # http://localhost:3000
```

No environment variables are needed for the demo. Open the app on a phone-sized viewport (or
install it from the browser menu); the dashboard is at `/admin` and the living design system at
`/design`.

### Demo accounts

All use the password `atmosfera`. They exist only while the app runs on demo data.

| Account | Role | What it shows |
| --- | --- | --- |
| `sofia@atmosfera.cafe` | Customer (Inner Circle, 1,180 points) | Club card, rewards, order history |
| `barista@atmosfera.cafe` | Barista | Live order queue, mark items sold out |
| `manager@atmosfera.cafe` | Manager | Plus menu, inventory, stores, promotions, customers, analytics, refunds |
| `owner@atmosfera.cafe` | Owner | Plus Club rules, tax and fees, staff roles |

Other things to try: discount codes `RITUAL10`, `WELCOME`, `ATELIER`; gift card `ATMO-GIFT-2500`.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | Type check (`tsc --noEmit`) |
| `npm test` | Unit tests for pricing and pickup scheduling (Vitest) |
| `npm run test:e2e` | Builds the app, starts it on a clean demo database and runs every customer and staff journey in a real browser (Playwright) |

---

## What is in the app

**Customer app** — Splash, Home, Menu, Drink customization, Pickup, Shop, Product, Bag and
checkout, Live order tracking, ATMOSFÉRA Club, Profile, Journal, Radio, Gifting, Sign in. English
and Spanish throughout (first launch follows the device language), light and dark mode, installable,
with an offline screen.

**Signature features**

- *Daily Ritual* — save a drink exactly as you take it; Home offers it back as "Your usual?" with one tap.
- *Smart Reorder* — past orders are rebuilt from the live catalog, so price and availability are re-checked before checkout.
- *ATMOSFÉRA Radio* — playlists open in Spotify or Apple Music. The app contains no audio element; nothing can autoplay.
- *The Journal* — origin stories, brewing guides and behind-the-scenes pieces.
- *Gifting* — digital gift cards that work as tender for coffee and merchandise.

**Staff dashboard** (`/admin`) — live incoming orders and the preparation queue, menu and
availability, merchandise inventory by size and colour with low-stock alerts, store hours and pickup
capacity, customers, promotions, Club rules and rewards, sales analytics and refunds, each gated by
role.

### How the important parts work

| Concern | Where | Notes |
| --- | --- | --- |
| Prices | `lib/pricing.ts`, `lib/server/orders.ts` | The browser only sends product ids and options. The server prices every line from the catalog and refuses a checkout whose total differs from what the customer saw. |
| Inventory | `lib/server/orders.ts` → `reserveStock` | Stock is validated when quoting and reserved atomically when payment succeeds; a refund puts it back. |
| Pickup times | `lib/pickup.ts` | Ten-minute windows inside store hours. Preparation time is the store's base time, plus the slowest item, plus a little per extra item. Each window has a capacity; full windows are not offered. |
| Order status | `lib/server/orders.ts` → `advance` | Status moves only when staff press a button in the dashboard, one stage at a time. There are no timers pretending to be progress. |
| Live updates | `lib/server/sse.ts`, `app/api/orders/[id]/stream` | Server-Sent Events, with a periodic re-read of the order so it also works across several server instances. |
| Payments | `app/api/checkout`, `app/api/payments/*`, `app/api/stripe/webhook` | Stripe PaymentIntents with the Payment Element. Card data never touches this server; an order is marked paid only after the server verifies the PaymentIntent (or receives the signed webhook). |
| Sessions and roles | `lib/server/auth.ts`, `lib/permissions.ts`, `proxy.ts` | Signed, http-only session cookie; scrypt password hashes; every dashboard endpoint checks a named permission. |
| Data | `lib/server/repo.ts` | One interface, two stores: a file-backed demo store and Supabase Postgres. |

---

## Design system

The living version is at **`/design`**, rendered from the same tokens and components as the app.
Tokens live in `app/globals.css`; shared components in `components/`.

- **Logo** — the four official SVGs in `public/brand/` are used byte-for-byte through
  `components/logo.tsx`. Nothing in the code redraws, recolours or reshapes the mark.
- **Colour** — Graphite `#1F2321` and Bone `#F3F2EC` were read from the logo files and take
  priority over the suggested `#292927` / `#F3F0EA`. Warm White, Soft Black, Stone and Muted Taupe
  follow the brief. Interface colours are semantic tokens (`--bg`, `--surface`, `--ink`, `--line`…)
  that swap for dark mode.
- **Type** — Inter for the interface and Instrument Serif for editorial headlines, both
  self-hosted. Neue Montreal is first in the font stack: add its licensed files and it takes over
  with no other change.
- **Layout** — 8-point grid, 24 px margins, 2–14 px radii, hairlines instead of cards, touch
  targets of at least 44 px, primary actions pinned within thumb reach.
- **Motion** — 180–400 ms, eased out, soft springs on sheets and selections, light haptics where
  the device supports them. Everything is removed under "reduce motion".
- **Accessibility** — semantic landmarks and headings, labelled controls, focus-trapped sheets,
  visible focus rings, live regions for prices and order status, AA text contrast in both themes.

### Photography

The tee, hoodie and cap use the brand's supplied product photography (`public/photos/merch/`),
and the Shop header uses the group still (`SHOP_HERO` in `lib/config/catalog.ts`). Every other
product is shown as an art-directed studio still drawn in code (`components/art.tsx`). To use a
real photograph, add the file under `public/photos/` and set `art.photo` on the product in
`lib/config/catalog.ts` (or in the `products.data` column once on Supabase). The Featured Origin
image reuses the brand's own coffee-bag photograph from the landing page.

The supplied photos show one colour of each piece (Graphite tee, Bone hoodie, Graphite cap), so
those are the default colours; the other colours reuse the same photos until they are shot.

---

## Editing content

Everything the client is likely to change is in `lib/config/`:

- `catalog.ts` — drinks, bakery, beans, merchandise, option groups and their extra costs.
- `brand.ts` — stores and hours, tax, fees, shipping, tip presets, pickup rules, Club tiers,
  rewards, promotions, Radio playlists, Journal entries and the featured origin.

On demo data these files are the source of truth (delete `.data/` to reseed). On Supabase they seed
the database once; after that the dashboard edits the database.

The dashboard can edit names, descriptions, prices, preparation time, availability, stock per
variant, store hours and capacity, tax and fees, promotions, rewards, tier thresholds and staff
roles. Adding a brand-new product or variant is done in `catalog.ts` (or the `products` table); a
"new product" form is the natural next addition.

---

## Going to production

### What needs credentials or a decision

| Integration | Needed from you | Until then |
| --- | --- | --- |
| **Supabase** (database) | A project, its URL and service-role key | File-backed demo store. Fine locally; not suitable for production because serverless hosts do not keep the file. |
| **Stripe** (payments) | Publishable key, secret key, webhook signing secret | Sandbox simulator: no card data is collected and nothing is charged. |
| **Apple Pay / Google Pay** | Enable both in Stripe and register the live domain for Apple Pay | Shown as choices; the simulator stands in. With Stripe keys they appear automatically inside the Payment Element on supported devices. |
| **Transactional email** (receipts, gift-card delivery) | A provider such as Resend or Postmark and a sending domain | Not sent. Gift-card codes appear under Profile → Gift cards for signed-in buyers. |
| **Push notifications** | Web-push (VAPID) keys | In-app live status, plus a browser notification while the app is open or installed. |
| **Map** | Mapbox token (`NEXT_PUBLIC_MAPBOX_TOKEN`) | A quiet schematic map drawn from store coordinates; directions open in Google Maps. |
| **Store details** | Real addresses, phone numbers, hours, support email | Placeholder Mexico City locations and `hola@atmosfera.cafe`. |
| **Currency and tax** | Final currency and tax rules | USD at 8.25%, taken from the brief's `$6.50` example. Both are settings. |
| **Radio** | The brand's real playlist links | Links open a search in each music app. |
| **Neue Montreal** | Licensed font files | Inter. |

### Steps

1. **Supabase** — create a project and run `supabase/migrations/0001_init.sql` (SQL editor or
   `supabase db push`). Row Level Security is enabled on every table with no public policies: only
   the server, using the service-role key, can read or write.
2. **Environment** — copy `.env.example` and set `SESSION_SECRET`, the Supabase values, and
   `OWNER_EMAIL` / `OWNER_PASSWORD` / `OWNER_NAME` for the first owner account. On first start
   against an empty database the app seeds the catalog and creates that owner. Demo accounts are
   not created in this mode.
3. **Stripe** — add the three Stripe values, then create a webhook endpoint pointing at
   `https://<your-domain>/api/stripe/webhook` for `payment_intent.succeeded`. Start with test-mode
   keys; switch to live keys when ready.
4. **Deploy** — any Node host works. On Vercel: import the repository, set the root directory to
   `pickup-app`, add the environment variables, deploy.
5. **Check** — place a test order, advance it from `/admin`, refund it.

The Supabase adapter (`lib/server/supabase-repo.ts`) and the Stripe path are written and
type-checked but have not been exercised against live services, because no credentials exist yet.
Expect a short verification pass on first connection.

### Before real customers

- Rate-limit sign-in, sign-up and gift-card balance checks at the edge.
- Decide the data-retention and privacy wording for guest orders.
- Replace placeholder content (stores, copy, photography, playlists).

---

## Tests

- `npm test` — 26 unit tests: option pricing, compatible options only, totals, tax, tips,
  shipping, promotions, rewards, gift cards, store hours, preparation time, slot capacity.
- `npm run test:e2e` — 26 browser journeys on a phone viewport, including: guest order with
  customization, sandbox payment and live tracking while staff prepare it; declined payment;
  menu search and filters; daily ritual; size and stock rules; a mixed coffee-and-shipping bag with
  a promo code; members-only merchandise; joining the Club and redeeming a reward; buying and
  spending a gift card; scheduled pickup; a paused store; Spanish and dark mode; reorder; role
  permissions; sold-out items; price, stock and promotion edits from the dashboard; refunds that
  restore stock; tampered totals; and pickup-window capacity.

## Structure

```
app/(app)/        customer screens          app/admin/     staff dashboard
app/api/          route handlers            app/design/    living design system
components/       UI, icons, logo, product stills
lib/config/       editable catalog and brand settings
lib/server/       orders, auth, repositories, live events
lib/client/       state, data hooks, i18n
supabase/         database schema
tests/            unit and end-to-end
```
