# OPAL (أوبال) — Project Documentation

> **More Than A Collection** · *لأكثر من مجرد اقتناء*

OPAL is a bilingual (English / Arabic with automatic LTR/RTL switching) luxury e-commerce storefront and atelier admin application built with **Next.js 15 App Router**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **PostgreSQL** (with local `node:sqlite` dev fallback), **Cloudflare R2** media storage, and **CliQ-via-WhatsApp + Cash on Delivery (`JOD`)** checkout (with legacy PayTabs/Sandbox adapters preserved for future card re-enablement).

---

## Documentation Index

| Document | Description |
| --- | --- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Complete folder layout, server/client boundaries, UI flows, i18n/RTL, SEO, testing, and business rules |
| [DATABASE.md](./DATABASE.md) | PostgreSQL & SQLite dual-driver schema, all 7 tables, ER diagram, lifecycle transitions, and seed data |
| [API.md](./API.md) | Full REST API reference: auth, catalog, checkout, PayTabs/sandbox webhooks, order tracking, newsletter, uploads |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Environment variables, PostgreSQL, Cloudflare R2, PayTabs Jordan, Resend email, and pre-launch checklist |
| [design/opal-design.jpeg](./design/opal-design.jpeg) | Storefront visual design reference |
| [design/opal-design-details.jpeg](./design/opal-design-details.jpeg) | Design system & product details reference |

---

## Tech Stack

- **Framework:** Next.js `15.5.x` (`^15.3.0` in `package.json`) — App Router (`force-dynamic` on DB-backed pages, `robots.ts`, `sitemap.ts`, `error.tsx`, `global-error.tsx`)
- **UI & Styling:** React `^19.0.0`, Tailwind CSS `^4.1.0` (`@tailwindcss/postcss`), `lucide-react` `^0.511.0`
- **Language:** TypeScript `^5.8.0` (`strict: true`, `@/*` mapped to `./src/*`)
- **Database:** PostgreSQL via `pg` (`DATABASE_URL`), with automatic local `node:sqlite` (`data/opal.db`) fallback in development (or when `ALLOW_SQLITE_FALLBACK=true`)
- **Object Storage:** Cloudflare R2 via `@aws-sdk/client-s3` (with local `public/uploads/` fallback in dev or `STORAGE_PROVIDER=local`)
- **Payments:** **CliQ Transfer via WhatsApp** (manual concierge verification + `/admin` manual order creation via `POST /api/admin/orders`) and **Cash on Delivery (COD)**. Visa card checkout is currently disabled on the storefront while retaining legacy `PaymentGatewayAdapter` modules and historical `'visa'` order records.
- **CliQ / WhatsApp Env Vars:** `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_CLIQ_ALIAS`, and `NEXT_PUBLIC_CLIQ_ACCOUNT_NAME` (documented in [.env.example](../.env.example)).
- **Transactional Email:** Resend HTTP API (`RESEND_API_KEY`, registered users only) with console logging fallback in local development
- **Authentication:** Custom HMAC-SHA256 signed HTTP-only cookie (`opal_session`) + `crypto.scryptSync` salted password hashing
- **Quality & Testing:** ESLint (`next/core-web-vitals`, `next/typescript`) and Vitest (`vitest run`)

---

## Implemented Capabilities (Current State)

1. **Bilingual Storefront (`/`) & Product Details (`/products/[slug]`)**
   - Full English (`en`, `LTR`) and Arabic (`ar`, `RTL`) localization with persisted preference (`localStorage`), formatted in **Jordanian Dinar (`0.000 JD`)**, featuring the official framed **OPAL (`BrandLogo`)** emblem across storefront, auth, cart, checkout, tracking, and admin surfaces.
   - Admin-managed **Featured Products** showcase (`products.is_featured` <-> `isFeatured: boolean`) displayed directly above Categories on `/` (omitted cleanly when zero products are featured) with variation-aware Add-to-Cart routing.
   - Curated category cards (`watches`, `perfumes`, `wallets`, `gifts`), brand showcase (`ROLEX`, `TOM FORD`, `MONTBLANC`, `OMEGA`, `AMOUAGE`, `OPAL`), live search, category/brand filtering, wishlist mode, and newsletter subscription (`POST /api/newsletter`).
   - Product Details page (`/products/[slug]`) featuring dynamic SEO OpenGraph/Twitter metadata (`generateMetadata`), left-side vertical thumbnail gallery, structured quick specs, `Details` & `More Information` tabs, scroll-triggered sticky top Add-to-Cart bar, and extensible product variations (`ProductVariations`, including server-validated option selection & optional price deltas persisted on `order_items.selected_options_json`).
   - Right-side slide-over **Cart Drawer** (`CartDrawer`) opening automatically on Add to Cart.
