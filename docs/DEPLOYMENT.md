# Deployment, Infrastructure & Environment Guide

This document covers environment configuration, PostgreSQL, Cloudflare R2 storage, PayTabs Jordan, Resend emails, and verification checks for **OPAL**.

---

## Environment Variables (`.env.example`)

Copy `.env.example` to `.env.local` (for local development) or configure these variables in your hosting provider (Vercel, Railway, Render, Docker, etc.):

| Variable | Required in Prod | Default / Example | Purpose |
| --- | --- | --- | --- |
| `OPAL_SESSION_SECRET` | **Yes** | Random 32+ char string | Signs `opal_session` cookies and sandbox payment tokens |
| `NEXT_PUBLIC_APP_URL` | **Yes** | `https://opal.luxury` | Public origin for `metadataBase`, `sitemap.xml`, `robots.txt`, and PayTabs callback/return URLs |
| `DATABASE_URL` | **Yes** *(unless fallback enabled)* | `postgresql://user:pass@host:5432/opal` | PostgreSQL connection string (`pg.Pool`) |
| `DATABASE_SSL` | Conditional | `false` (`true` auto-enabled for Neon/Supabase/`sslmode=require`) | Enables TLS for PostgreSQL connections |
| `ALLOW_SQLITE_FALLBACK` | No | `false` | Set `true` only when running `next start` locally without Postgres (`data/opal.db`) |
| `STORAGE_PROVIDER` | Recommended | `r2` (prod) / `local` (dev) | Forces `"r2"` or `"local"` (`public/uploads/`) media upload target |
| `ALLOW_LOCAL_STORAGE_FALLBACK` | No | `false` | Set `true` only when running `next start` locally without R2 credentials |
| `R2_ACCOUNT_ID` | **Yes** *(if using R2)* | Cloudflare account ID | Builds `https://<account>.r2.cloudflarestorage.com` endpoint |
| `R2_ACCESS_KEY_ID` | **Yes** *(if using R2)* | R2 API token key ID | S3-compatible access key |
| `R2_SECRET_ACCESS_KEY` | **Yes** *(if using R2)* | R2 API token secret | S3-compatible secret key |
| `R2_BUCKET_NAME` | **Yes** *(if using R2)* | `opal-media` | Target Cloudflare R2 bucket |
| `R2_PUBLIC_URL` | **Yes** *(if using R2)* | `https://pub-xxxx.r2.dev` or custom CDN domain | Public HTTPS prefix returned by `/api/admin/upload` |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | **Yes** | `9627XXXXXXXX` | Store concierge WhatsApp number (international digits without `+`) used by CliQ checkout |
| `NEXT_PUBLIC_CLIQ_ALIAS` | **Yes** | `OPAL` | CliQ transfer alias displayed with one-click copy in checkout |
| `NEXT_PUBLIC_CLIQ_ACCOUNT_NAME` | **Yes** | `OPAL Luxury Atelier` | CliQ beneficiary account name displayed in checkout |
| `PAYMENT_PROVIDER` | Optional *(legacy Visa)* | `sandbox` | Legacy card gateway selector (`paytabs` / `sandbox`); currently disabled on storefront |
| `PAYTABS_BASE_URL` | No | `https://secure-jordan.paytabs.com` | PayTabs Jordan API base URL |
| `PAYTABS_PROFILE_ID` | **Yes** *(if using PayTabs)* | Merchant Profile ID | PayTabs Jordan profile identifier |
| `PAYTABS_SERVER_KEY` | **Yes** *(if using PayTabs)* | Merchant Server Key | Authorizes `/payment/request` & `/payment/query` and verifies IPN HMAC signatures |
| `RESEND_API_KEY` | Recommended | `re_...` | Enables real transactional email delivery via Resend (console-logs when unset) |
| `EMAIL_FROM` | No | `OPAL Atelier <concierge@opal.luxury>` | Verified sender address in Resend |

---

## Service Setup Notes

### 1. PostgreSQL
- Managed services such as **Neon**, **Supabase**, **Railway**, or self-hosted Postgres work out of the box.
- No separate migration CLI is required: on the first server request, `getDb()` calls `initPostgresSchema()` to create all 7 tables and apply additive column migrations, then calls `seedData()` if `users` / `products` are empty.
- Note: Do not run concurrent schema races during cold boot; once tables exist, subsequent boots run `CREATE TABLE IF NOT EXISTS` safely.

### 2. Cloudflare R2 (Product Images)
1. Create a bucket (e.g. `opal-media`) in Cloudflare R2 and enable either **Public Development URL** (`https://pub-...r2.dev`) or attach a custom domain.
2. Create an R2 API Token with **Object Read & Write** permissions on that bucket.
3. Configure `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`, and `STORAGE_PROVIDER=r2`.
4. [next.config.ts](../next.config.ts) already allowlists `**.r2.dev` and `**.r2.cloudflarestorage.com` in `images.remotePatterns`.
5. Remember to also configure CORS on the R2 bucket if direct browser fetches/previews require it.

### 3. PayTabs Jordan (`JOD`)
1. Set `NEXT_PUBLIC_APP_URL` to your HTTPS deployment URL (PayTabs requires publicly reachable `callback` URLs for IPN notifications).
2. Set `PAYTABS_PROFILE_ID`, `PAYTABS_SERVER_KEY`, `PAYTABS_BASE_URL=https://secure-jordan.paytabs.com`, and `PAYMENT_PROVIDER=paytabs`.
3. IPN callbacks hit `POST /api/payments/paytabs/callback`, verify the `Signature` header, and independently verify the transaction via `POST /payment/query` before crediting loyalty points or marking the order `paid`.
4. While `PAYTABS_*` keys are unset (or `PAYMENT_PROVIDER=sandbox`), card checkouts route cleanly to `/checkout/sandbox` so full end-to-end payment success, failure, cancellation, and stock/loyalty rollback flows can be tested offline.

### 4. Transactional Email (Resend)
- Verify your sending domain in Resend and set `RESEND_API_KEY` + `EMAIL_FROM`.
- Order confirmation and status emails are automatically sent only for registered customers (`user_id !== null`).

---

## Quality & Verification Commands

Run these checks before every deployment:

```bash
# 1. TypeScript strict check
npx tsc --noEmit

# 2. ESLint
npm run lint

# 3. Vitest unit & settlement tests
npm test

# 4. Production build (set DATABASE_URL or ALLOW_SQLITE_FALLBACK=true when running `npm start` locally)
npm run build
```

> **Windows Tip:** If `.next` contains stale route artifacts after pulling or renaming App Router routes, remove `.next` before running `npm run build`.

---

## Pre-Production Checklist (Remaining Client / Security Items)

Before pointing a live public domain and real merchant keys at production traffic, complete **Point 1** and client content updates:

1. **Authentication & Endpoint Hardening (Point 1 — deferred for dev convenience):**
   - Fail fast in production if `OPAL_SESSION_SECRET` is missing instead of falling back to the default dev secret in `auth.ts` / `sandbox.ts`.
   - Remove auto-seeded demo credentials and demo login hints from the UI/seed script, or rotate admin credentials immediately after first boot.
   - Remove unauthenticated `GET /api/orders?orderNumber=...` lookup from `src/app/api/orders/route.ts` (keep verified `GET /api/orders/track?orderNumber=...&email=...` instead).
   - Add rate limiting on `/api/auth/login`, `/api/auth/register`, `/api/orders`, and `/api/orders/track`.
2. **Client Business Details:**
   - Replace placeholder policy, contact, and footer copy once provided by the client.
   - Configure delivery fees (`shipping_fee`) if the client switches away from `0 JD` complimentary delivery.
