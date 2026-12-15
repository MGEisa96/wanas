# Wanas discovery report

**Branch:** `audit/discovery`  
**Scope:** discovery only — no application source modified during discovery.

---

## Product verdict

**ونس (Wanas)** is an Arabic-first handmade ecommerce site for ceramics, accessories, decor, gifts, and candles in Egypt. Customers browse and order on-site; staff fulfill via a private dashboard. Money moves offline: **COD**, **InstaPay**, or **WhatsApp confirmation** — no card gateway.

### Who uses it

1. **Shoppers (anonymous)** — browse, cart, checkout  
2. **Staff admins** — catalog, orders, settings  
3. **Owner** (`mge3696@gmail.com`) — everything + user removal, audit logs, order delete  

### Value

- Sell handmade goods without a full marketplace or payment processor  
- Keep inventory/order state live for the shop + workshop  
- Close high-touch sales on WhatsApp when needed  

---

## Technology Stack Summary

| Layer | Choice | Version (resolved) |
| --- | --- | --- |
| Framework | Next.js App Router | 16.3.3 |
| UI | React + React DOM | 19.2.8 |
| Language | TypeScript | ~5.9 |
| Styling | Tailwind CSS | 4.3.x |
| Data | Supabase Postgres + RLS + Realtime | `@supabase/supabase-js` 2.120.0, `@supabase/ssr` 0.12.7 |
| Auth | Supabase Auth (staff only) | same |
| Media | Cloudinary primary; Supabase Storage `wanas` fallback | `cloudinary` 2.11.0 |
| Hosting | Vercel (assumed from deploy / geo header) | UNKNOWN exact plan from code alone |
| Package manager | Yarn (`yarn.lock`) | — |
| Lint | ESLint + `eslint-config-next` | 9.x / 16.3.3 |

No middleware. No customer accounts. Cart = `localStorage`.

---

## Application Architecture Map

```
Browser (RTL storefront + dashboard)
  ├─ Client state: cart (localStorage), UI/theme/lang, StoreProvider (Supabase realtime)
  ├─ Public pages → POST /api/orders → place_order RPC (SECURITY DEFINER)
  ├─ Staff pages → Supabase Auth JWT → /api/dashboard/*, /api/cloudinary/upload
  └─ Errors → POST /api/errors → error_logs

Supabase
  ├─ Auth (staff users)
  ├─ Postgres (8 tables + place_order)
  ├─ Realtime (catalog/orders/settings)
  └─ Storage bucket wanas (fallback media)

Cloudinary — product image CDN
WhatsApp — deep links only (wa.me)
```

### Top-level layout

- `app/` — routes + API  
- `components/shop/` — storefront shell  
- `components/dashboard/` — staff UI  
- `lib/` — domain + clients  
- `supabase/migrations/` — schema  
- `scripts/` — seed/import  

---

## Feature Inventory

### Customer

- Home (featured + categories)  
- Shop (search, category, sort)  
- PDP (`/product/[slug]`) — gallery, qty, add to cart, WhatsApp  
- Cart / Checkout / Thank-you (`/order/[id]` via `sessionStorage` only)  
- AR/EN + light/dark  
- Egypt phone validation  

### Staff dashboard

- Overview (stats, new-order cues)  
- Orders pipeline  
- Products CRUD (bilingual, images, stock, featured, draft/active)  
- Categories CRUD  
- Store settings (brand, phones, shipping, payment toggles, hero, featured)  
- Users (create admin, change own password)  
- Logs (owner)  
- Runtime errors  

### Not present

- Customer login / order history / email tracking  
- Card payments / Stripe / Paymob  
- Wishlist, reviews, coupons, multi-warehouse  
- Automated tests  

---

## User Roles & Permissions

| Role | How decided | Can do | Cannot (as coded) |
| --- | --- | --- | --- |
| Guest shopper | No auth | Browse active catalog; place order | See orders in DB after leaving device; staff routes |
| Admin | Supabase user + `admins` row | Catalog, settings, uploads, create admins, view errors, update orders | Logs tab; delete users; delete orders (UI) |
| Owner | Hardcoded email `mge3696@gmail.com` (`lib/owner.ts` + SQL `is_owner()`) | All admin + audit logs, delete users/orders/errors | — |

**Note:** UI role is email-based; DB `admins.role` is not the display source of truth.

---

## Routes

| Path | Purpose |
| --- | --- |
| `/` | Home + featured |
| `/shop` | Catalog filters |
| `/product/[slug]` | Product detail |
| `/cart` | Cart |
| `/checkout` | Checkout |
| `/order/[id]` | Thank-you (sessionStorage) |
| `/dashboard` | Staff shell |
| `/dashboard/login` | Password / magic link / forgot |
| `/dashboard/reset-password` | Set new password |

