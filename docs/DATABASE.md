# Database Schema & Seeding

OPAL supports dual database execution managed in [src/lib/server/db/](../src/lib/server/db/):

- **Production (`DATABASE_URL` set):** PostgreSQL (`pg.Pool` in [postgres.ts](../src/lib/server/db/postgres.ts)), automatically running `initPostgresSchema()` (`CREATE TABLE IF NOT EXISTS` + additive `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` migrations) on initialization.
- **Local Development (`DATABASE_URL` unset):** Node.js built-in SQLite (`DatabaseSync` from `node:sqlite` in [sqlite.ts](../src/lib/server/db/sqlite.ts)), stored in `data/opal.db` with `PRAGMA journal_mode = WAL;` and `PRAGMA foreign_keys = ON;`. In `NODE_ENV=production`, `DATABASE_URL` is strictly required unless `ALLOW_SQLITE_FALLBACK=true`.

---

## Entity-Relationship Overview

```mermaid
erDiagram
    users ||--o{ orders : places
    users ||--o{ loyalty_transactions : has
    users ||--o{ newsletter_subscribers : subscribes
    orders ||--|{ order_items : contains
    orders ||--o{ loyalty_transactions : records
    orders ||--o{ payment_events : logs

    users {
        SERIAL id PK
        TEXT name
        TEXT email UK
        TEXT password_hash
        TEXT role
        INTEGER loyalty_points
        TIMESTAMPTZ created_at
    }

    products {
        SERIAL id PK
        TEXT slug UK
        TEXT sku
        TEXT brand
        TEXT name_en
        TEXT name_ar
        TEXT description_en
        TEXT description_ar
        TEXT category
        DOUBLE price
        INTEGER stock
        TEXT image_url
        TEXT gallery_images
        TEXT details_json
        TEXT variations_json
        TEXT badge
        INTEGER featured
        BOOLEAN is_featured
        TIMESTAMPTZ created_at
    }

    orders {
        SERIAL id PK
        TEXT order_number UK
        INTEGER user_id FK
        INTEGER is_guest
        TEXT customer_name
        TEXT customer_email
        TEXT customer_phone
        TEXT shipping_address
        TEXT shipping_city
        TEXT shipping_country
        INTEGER is_gift
        TEXT recipient_name
        TEXT recipient_phone
        TEXT recipient_address
        TEXT recipient_city
        TEXT recipient_country
        TEXT gift_message
        INTEGER gift_wrap
        TEXT payment_method
        TEXT payment_provider
        TEXT payment_status
        TEXT payment_reference
        TIMESTAMPTZ paid_at
        TEXT card_last4
        DOUBLE subtotal
        DOUBLE discount_amount
        DOUBLE shipping_fee
        DOUBLE total
        INTEGER points_redeemed
        INTEGER points_earned
        INTEGER points_claimed
        TEXT status
        TIMESTAMPTZ created_at
    }

    order_items {
        SERIAL id PK
        INTEGER order_id FK
        INTEGER product_id
        TEXT product_name_en
        TEXT product_name_ar
        TEXT brand
        TEXT image_url
        DOUBLE unit_price
        INTEGER quantity
        TEXT selected_options_json
    }

    loyalty_transactions {
        SERIAL id PK
        INTEGER user_id FK
        INTEGER order_id FK
        INTEGER points_delta
        TEXT reason
        TIMESTAMPTZ created_at
    }

    payment_events {
        SERIAL id PK
        INTEGER order_id FK
        TEXT provider
        TEXT event_type
        TEXT reference
        TEXT status
        TEXT payload_json
        TIMESTAMPTZ created_at
    }

    newsletter_subscribers {
        SERIAL id PK
        TEXT email UK
        TEXT locale
        INTEGER user_id FK
        TIMESTAMPTZ created_at
    }
```

---

## Table Definitions

### 1. `users`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `INTEGER` | `PRIMARY KEY` | Auto-incrementing user ID |
| `name` | `TEXT` | `NOT NULL` | |
| `email` | `TEXT` | `NOT NULL UNIQUE` | Stored lowercase |
| `password_hash` | `TEXT` | `NOT NULL` | `<16-byte-salt-hex>:<64-byte-scrypt-hex>` |
| `role` | `TEXT` | `NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin'))` | |
| `loyalty_points` | `INTEGER` | `NOT NULL DEFAULT 0` | Determines tier (`Pearl`, `Emerald >= 1000`, `Opal Royal >= 5000`) |
| `created_at` | `TIMESTAMPTZ` / `TEXT` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | |

