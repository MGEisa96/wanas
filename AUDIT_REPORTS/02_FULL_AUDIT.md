# Phase 3 – Full Application Audit Report

**Branch:** `audit/discovery`  
**Mode:** read-only (no source changes, no package installs, no destructive DB)  
**Product:** ونس / Wanas — handmade ecommerce (COD / InstaPay / WhatsApp)

Issue IDs are listed in detail in [03_ISSUES_REGISTER.md](./03_ISSUES_REGISTER.md).

---

## Executed checks

| Check | Result |
| --- | --- |
| `yarn lint` | Pass with **2 warnings** (`lib/analytics.ts` unused stub params) |
| `yarn tsc --noEmit` | **Pass** |
| `yarn build` | **Pass** (Next 16.3.3 Turbopack; 15 routes) |
| `yarn test` / Playwright / Jest / Vitest | **Not available** — no test script, no configs, 0 test files |
| `npm audit` | **Not run** — project uses `yarn.lock` only (`ENOLOCK`) |
| Public storefront smoke | Shop loads **18 products**; empty cart UI OK |
| Staff dashboard / real checkout | **Not tested** — no non-production credentials; no destructive order tests |
| Live RLS / Auth dashboard settings | **Not verified** against hosted Supabase console |
| Lighthouse / Core Web Vitals tooling | **Not run** — no approval to add tooling |

---

## 1. Technical & Architecture

### Strengths

- Clear App Router split: public shop vs `/dashboard`
- Checkout prices come from DB/RPC (not client-trusted)
- `place_order` uses row locks for stock
- Typed commerce domain in `lib/commerce.ts`
- Error boundaries: `app/error.tsx`, `app/global-error.tsx`

### Weaknesses

- Almost all pages are `"use client"`; root providers wrap the whole app → poor RSC use, heavier JS
- No `middleware.ts` — dashboard gate is client-only
- Storefront opens **3 Realtime** channels per anonymous visitor
- Empty/error catalog falls back to **seed products** (dangerous in prod)
- Dashboard is a large client monolith (`DashboardApp.tsx`)
- `metadataBase` is `https://wanas.local`
- Stale docs (`BUSINESS.md`, `PROJECT_AUDIT/`) still describe Firebase

### Practical direction

RSC for catalog; cart/theme as islands; middleware for staff; remove seed/demo fallbacks in deployed envs; split dashboard tabs.

**Related issues:** WAN-002, WAN-008, WAN-010, WAN-011, WAN-013, WAN-021, WAN-025, WAN-027, WAN-028

---

## 2. Functional Testing

| Feature | Method | Result |
| --- | --- | --- |
| Home / shop catalog | Live public browser | Pass — products visible |
| Empty cart | Live public browser | Pass — empty cart heading/CTA |
| Checkout invalid inputs | Code review | App validates name/phone/address/qty; RPC weaker on phone |
| Place order happy path | **Not executed** | Would mutate stock / create real order |
| Stock race | Static review | RPC `FOR UPDATE` — good design |
| Cancel restock | Static review | **Fail** — no restock (WAN-001) |
| Dashboard login / CRUD | **Not executed** | Needs staff credentials |
| Magic link / reset email | **Not executed** | Depends on Supabase email |
| Cloudinary upload | Static review | Staff auth + 8MB; SVG/MIME gaps |
| Errors API | Static review | Public — fail closed recommended |
| i18n / theme toggles | Partial UI | Buttons present |

---

## 3. UI/UX Audit

### Works

- Arabic RTL storefront
- Empty cart CTA
- Shop filters/sort present
- Egypt phone field patterns
- Mobile bottom nav

### Gaps

- Thank-you recovery (WAN-009)
- a11y on choice controls / chips / gallery alts / cart badge (WAN-020)
- No dedicated `not-found.tsx` (WAN-025)
- Dashboard boot flash without middleware (WAN-010)
- Loading mostly client skeletons
- No explicit “store offline” when Supabase fails — seed masks it (WAN-008)
- FilterChip full page reloads (WAN-023)

---

## 4. Backend & API Audit

