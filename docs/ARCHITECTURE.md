# Architecture & Folder Structure

## Directory Layout

```text
Opal/
├── data/                                      # Local SQLite dev database (gitignored; auto-created)
│   └── opal.db
├── docs/                                      # Project, database, API, deployment & design docs
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── DEPLOYMENT.md
│   ├── README.md
│   └── design/
│       ├── opal-design.jpeg
│       └── opal-design-details.jpeg
├── public/
│   ├── images/                                # Static curated product & hero images
│   └── uploads/                               # Local dev fallback uploads (gitignored)
├── src/
│   ├── app/                                   # Next.js App Router pages, SEO, boundaries & APIs
│   │   ├── error.tsx                          # Route segment error boundary ("use client")
│   │   ├── global-error.tsx                   # Root layout crash error boundary ("use client")
│   │   ├── globals.css                        # Tailwind v4 + CSS tokens + <dialog> & marble styles
│   │   ├── layout.tsx                         # Root HTML shell, Google Fonts, metadataBase & OG defaults
│   │   ├── page.tsx                           # Server Component: fetches products -> StorefrontClient
│   │   ├── robots.ts                          # Crawler rules & sitemap URL
│   │   ├── sitemap.ts                         # Dynamic XML sitemap (static routes + all product slugs)
│   │   ├── admin/page.tsx                     # Server Component: session + products/orders -> AdminClient
│   │   ├── checkout/
│   │   │   ├── result/page.tsx                # Post-payment verification & order confirmation page
│   │   │   └── sandbox/page.tsx               # Hosted Sandbox payment simulator UI
│   │   ├── orders/track/page.tsx              # Order tracking lookup page
│   │   ├── products/[slug]/
│   │   │   ├── not-found.tsx                  # 404 page for unknown product slugs
│   │   │   └── page.tsx                       # Server Component + generateMetadata -> ProductDetailsClient
│   │   └── api/
│   │       ├── admin/upload/route.ts
│   │       ├── auth/{login,logout,register,session}/route.ts
│   │       ├── newsletter/route.ts
│   │       ├── orders/{route.ts,track/route.ts,[id]/route.ts}
│   │       ├── payments/{config/route.ts,paytabs/{callback,return}/route.ts,sandbox/complete/route.ts}
│   │       └── products/{route.ts,[id]/route.ts}
│   ├── components/                            # Client UI components grouped by domain
│   │   ├── admin/
│   │   │   ├── AdminAnalytics.tsx             # Revenue, stock health, loyalty & subscriber analytics
│   │   │   ├── AdminClient.tsx                # Tabbed admin shell (Analytics, Orders, Inventory, Newsletter)
│   │   │   ├── AdminInventoryView.tsx         # Product CRUD, structured details, explicit Save, dialog delete
│   │   │   ├── AdminOrdersView.tsx            # Order fulfillment table, payment status & cancellation
│   │   │   └── ProductDetailsFields.tsx       # Category-specific structured spec dropdowns
│   │   ├── auth/AuthModal.tsx
│   │   ├── cart/CartDrawer.tsx                # Right-side slide-over cart drawer
│   │   ├── checkout/
│   │   │   ├── CheckoutModal.tsx              # Buyer/gift shipping, loyalty redemption & Visa/COD checkout
│   │   │   ├── CheckoutResultClient.tsx
│   │   │   └── SandboxPaymentClient.tsx
│   │   ├── common/OpalLogo.tsx
│   │   ├── layout/Navbar.tsx
│   │   ├── orders/OrderTrackClient.tsx
│   │   ├── product/
│   │   │   ├── ProductDetailsClient.tsx       # Vertical gallery, sticky Add-to-Cart bar, spec tabs
│   │   │   └── ProductVariations.tsx          # Extensible product variation selector
│   │   └── storefront/StorefrontClient.tsx
│   ├── constants/
│   │   ├── loyalty.ts                         # Points & JD redemption rate constants
│   │   └── productDetails.ts                  # Structured category detail options & spec builders
│   ├── context/
│   │   └── OpalContext.tsx                    # Global client state, localStorage sync & toast
│   ├── i18n/
│   │   ├── index.ts                           # Combines { en, ar } dictionaries
│   │   └── dictionaries/{en.ts,ar.ts}
│   ├── lib/
│   │   ├── server/                            # Server-only modules
│   │   │   ├── auth.ts                        # HMAC-SHA256 opal_session cookies
│   │   │   ├── db/
│   │   │   │   ├── index.ts                   # PostgreSQL / SQLite initialization & getDb()
│   │   │   │   ├── postgres.ts                # pg Pool executor & DDL schema migration
│   │   │   │   ├── sqlite.ts                  # node:sqlite dev fallback & $1->? translator
│   │   │   │   ├── helpers.ts                 # scrypt hashing, computeTier, hydrateProduct/OrderItem
│   │   │   │   ├── seed.ts                    # Initial users & 8 curated products
│   │   │   │   └── types.ts                   # DbExecutor & DbDriver interfaces
│   │   │   ├── email/index.ts                 # Resend HTTP API client (welcome, order confirmation, status)
│   │   │   ├── payments/
│   │   │   │   ├── index.ts                   # Gateway selector (paytabs vs sandbox)
│   │   │   │   ├── gateway.ts                 # PaymentGatewayAdapter contract
│   │   │   │   ├── paytabs.ts                 # PayTabs Jordan JOD adapter, /payment/query & IPN HMAC
│   │   │   │   ├── sandbox.ts                 # HMAC-signed sandbox payment URL adapter
│   │   │   │   └── settlement.ts              # markOrderPaid & markOrderFailedOrCancelled
│   │   │   └── storage/
│   │   │       ├── index.ts                   # Storage selector (Cloudflare R2 vs local uploads)
│   │   │       ├── r2.ts                      # AWS SDK v3 S3Client adapter for Cloudflare R2
│   │   │       ├── local.ts                   # public/uploads local writer
│   │   │       └── types.ts                   # StorageAdapter contract
│   │   └── utils/                             # Client/server shared pure helpers
│   │       ├── format.ts                      # formatPrice (JD), translateTier
│   │       └── validation.ts                  # sanitizeDigits, formatVisaNumber, isValidLuhn, validateVisaDetails, slugify
│   └── types/
│       └── index.ts                           # Shared TypeScript interfaces & union types
├── tests/                                     # Vitest automated test suite
│   ├── format-and-loyalty.test.ts
│   ├── payments-and-hydration.test.ts
│   ├── settlement.test.ts
│   └── validation.test.ts
├── .env.example                               # Documented environment variable template
├── .eslintrc.json                             # ESLint configuration (next/core-web-vitals, next/typescript)
├── next.config.ts                             # images.unoptimized, R2 remotePatterns, serverExternalPackages
├── vitest.config.mts                          # Vitest configuration (@/* alias)
├── tsconfig.json                              # Path alias @/* -> ./src/*
└── package.json
```

