# REST API Reference

All API routes live under `src/app/api/`. Authentication uses an HTTP-only cookie named `opal_session` (`sameSite: "lax"`, `path: "/"`, 14-day TTL) containing a base64url JSON payload (`uid`, `role`, `exp`) signed with HMAC-SHA256.

---

## Authentication Endpoints

### `GET /api/auth/session`
Returns the signed-in user, their recent orders (up to 20, with hydrated `items`), and recent loyalty transactions (up to 30). Unauthenticated requests return `{ user: null, orders: [], loyaltyTransactions: [] }` (`200`).

### `POST /api/auth/login`
Authenticates an existing user by email (case-insensitive) and password.
- **Request JSON:** `{ email: string, password: string }`
- **Responses:** `200` `{ user }` (sets `opal_session`), `400`, `401`.

### `POST /api/auth/register`
Creates a `customer` account with `+150` welcome points, optionally claiming points from a settled unclaimed guest order, and triggers a welcome email via Resend.
- **Request JSON:** `{ name: string, email: string, password: string, claimOrderNumber?: string }` (`password.length >= 8`)
  - Claiming succeeds when `user_id IS NULL`, `points_claimed = 0`, and `payment_status IN ('paid', 'cod_pending')`.
- **Responses:** `201` `{ user, claimedOrderPts }`, `400`, `409` (duplicate email).

### `POST /api/auth/logout`
Clears `opal_session`. Response: `200` `{ ok: true }`.

---

## Product Catalog Endpoints

### `GET /api/products`
Lists products ordered by `is_featured DESC, id ASC`.
- **Optional Query Params:** `category` (`watches | perfumes | wallets | gifts | all`), `brand`, `featured` (`true | false`), `q` (substring match across English/Arabic titles, brand, descriptions).
- **Response (`200`):** `{ products: Product[] }` (each product includes `isFeatured: boolean`)

### `POST /api/products` *(Admin only)*
Creates a product with an auto-generated unique `slug`.
- **Request JSON:** `{ brand, sku?, name_en, name_ar?, description_en, description_ar?, category, price, stock?, image_url?, gallery_images?, details?, variations?, badge?, isFeatured? }`
- **Responses:** `201` `{ product }`, `400`, `403`.

### `PATCH /api/products/[id]` *(Admin only)*
Partially updates a product's fields (`sku`, `brand`, `name_en`, `name_ar`, `description_en`, `description_ar`, `category`, `price`, `stock`, `image_url`, `gallery_images`, `details`, `variations`, `badge`, `isFeatured`), including one-click `{ isFeatured: boolean }` toggle payloads.
- **Responses:** `200` `{ product }`, `400`, `403`, `404`.

### `DELETE /api/products/[id]` *(Admin only)*
Deletes a product by numeric ID.
- **Responses:** `200` `{ deleted: true }`, `400`, `403`, `404`.

---

## Orders & Tracking Endpoints

### `GET /api/orders`
- **Admin:** Returns all orders with hydrated `items` (`ORDER BY id DESC`).
- **Query `?orderNumber=...`:** Returns a single order by `order_number` (`404` if missing). *(Public order-number lookup remains active for dev convenience until Point 1 hardening; use `/api/orders/track` for verified tracking.)*
- **Signed-in Customer:** Returns that user's orders (`ORDER BY id DESC`).
- **Guest (no query):** Returns `{ orders: [] }`.

### `GET /api/orders/track`
Verified customer/guest order tracking used by `/orders/track`.
- **Query Params:** `?orderNumber=...&email=...`
  - Returns the order (`200 { order }`) if caller is admin, owns the order (`order.user_id === user.id`), or supplies `email` matching `order.customer_email` (case-insensitive). Returns `403` on mismatch, `404` if not found.
- **No `orderNumber` (signed-in user):** Returns up to 30 user orders (`200 { orders }`).
- **Unauthenticated without `orderNumber`:** Returns `400`.

### `POST /api/orders`
Creates a Cash on Delivery storefront order inside a database transaction, validates stock & product variations (`selectedOptions` + `price_delta`), decrements `products.stock`, and applies loyalty redemptions.
- **Note:** Visa card checkout is currently disabled (`400`), and CliQ transfers are handled via WhatsApp concierge verification before manual entry via `POST /api/admin/orders`.
- **Request JSON:**
  - `items`: `Array<{ productId: number, quantity: number, selectedOptions?: Record<string, string> }>`
  - `customerName`, `customerEmail`, `customerPhone`, `shippingAddress`, `shippingCity`, `shippingCountry`
  - `isGift`: `boolean` (`400` if `isGift && paymentMethod === "cod"`)
  - `paymentMethod`: `"cod"` (`"visa"` and `"cliq"` rejected on public checkout with `400`)
  - `pointsToRedeem?`: Signed-in users only; multiples of `100`, capped at `50%` of `subtotal` and user balance