| Endpoint | Auth | Notes |
| --- | --- | --- |
| `POST /api/orders` | Public | Core; needs rate limit (WAN-006) |
| `POST/DELETE /api/dashboard/users` | Staff / Owner | Create may be too broad (WAN-018) |
| `POST /api/cloudinary/upload` | Staff | Harden file types (WAN-017) |
| `POST /api/errors` | Public | Close down (WAN-003) |
| `GET /api/analytics/geo` | Public | Largely unused (WAN-028) |
| `GET /api/assets` | Public | Unused (WAN-028) |

DB: 8 tables; only hard FK `admins → auth.users`; soft links for products/categories/order items.

**Transaction strength:** place order good. **Cancel/delete:** no compensating stock transaction (WAN-001).

---

## 5. Security Audit (OWASP-oriented)

| Area | Status |
| --- | --- |
| Auth | Staff Supabase Auth OK pattern; no middleware; owner email hardcoded |
| AuthZ | UI ≠ RLS for several admin powers (WAN-014) |
| Injection | Orders JSON to RPC — mostly parameterized; validate in RPC (WAN-005) |
| XSS | Generally React-escaped; SVG upload residual (WAN-017) |
| CSRF | Bearer APIs safer; cookie session dashboard depends on XSS posture |
| Sensitive data | Draft products + public settings (WAN-004); service role server-only (good) |
| Uploads | Size capped; type weak (WAN-017) |
| Headers | HSTS via Vercel; missing CSP/frame/nosniff in app (WAN-012) |
| Deps | Audit **not completed** — yarn lockfile (WAN-029) |
| Session/PII | Order PII in sessionStorage (WAN-026) |

Live header sample (`https://wanas-five.vercel.app/`): `strict-transport-security` present; **no** `content-security-policy`, `x-frame-options`, `x-content-type-options`, or `referrer-policy` from app config.

---

## 6. Performance Audit

- Build succeeds; many routes static (`/`, `/shop`, `/cart`, `/checkout`, dashboard shells).
- Guest Realtime + full client tree = main CWV risk (Lighthouse **not measured**).
- Images: Cloudinary + `next/image` allowlist; Unsplash still allowed.
- Caching: homepage `x-vercel-cache: HIT` observed.
- Cairo loads multiple weights; global `MotionRoot` observer (WAN-027).

---

## 7. Automated Testing Results (actual)

```
yarn lint     → 0 errors, 2 warnings
yarn tsc      → pass
yarn build    → pass
yarn test     → FAIL (script missing)
Playwright    → not installed / not configured
npm audit     → blocked (no package-lock; yarn project)
```

---

## 8. Business & Product Readiness

| Question | Assessment |
| --- | --- |
| Value clear? | **Yes** — handmade Egypt shop, offline payments |
| Core journeys complete? | Browse→cart→checkout **mostly**; receipt recovery **incomplete** |
| Roles make sense? | Owner/admin yes; create-admin-by-admin may be too open |
| Real ops support? | **Weak** on cancel/restock, unpaid InstaPay holds, no customer lookup |
| Admin effective? | Dashboard covers catalog/orders/settings well |
| Ready for real customers? | **Soft launch only** until Critical/High issues addressed |

### Missing features (not bugs)

1. Order lookup / email-SMS receipt  
2. Payment hold + auto-release (WAN-016)  
3. Low-stock alerts outside dashboard  
4. Returns/refunds workflow  
5. Coupons / promos  
6. MFA / passkeys for owner (WAN-030)  
7. Analytics (currently stub)  
8. Formal returns/shipping SLA content  

---

## Recommended fix order

1. **WAN-001** restock on cancel  
2. **WAN-003 / 004 / 005 / 006** close open data + order abuse surfaces  
3. **WAN-008 / 002** kill seed/demo in deployed envs  
4. **WAN-009** order recovery  
5. **WAN-007 / 014 / 010** authZ + middleware  
6. **WAN-015** automated smoke tests  
7. **WAN-011 / 012 / 013** perf + headers + metadata  

---

## Build route map (from `yarn build`)

```
○ /                          ○ /cart                     ○ /checkout
○ /shop                      ○ /dashboard                ○ /dashboard/login
○ /dashboard/reset-password  ƒ /product/[slug]           ƒ /order/[id]
ƒ /api/orders                ƒ /api/dashboard/users      ƒ /api/cloudinary/upload
ƒ /api/errors                ƒ /api/analytics/geo        ƒ /api/assets
```

○ = static · ƒ = dynamic