---

## Server vs. Client Architecture

### Server Layer

- **App Router Server Components:**
  - [src/app/page.tsx](../src/app/page.tsx) (`dynamic = "force-dynamic"`) queries active products via `getDb()`, hydrates them (`hydrateProducts`), and passes `toPlain<Product[]>()` to `StorefrontClient`.
  - [src/app/products/[slug]/page.tsx](../src/app/products/%5Bslug%5D/page.tsx) (`dynamic = "force-dynamic"`) generates dynamic SEO metadata via `generateMetadata` and loads the requested product plus related products.
  - [src/app/admin/page.tsx](../src/app/admin/page.tsx) (`dynamic = "force-dynamic"`) checks `getSessionUser()`; loads `products`, and for `role === "admin"` loads `orders` + `order_items` and newsletter subscribers.
- **Database Abstraction (`src/lib/server/db/`):**
  - Exposes async `DbExecutor` (`query`, `queryOne`, `execute`, `transaction`) backed by **PostgreSQL** (`pg.Pool`) when `DATABASE_URL` is configured, or **`node:sqlite`** (`data/opal.db`) in development / when `ALLOW_SQLITE_FALLBACK=true`.
  - All SQL queries use PostgreSQL-style positional parameters (`$1`, `$2`, ...); the SQLite adapter automatically converts positional placeholders, `TIMESTAMPTZ`, and `RETURNING id` syntax for local parity.
- **Pluggable Payment Gateways (`src/lib/server/payments/`):**
  - `getActivePaymentGateway()` picks `paytabsJordanAdapter` when `PAYMENT_PROVIDER=paytabs` or PayTabs Jordan credentials (`PAYTABS_PROFILE_ID`, `PAYTABS_SERVER_KEY`) are present; otherwise falls back to `sandboxPaymentAdapter`.
  - `settlement.ts` runs idempotent DB transactions (`markOrderPaid`, `markOrderFailedOrCancelled`) and writes audit rows to `payment_events`.
- **Pluggable Media Storage (`src/lib/server/storage/`):**
  - `getActiveStorageAdapter()` picks `r2StorageAdapter` (`@aws-sdk/client-s3`) when `STORAGE_PROVIDER=r2` or Cloudflare R2 env vars are set; falls back to `localStorageAdapter` (`public/uploads/`) when `STORAGE_PROVIDER=local` or in local dev.