### API endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/orders` | Public | Place order |
| POST | `/api/dashboard/users` | Staff | Create admin |
| DELETE | `/api/dashboard/users` | Owner | Remove admin |
| POST | `/api/cloudinary/upload` | Staff | Image upload |
| POST | `/api/errors` | Public | Error ingest |
| GET | `/api/analytics/geo` | Public | Country hint |
| GET | `/api/assets` | Public | Placeholder assets (likely unused) |

---

## Main User Journeys

### Shopper

1. Land `/` → shop / category  
2. Add items → cart (`wanas-cart`)  
3. Checkout: identity, EG phone, delivery/pickup, COD|InstaPay|WhatsApp  
4. `POST /api/orders` → stock locked & decremented → order `new`  
5. Thank-you page; WhatsApp may open if that method chosen  
6. Closing the browser loses thank-you data (no server re-read under RLS)

### Staff

1. `/dashboard/login` (password / magic link / forgot)  
2. Gate: session + `admins` (non-owners kicked if removed)  
3. Confirm/prepare/ship orders; edit catalog; tune settings  
4. Owner manages users + audit  

---

## Business Logic Overview

**Pricing & stock**  
Server re-validates live prices/stock at checkout. `place_order` locks rows `FOR UPDATE`, rejects insufficient stock, decrements stock, inserts order.

**Shipping**  
Flat fee from settings; free over threshold; `0` for pickup. Defaults in seed: flat **60**, free over **800** (EGP assumed).

**Payments**

- COD — pay on delivery  
- InstaPay — manual transfer; instructions on thank-you  
- WhatsApp — order saved, then prefilled chat  

**Order statuses**  
`new → confirmed → preparing → shipped → done` (+ `cancelled`).  
**Gap:** cancel does **not** restore stock in migration/API.

**Catalog**  
If DB empty/errors, storefront can fall back to `lib/seed.ts`.

---

## Database (summary)

Migration: `supabase/migrations/20260314190000_wanas_initial_schema.sql`

Tables: `admins`, `store_settings`, `products`, `categories`, `orders`, `audit_settings`, `audit_logs`, `error_logs`  
RPC: `place_order` (SECURITY DEFINER)  
Helpers: `is_owner()`, `is_staff()`  
Only hard FK: `admins.uid → auth.users`

---

## External Integrations

| Service | Use |
| --- | --- |
| Supabase Auth / Postgres / Realtime / Storage | Staff auth, data, live updates, image fallback |
| Cloudinary | Primary product images |
| WhatsApp (`wa.me`) | Customer + order messaging (no Business API) |
| Vercel | Hosting; `x-vercel-ip-country` for geo API |
| ipwho.is | Geo fallback (`lib/geo.ts`) |

Stub / unused: `lib/analytics.ts` (no-op), `/api/assets`, geo helpers largely uncalled.

---

## Testing Infrastructure

| Item | Status |
| --- | --- |
| Unit / integration / e2e | **None** |
| Test runner config | **None** |
| `npm test` / `yarn test` | **Missing** |
| Quality gate | `eslint` only |

---

## Missing Information / UNKNOWN

1. Formal product roadmap, SLAs, return/refund policy — not in code  
2. Legal entity, VAT, shipping coverage map beyond “Egypt”  
3. Whether cancel should restock (not implemented)  
4. Full Settings fields: some typed fields may not all be in UI — UNKNOWN  
5. Production email provider / deliverability for magic link & reset  
6. Whether `/api/assets` and geo analytics are intentional leftover  
7. `BUSINESS.md` still says Firestore/Firebase — stale  
8. `PROJECT_AUDIT/` is a prior Firebase-era audit — not current truth  
9. Exact production domain strategy — UNKNOWN from repo alone  
10. Passkeys enabled in Supabase dashboard earlier — not wired in app code  

---

## Initial Risk Assessment (discovery)

| Risk | Severity | Why |
| --- | --- | --- |
| No automated tests | High | Checkout/stock/RLS regressions easy to ship |
| Owner email hardcoded | High | Rotation/ops friction; security coupling |
| Order thank-you = sessionStorage only | Medium | Customer can’t reopen receipt |
| Cancel without restock | Medium→Critical (confirmed in Phase 3) | Inventory drift |
| Stale docs | Medium | Wrong ops assumptions |
| Public `error_logs` insert | Medium→High | Spam/noise |
| Dev `ord_demo_*` fallback | Medium | Must never run as production behavior |
| No middleware | Low–Med | Dashboard client-gated; APIs check JWT |