- **Responses:**
  - `201`: `{ order }` (`payment_provider: "cod"`, `payment_status: "cod_pending"`, `status: "confirmed"`; awards loyalty points and sends confirmation email for registered users).
  - `400` (validation/stock/gift lock/disabled Visa).

### `POST /api/admin/orders` *(Admin only)*
Creates a manual order (primarily after verifying a customer's CliQ transfer on WhatsApp, or manual COD) inside a DB transaction.
- **Request JSON:** `{ customerName, customerEmail, customerPhone, shippingAddress, shippingCity?, shippingCountry?, userId?, items, paymentMethod?: "cliq" | "cod", status?: "confirmed" | "pending", isGift?, recipientName?, recipientPhone?, recipientAddress?, recipientCity?, recipientCountry?, giftMessage?, giftWrap?, cliqReference?, notes?, shippingFee? }`
- Automatically links existing registered users by `email` when `userId` is omitted, validates stock & `ProductVariations`, decrements stock atomically, inserts an audit `payment_events` row, awards Opal Privé points, and sends confirmation email for registered members.
- **Responses:** `201` `{ order }`, `400`, `403`.

### `PATCH /api/orders/[id]` *(Admin only)*
Updates an order's fulfillment status (`pending | confirmed | shipped | delivered | cancelled`).
- Reopening an already-`cancelled` order is rejected with `400`.
- Confirming a `pending` manual `cliq` order (`payment_status = 'awaiting_payment'`) marks `payment_status = 'paid'`, sets `paid_at`, logs a `manual_cliq_confirmed` event, and credits unclaimed earned loyalty points.
- Transitioning a non-cancelled order to `cancelled` runs in a transaction: sets `payment_status` to `refunded` (if previously `paid`) or `cancelled`/`failed`, restores `products.stock` (unless payment settlement had already restored it), refunds `points_redeemed`, and reverses `points_earned` (if `points_claimed === 1`).
- Dispatches `sendOrderStatusEmail()` for registered users when status changes.
- **Responses:** `200` `{ order }`, `400`, `403`, `404`.

---

## Payment Gateway Endpoints

### `GET /api/payments/config`
Returns active payment gateway metadata: `{ provider: "paytabs" | "sandbox", paytabsConfigured: boolean, currency: "JOD" }`.

### `POST /api/payments/paytabs/callback`
PayTabs IPN webhook receiver.
- Verifies HMAC-SHA256 `signature` header against `PAYTABS_SERVER_KEY`.
- Re-queries PayTabs Jordan `/payment/query` with `tran_ref` to confirm payment status.
- Calls `markOrderPaid()` (`response_status === "A"`) or `markOrderFailedOrCancelled()`.
- **Responses:** `200` `{ received: true }`, `400`, `401`, `502`, `503`.

### `GET` / `POST /api/payments/paytabs/return`
Browser return handler after PayTabs hosted checkout. Re-verifies `tranRef` via `/payment/query`, updates settlement if needed, and issues a `303` redirect to `/checkout/result?orderNumber=...`.

### `POST /api/payments/sandbox/complete`
Completes a hosted `/checkout/sandbox` payment session.
- **Request JSON:** `{ orderNumber, reference, token, outcome: "paid" | "failed" | "cancelled", visa?: { cardHolder, cardNumber, expiry, cvv } }`
- Validates HMAC `token` (`verifySandboxToken`) and, when `outcome === "paid"`, validates Visa details via `validateVisaDetails()`.
- **Responses:** `200` `{ ok: true, order, redirectUrl }`, `400`, `403`, `404`, `500`.

---

## Newsletter Endpoints

### `GET /api/newsletter` *(Admin only)*
Lists all newsletter subscribers ordered newest-first. Response: `200` `{ subscribers }`, `403`.

### `POST /api/newsletter`
Subscribes an email to OPAL updates (attaches `user_id` if signed in).
- **Request JSON:** `{ email: string, locale?: "en" | "ar" }`
- **Responses:** `201` `{ ok: true, alreadySubscribed: false }`, `200` `{ ok: true, alreadySubscribed: true }`, `400`, `500`.

---

## Admin Media Upload Endpoint

### `POST /api/admin/upload` *(Admin only)*
Uploads an image using the active `StorageAdapter` (**Cloudflare R2** object key `products/<timestamp>-<name>.<ext>`, or **local** `public/uploads/` fallback in dev).
- **Request:** `multipart/form-data` with field `file`
- **Constraints:** MIME types `image/jpeg`, `image/png`, `image/webp`, `image/avif`; max size `5 MB` (`5 * 1024 * 1024` bytes).
- **Responses:** `201` `{ url, key, provider }`, `400`, `403`, `500`.