- **Transactional Emails (`src/lib/server/email/index.ts`):**
  - Uses Resend REST API (`https://api.resend.com/emails`) when `RESEND_API_KEY` is configured, otherwise logs summaries to console in non-test environments.
  - Order confirmation and order status update emails are dispatched only when `order.user_id` is non-null (registered customers).
- **Next.js Configuration ([next.config.ts](../next.config.ts)):**
  - `serverExternalPackages: ["node:sqlite", "pg"]` prevents bundling database drivers into client/edge bundles.
  - `images: { unoptimized: true, remotePatterns: [...] }` permits Cloudflare R2 domains (`**.r2.dev`, `**.r2.cloudflarestorage.com`) and local `/images` / `/uploads`.

### Client Layer

- **Global Provider ([src/context/OpalContext.tsx](../src/context/OpalContext.tsx)):**
  - Wraps the root layout and exposes `useOpal()`.
  - Syncs `locale` (`"en" | "ar"`, `opal_locale_v1`), `cart` (`CartItem[]` including `selectedOptions`, `opal_cart_v1`), `wishlist` (`opal_wishlist_v1`), `user`, `orders`, `loyaltyTransactions`, modal states, `giftIntent`, and toast notifications.
- **Native `<dialog>` Modals & Cart Drawer:**
  - `AuthModal`, `CheckoutModal`, and Admin confirmation / product dialogs use native `<dialog>` elements (`showModal()` / `close()`).
  - `CartDrawer` slides in from the right via `<dialog className="cart-drawer-dialog">` whenever items are added to the bag.

---

## Localization & Design System

- **Typography & Fonts:** Loaded via Google Fonts in `layout.tsx` (`Cormorant Garamond`, `Plus Jakarta Sans`, `Amiri`, `IBM Plex Sans Arabic`).
- **Palette Tokens ([src/app/globals.css](../src/app/globals.css)):**
  - `--opal-teal`: `#0e5b63`
  - `--petroleum-blue`: `#08414a`
  - `--petroleum-deep`: `#052e35`
  - `--ivory-marble`: `#f7f5ef`
  - `--stone-white`: `#e8e4dc`
  - `--studio-bg`: `#f4f1ea`
  - `--brushed-gold`: `#d4af37`
  - `--gold-button`: `#b39252` (`--gold-button-hover`: `#9f7e40`)
  - `--charcoal`: `#1f1f1f` (`--muted-charcoal`: `#5c5a55`)
- **RTL Support:** Toggling locale sets `<html lang="ar" dir="rtl">` and adapts fonts, arrow icons, gradients, and CSS logical properties.

---

## Key Business Rules

1. **Stock Reservation & Rollback:**
   - Cart quantity selections clamp to `product.stock`.
   - `POST /api/orders` validates stock and item variants inside a DB transaction and decrements `products.stock`.
   - If a Visa/PayTabs/Sandbox payment fails or is cancelled (`markOrderFailedOrCancelled`), or an admin sets `status = "cancelled"` via `PATCH /api/orders/[id]`, reserved stock is restored transactionally (and only once).
2. **Gift Order COD Lock:**
   - Gift orders (`isGift = true`) disable Cash on Delivery in `CheckoutModal` and are rejected with HTTP `400` in `POST /api/orders` if `paymentMethod === "cod"`.
3. **Visa Card Payments & Server Verification:**
   - Checkout sends Visa orders (`payment_status = "awaiting_payment"`, `status = "pending"`) to `gateway.initiatePayment(...)`, redirecting the user to PayTabs Jordan or `/checkout/sandbox`.
   - Payment completion verifies either the PayTabs IPN HMAC-SHA256 `Signature` + PayTabs `/payment/query` response or the Sandbox HMAC token + `validateVisaDetails(...)` before transitioning the order to `paid` / `confirmed`.
   - Full PANs and CVVs are never persisted in the database; only `card_last4` is stored.
4. **Loyalty Points (`src/constants/loyalty.ts`):**
   - `POINTS_PER_JD = 1`, `POINTS_REDEMPTION_UNIT = 100` (`5 JD`), `WELCOME_BONUS_POINTS = 150`.
   - Redemption is capped at `50%` of `subtotal` and the user's balance in multiples of `100`.
   - Earned points for Visa orders are awarded only once payment settles (`points_claimed = 1`); earned points for COD orders are awarded on creation. Both redeemed and claimed earned points are reversed cleanly upon order cancellation or payment failure.
5. **Product Variations (`order_items.selected_options_json`):**
   - `POST /api/orders` resolves each cart item's `selectedOptions` against `product.variations`, rejects invalid options, applies any option `price_delta` to `unit_price`, and persists the snapshot JSON in `order_items`.