### 2. `products`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `INTEGER` | `PRIMARY KEY` | |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | Generated via `slugify(brand + "-" + name_en)` with numeric suffix on collision |
| `sku` | `TEXT` | Nullable | Product SKU code |
| `brand` | `TEXT` | `NOT NULL` | Uppercase on creation/update |
| `name_en`, `name_ar` | `TEXT` | `NOT NULL` | `name_ar` falls back to `name_en` if omitted on creation |
| `description_en`, `description_ar` | `TEXT` | `NOT NULL` | `description_ar` falls back to `description_en` if omitted |
| `category` | `TEXT` | `NOT NULL CHECK (category IN ('watches', 'perfumes', 'wallets', 'gifts'))` | |
| `price` | `DOUBLE PRECISION` / `REAL` | `NOT NULL CHECK (price >= 0)` | Jordanian Dinar (`JD`) |
| `stock` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (stock >= 0)` | Decremented on checkout; restored on payment fail / order cancel |
| `image_url` | `TEXT` | `NOT NULL` | R2 HTTPS URL or `/images/...` / `/uploads/...` |
| `gallery_images` | `TEXT` | `NOT NULL DEFAULT '[]'` | JSON array of image URLs |
| `details_json` | `TEXT` | `NOT NULL DEFAULT '{}'` | JSON `ProductDetails` object |
| `variations_json` | `TEXT` | `NOT NULL DEFAULT '[]'` | JSON `ProductVariationGroup[]` array |
| `badge` | `TEXT` | Nullable | `BESTSELLER`, `NEW`, `LIMITED`, `GIFT READY`, or `null` |
| `featured` | `INTEGER` | `NOT NULL DEFAULT 1` | Legacy integer flag kept synced with `is_featured` |
| `is_featured` | `BOOLEAN` / `INTEGER` | `NOT NULL DEFAULT FALSE` / `0` | Admin-managed Featured Products flag (`isFeatured: boolean`) |
| `created_at` | `TIMESTAMPTZ` / `TEXT` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | |

### 3. `orders`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `INTEGER` | `PRIMARY KEY` | |
| `order_number` | `TEXT` | `NOT NULL UNIQUE` | Format: `OPL-<YEAR>-<6-digit-random>` |
| `user_id` | `INTEGER` | `REFERENCES users(id) ON DELETE SET NULL` | `NULL` for guests until claimed |
| `is_guest` | `INTEGER` | `NOT NULL DEFAULT 1` | `0` for signed-in users or claimed orders |
| `customer_name`, `customer_email`, `customer_phone` | `TEXT` | `NOT NULL` | Buyer contact fields |
| `shipping_address`, `shipping_city`, `shipping_country` | `TEXT` | `NOT NULL` | Buyer shipping fields |
| `is_gift` | `INTEGER` | `NOT NULL DEFAULT 0` | `1` for gift orders |
| `recipient_name`, `recipient_phone`, `recipient_address`, `recipient_city`, `recipient_country` | `TEXT` | Nullable | Required when `is_gift = 1` |
| `gift_message` | `TEXT` | Nullable | Optional personal card note |
| `gift_wrap` | `INTEGER` | `NOT NULL DEFAULT 0` | `1` for complimentary marble box & ribbon |
| `payment_method` | `TEXT` | `NOT NULL CHECK (payment_method IN ('cliq', 'visa', 'cod'))` | `'cliq'` (manual admin), `'cod'`, or legacy `'visa'` (`cod` rejected when `is_gift = 1`) |
| `payment_provider` | `TEXT` | `NOT NULL DEFAULT 'cod'` | `'cliq'`, `'cod'`, or legacy `'paytabs'` / `'sandbox'` |
| `payment_status` | `TEXT` | `NOT NULL DEFAULT 'cod_pending' CHECK (payment_status IN ('awaiting_payment', 'paid', 'failed', 'cancelled', 'cod_pending', 'refunded'))` | Tracks settlement lifecycle |
| `payment_reference` | `TEXT` | Nullable | PayTabs `tran_ref` or Sandbox `SBX-...` |
| `paid_at` | `TIMESTAMPTZ` / `TEXT` | Nullable | Populated when `payment_status` becomes `'paid'` |
| `card_last4` | `TEXT` | Nullable | Last 4 digits if paid by card |
| `subtotal`, `discount_amount`, `shipping_fee`, `total` | `DOUBLE PRECISION` / `REAL` | `NOT NULL` | `shipping_fee` defaults to `0` (complimentary) |
| `points_redeemed`, `points_earned`, `points_claimed` | `INTEGER` | `NOT NULL DEFAULT 0` | `points_claimed = 1` once earned points are credited |
| `status` | `TEXT` | `NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled'))` | |
| `created_at` | `TIMESTAMPTZ` / `TEXT` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | |

### 4. `order_items`

Snapshots purchased item details, option selections, and pricing at checkout time.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `INTEGER` | `PRIMARY KEY` | |
| `order_id` | `INTEGER` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | |
| `product_id` | `INTEGER` | `NOT NULL` | Reference to original product ID |
| `product_name_en`, `product_name_ar`, `brand`, `image_url` | `TEXT` | `NOT NULL` | Snapshot fields |
| `unit_price` | `DOUBLE PRECISION` / `REAL` | `NOT NULL` | Base product price + validated option `price_delta` |
| `quantity` | `INTEGER` | `NOT NULL CHECK (quantity > 0)` | |
| `selected_options_json` | `TEXT` | `NOT NULL DEFAULT '{}'` | JSON map of selected variation option labels |

### 5. `loyalty_transactions`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `INTEGER` | `PRIMARY KEY` | |
| `user_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | |
| `order_id` | `INTEGER` | `REFERENCES orders(id) ON DELETE SET NULL` | `NULL` for welcome gifts |
| `points_delta` | `INTEGER` | `NOT NULL` | Positive for earn/welcome/refund; negative for redemption/reversal |
| `reason` | `TEXT` | `NOT NULL` | Audit ledger description |
| `created_at` | `TIMESTAMPTZ` / `TEXT` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | |

### 6. `payment_events`

Audit trail of every gateway initiation, IPN callback, return redirect verification, and sandbox settlement.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `INTEGER` | `PRIMARY KEY` | |
| `order_id` | `INTEGER` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | |
| `provider` | `TEXT` | `NOT NULL` | `'paytabs'` or `'sandbox'` |
| `event_type` | `TEXT` | `NOT NULL` | e.g., `'initiated'`, `'paytabs_ipn_callback'`, `'paytabs_return_redirect'`, `'sandbox_payment_completed'` |
| `reference` | `TEXT` | Nullable | Gateway reference |
| `status` | `TEXT` | `NOT NULL` | `'awaiting_payment'`, `'paid'`, `'failed'`, or `'cancelled'` |
| `payload_json` | `TEXT` | `NOT NULL DEFAULT '{}'` | Serialized gateway payload |
| `created_at` | `TIMESTAMPTZ` / `TEXT` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | |

### 7. `newsletter_subscribers`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `INTEGER` | `PRIMARY KEY` | |
| `email` | `TEXT` | `NOT NULL UNIQUE` | Stored lowercase |
| `locale` | `TEXT` | `NOT NULL DEFAULT 'en'` | `'en'` or `'ar'` |
| `user_id` | `INTEGER` | `REFERENCES users(id) ON DELETE SET NULL` | Linked if subscriber was signed in |
| `created_at` | `TIMESTAMPTZ` / `TEXT` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | |

---

## Seeded Catalog ([src/lib/server/db/seed.ts](../src/lib/server/db/seed.ts))

When `products` is empty, 8 curated items are inserted (4 flagship items marked `is_featured = TRUE / 1`):

| Brand | English Name | Category | Price (JD) | Initial Stock | Badge | Featured |
| --- | --- | --- | --- | --- | --- | --- |
| `ROLEX` | Datejust 41 | `watches` | `8,850.000 JD` | `4` | `BESTSELLER` | `Yes` |
| `TOM FORD` | Oud Wood | `perfumes` | `225.000 JD` | `18` | `NEW` | `Yes` |
| `MONTBLANC` | Meisterstück Wallet | `wallets` | `340.000 JD` | `12` | `null` | `Yes` |
| `OMEGA` | Seamaster Diver 300M | `watches` | `3,975.000 JD` | `6` | `LIMITED` | `No` |
| `AMOUAGE` | Interlude Man | `perfumes` | `260.000 JD` | `15` | `BESTSELLER` | `No` |
| `OPAL` | Opal Amber Extrait | `perfumes` | `205.000 JD` | `22` | `NEW` | `No` |
| `OPAL` | Emerald Calfskin Cardholder | `wallets` | `175.000 JD` | `14` | `NEW` | `No` |
| `OPAL` | Signature Marble Gift Coffret | `gifts` | `360.000 JD` | `9` | `GIFT READY` | `Yes` |