2. **Bespoke Gifting, CliQ-via-WhatsApp & COD**
   - Optional recipient delivery flow (`isGift`), personal card message, and complimentary marble gift coffret & ribbon.
   - **Payment Methods:** **CliQ Transfer** (step-by-step bilingual instructions, one-click CliQ Alias copy, screenshot-ready Order Summary card, and pre-filled `wa.me` WhatsApp message without automatic unpaid DB order creation or stock deduction) or **Cash on Delivery (COD)**. Visa checkout is currently disabled on `CheckoutModal` and `POST /api/orders`, while historical `'visa'` records remain readable.
   - **Gift COD Lock:** Cash on Delivery is blocked in both `CheckoutModal` and `POST /api/orders` when `isGift` is enabled; toggling `isGift` automatically switches payment to **CliQ Transfer**.
   - **Order Tracking (`/orders/track`):** Dedicated page allowing signed-in users to inspect their order timeline (`pending` -> `confirmed` -> `shipped` -> `delivered` / `cancelled`) and guests to track any order by `orderNumber` + matching `customer_email`.
3. **Opal Privé Loyalty & Registered Member Emails**
   - Tiers: `Pearl` (`< 1,000` pts), `Emerald` (`>= 1,000` pts), `Opal Royal` (`>= 5,000` pts).
   - Welcome bonus (`+150` pts), earning (`1 pt / 1 JD`), and redemption (`100 pts = 5 JD`, capped at `50%` of order subtotal).
   - Post-checkout guest point claiming on registration (`claimOrderNumber` for settled orders).
   - Transactional emails via Resend for welcome bonus, order confirmation (registered users only), and status updates (registered users only).
4. **Modern Admin Atelier Portal (`/admin`)**
   - Role-gated dashboard (`role === "admin"`) organized into dedicated views:
     - **Analytics (`AdminAnalytics`):** Revenue KPIs in JD, category breakdown, `CliQ` / `COD` / legacy `Visa` payment split, stock health warnings (`<= 5`), loyalty metrics, and newsletter subscribers count.
     - **Orders (`AdminOrdersView`):** Create Manual Orders (`ManualOrderModal` -> `POST /api/admin/orders`) with live inventory picker, dynamic `ProductVariations`, atomic stock deduction, automatic member linking, and `payment_events` audit logs; search/filter orders by status or channel (`CliQ`, `COD`, legacy `Visa`, `Gift`, `Guest`); inspect details; and update status with automatic **stock & loyalty reversal** when cancelling an order (cancelled orders cannot be reopened).
     - **Inventory (`AdminInventoryView`):** Create/edit products with structured specification selects (`ProductDetailsFields`), **Featured Product** form toggle, one-click row/card **Featured** star toggle with loading states, Featured filter pill, gallery & variation management, R2/local image uploads (`POST /api/admin/upload`), explicit `Save` actions for inline price (`step=1`) and stock edits, and a modern native `<dialog>` delete confirmation box.
5. **SEO, Error Boundaries, Linting & Automated Tests**
   - Root & product-level SEO metadata, `src/app/robots.ts`, dynamic `src/app/sitemap.ts`, plus `src/app/error.tsx` and `src/app/global-error.tsx`.
   - Zero-warning ESLint configuration and an automated Vitest unit/integration suite under `tests/` covering validation, loyalty/JD formatting, EN/AR i18n key parity, payment settlement, `isFeatured` dual-driver migrations & API toggling, Visa rejection, Gift COD Lock, and manual CliQ order creation/cancellation.

---

## Commands

```bash
# Install dependencies
npm install

# Run development server (uses SQLite fallback if DATABASE_URL is unset)
npm run dev

# Type-check, lint, and run automated tests
npx tsc --noEmit
npm run lint
npm test

# Production build & start (requires DATABASE_URL or ALLOW_SQLITE_FALLBACK=true)
npm run build
npm run start
```

---

## Demo Accounts (Seeded Automatically)

When the `users` table is empty on initialization, [seed.ts](../src/lib/server/db/seed.ts) inserts:

| Role | Email | Password | Initial Points / Tier |
| --- | --- | --- | --- |
| `admin` | `admin@opal.luxury` | `OpalAdmin2026!` | `5,200` (`Opal Royal`) |
| `customer` | `layla@opal.luxury` | `OpalMember2026!` | `1,450` (`Emerald`) |

---

## Pending Before Public Launch

The following items are intentionally deferred for final client handoff / pre-launch hardening (Point 1 & client copy):

1. **Security Hardening (Deferred to Final Step):**
   - Remove the hardcoded `OPAL_SESSION_SECRET` fallback and demo credential quick-fill/display shortcuts.
   - Remove or restrict public `GET /api/orders?orderNumber=...` lookup (currently kept alongside verified `/api/orders/track` during development) and add rate limiting on auth/checkout endpoints.
2. **Client-Provided Business Copy & Fees:**
   - Replace placeholder policy/legal/contact details when provided by the client.
   - Update `shipping_fee` logic from complimentary `0 JD` once the client finalizes delivery pricing.
