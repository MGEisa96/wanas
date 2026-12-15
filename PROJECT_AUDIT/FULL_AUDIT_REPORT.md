# Wanas — Full Audit Report

**Project:** ونس (Wanas) — Arabic-first handmade ecommerce  
**Audit date:** 14 Dec 2026  
**Auditor role:** Architecture + engineering + QA (read-first; no feature changes in this phase)  
**Repo path:** `/Users/mohamedeisa/Desktop/wanas`  
**Firebase project:** `wanas-47c35`  
**Companion docs:** `EXECUTIVE_SUMMARY.md`, `BUGS_AND_ISSUES.md`

---

## 1. Executive Summary

See `EXECUTIVE_SUMMARY.md` for the short version.

**Verdict:** Viable MVP storefront + staff dashboard on Next.js and Firebase. Production build and TypeScript pass. Lint fails. Several **confirmed** bugs around API validation, hydration empty states, dashboard staff gating, and non-atomic stock updates. A critical product-save bug (`compareAtPrice: undefined`) was fixed and verified earlier the same day (commit `0ab03aa`).

---

## 2. Project Architecture Overview

### 2.1 What the product is

A small ecommerce site for handmade goods (candles, gifts, ceramics) with:

- Public shop (home, catalog, product detail, cart, checkout, order thank-you).
- Staff dashboard (orders, products, categories, store settings, users, audit logs, error logs).
- Egypt-focused phone validation, EGP pricing, WhatsApp / COD / Instapay options.

### 2.2 Folder map

| Path | Role |
| --- | --- |
| `app/` | App Router pages + API routes + global CSS / errors |
| `components/shop/` | Storefront shell, cards, phone field, nav |
| `components/dashboard/` | Admin UI (large `DashboardApp.tsx` + tabs) |
| `lib/` | Firebase, commerce domain, cart/UI providers, auth helpers |
| `public/` | Static assets (plus leftover `fleet/` images) |
| Firebase config | `firestore.rules`, `storage.rules`, `firebase.json` |

### 2.3 Runtime architecture

```text
┌─────────────────────────────────────────────────────────────┐
│ Browser (almost all pages are "use client")                 │
│  UiProvider → StoreProvider → CartProvider → pages          │
│       │            │              │                         │
│       │     Firestore live        localStorage cart         │
│       │     products/categories/settings                    │
└───────┼─────────────────────────────────────────────────────┘
        │
        ├── POST /api/orders ─────────► placeOrder (Firestore)
        ├── POST /api/cloudinary/upload ► Cloudinary (staff token)
        ├── POST|DELETE /api/dashboard/users ► Auth + admins
        ├── POST /api/errors ─────────► errorLogs
        └── Dashboard client writes ──► Firestore (rules: staff/owner)
```

### 2.4 Navigation flows

**Storefront:** `/` → `/shop` → `/product/[slug]` → add to cart → `/cart` → `/checkout` → `/order/[id]`  

**Dashboard:** `/dashboard/login` → `/dashboard` (tabs: overview, orders, products, categories, settings, users, logs, errors)

No `middleware.ts`. Auth is client Firebase Auth + Bearer tokens on selected APIs.

### 2.5 Data stores

| Store | Data |
| --- | --- |
| Firestore | products, categories, orders, config/store, admins, errorLogs, auditLogs |
| localStorage | `wanas-cart`, `wanas-theme` |
| sessionStorage | last order cache; unused `dashboardRemoved` flag |
| Cloudinary | staff image uploads (folder `wanas`) |
| Firebase Storage | upload fallback under `wanas/uploads/` |

---

## 3. Module-by-Module Audit

### 3.1 Storefront pages (`app/page.tsx`, `shop`, `product`, `cart`, `checkout`, `order`)

**What it does:** Customer shopping journey.  

**Status:** Functional for happy path; hydration UX issues.  

**Tests performed:**  
- HTTP 200 on key routes.  
- Browser: home, shop (38 products visible), PDP galaxy-candle, add-to-cart, EN language toggle, cart contents after hydrate.  
- Checkout empty state observed when cart/products not ready.  

**Problems:** BUG-002, BUG-011; full paid order not placed (live stock).  

**Improvements:** Loading skeletons gated on `ready`; consider RSC for SEO of product pages.

---

### 3.2 Store providers (`lib/store.tsx`, `lib/cart.tsx`, `lib/ui.tsx`)

**What it does:** Live catalog subscription; cart persistence; lang/theme/RTL.  

**Status:** Works; cart `ready` is internal and unused by pages.  

**Tests performed:** Code review + browser hydrate behavior; lint errors on setState-in-effect.  

**Problems:** BUG-002, BUG-007.  

**Improvements:** `useSyncExternalStore` for cart; expose readiness; avoid empty initial product flash.

---

### 3.3 Commerce / orders (`lib/commerce.ts`, `lib/commerce-store.ts`, `lib/orders-api.ts`, `app/api/orders`)

**What it does:** Types, Firestore CRUD, place order, shipping helpers.  

**Status:** Core path works; validation and stock safety incomplete.  

**Tests performed:**  
- Invalid phone → 400.  
- Empty body → 500 (BUG-001).  
- Code review of stock decrement.  
- Prior session: product save with `deleteField` for compareAtPrice — pass.  

**Problems:** BUG-001, BUG-004, FIXED-001.  

**Improvements:** Admin SDK + transactions; stricter input schema (Zod).

---

### 3.4 Dashboard (`components/dashboard/*`, `app/dashboard/*`)

**What it does:** Staff operations for catalog and orders.  

**Status:** Usable for owner/staff; oversized file; weak UI auth gate.  

**Tests performed (same day, authenticated):**  
- Login as owner.  
- Add product → Firestore draft created.  
- Edit name/price → save toast + Firestore update.  
- Status toggle on existing product works after FIXED-001.  

**Problems:** BUG-003, BUG-007, BUG-010; POT-004 (bottom nav click intercept).  

**Improvements:** Split tabs into modules; enforce staff; Playwright smoke.

---

### 3.5 Auth (`lib/auth-server.ts`, `lib/admins.ts`, `lib/owner.ts`, users API)

**What it does:** ID token verify for APIs; admin roster; owner email check.  

**Status:** API staff checks exist; UI incomplete.  

**Tests performed:** Cloudinary upload without auth → 401. Code review of users DELETE.  

**Problems:** BUG-003, BUG-006, BUG-010.  

---

### 3.6 Media (`app/api/cloudinary/upload`, `ImageField`, `MultiImageField`, `media-upload.ts`)

**What it does:** Authenticated Cloudinary upload; Storage fallback.  

**Status:** Upload API correctly rejects anonymous. Storage rules too loose.  

**Tests performed:** Unauthenticated POST → 401. Rules review.  

**Problems:** BUG-005; unused `next-cloudinary` dependency.

---

### 3.7 Observability (`ErrorTracker`, `error-log`, `audit`, Errors/Logs tabs, instrumentation)

**What it does:** Client/server error ingest; owner audit trail.  

**Status:** Useful for a small team; public write surface.  

**Tests performed:** POST `/api/errors` → 200. Historical `errorLogs` used to diagnose FIXED-001.  

**Problems:** BUG-009.

---

### 3.8 Security rules (`firestore.rules`, `storage.rules`)

**What it does:** Public catalog read; staff writes; constrained stock decrement; order create validation.  

**Status:** Thoughtful for an MVP; a few intentional openings are risky.  

**Tests performed:** Unauthenticated product list OK; unauthenticated product create denied; deployed rules match repo (via Firebase MCP).  

**Problems:** BUG-005, BUG-008.

---

### 3.9 Build / tooling

**Scripts:** `dev`, `build`, `start`, `lint` only.  

**Tests performed:** `tsc` pass; `next build` pass; `eslint` fail.  

**Problems:** BUG-007; no test script; no CI config found in repo root.

---

## 4. Issues & Bugs

Full write-ups: **`BUGS_AND_ISSUES.md`**.

Summary table:

| ID | Severity | Category | Confirmed? |
| --- | --- | --- | --- |
| BUG-001 | High | Functional | Yes (curl) |
| BUG-002 | High | UI/Functional | Yes (browser) |
| BUG-003 | High | Security | Yes (code) |
| BUG-004 | High | Architecture | Yes (code) |
| BUG-005 | Medium | Security | Yes (rules) |
| BUG-006 | Medium | Security | Yes (code) |
| BUG-007 | Medium | Quality | Yes (eslint) |
| BUG-008 | Medium | Security | Yes (rules) |
| BUG-009 | Low–Med | Security | Yes (curl) |
| BUG-010 | Medium | Functional | Yes (code) |
| BUG-011 | Low | UI | Yes (browser) |
| FIXED-001 | — | Functional | Fixed + verified |

---

## 5. Test Results

### 5.1 Automated / CLI (executed)

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | **Pass** |
| ESLint | `npx eslint .` | **Fail** — 8 errors, 2 warnings |
| Production build | `npm run build` | **Pass** — 14 routes generated |
| Unit tests | — | **Blocked** — no test framework |
| Integration tests | — | **Blocked** — none |
| E2E suite | — | **Blocked** — none |

### 5.2 HTTP smoke (executed against `localhost:3000`)

| Request | Result |
| --- | --- |
| GET `/` `/shop` `/cart` `/checkout` `/product/galaxy-candle` `/dashboard/login` | 200 |
| POST `/api/orders` `{}` | **500** (BUG-001) |
| POST `/api/orders` invalid phone | **400** `invalid_phone` |
| GET `/api/analytics/geo` | 200 |
| GET `/api/assets` | 200 |
| POST `/api/cloudinary/upload` (no auth) | **401** |
| POST `/api/errors` | 200 |

### 5.3 Browser journeys (executed)

| Journey | Result |
| --- | --- |
| Home loads hero + categories | Pass (featured empty flash = BUG-011) |
| Shop lists ~38 products | Pass |
| Open PDP `galaxy-candle` | Pass after hydrate; initial not-found = BUG-002 |
| Add to cart → badge 1 | Pass |
| Cart shows line after hydrate | Pass (transient empty = BUG-002) |
| Switch AR → EN | Pass |
| Dashboard login + add/edit product | Pass (prior session; FIXED-001) |

### 5.4 Intentionally not executed

| Area | Reason |
| --- | --- |
| Live successful checkout (stock decrement) | Would mutate production Firestore inventory/orders |
| Cloudinary real upload | Needs multipart + staff session; API auth checked only |
| Mobile real devices / Lighthouse | Tools not run this session |
| Load / soak / memory profiling | Not instrumented |
| Non-owner staff account negative auth | Would require creating throwaway Auth users |

### 5.5 Untested areas

- Instapay / WhatsApp checkout branches end-to-end  
- Category CRUD UI  
- Image reorder / multi-upload UI  
- Audit log retention UI  
- Dark theme visual completeness  
- SEO metadata / social previews  
- Accessibility (keyboard/screen reader) beyond spot checks  

**Do not invent coverage %.** There is no formal suite; this audit is exploratory + smoke.

---

## 6. Technical Debt

| Debt | Impact | Priority |
| --- | --- | --- |
| `DashboardApp.tsx` monolith (~1745 LOC) | Slow reviews, hard testing | P1 |
| No automated tests | Regressions like FIXED-001 recur | P0/P1 |
| Client Firebase on server for orders | Weak transactional control | P0 |
| Unused `next-cloudinary`, `/api/assets`, `public/fleet` | Noise, confusion | P3 |
| Rules for unused collections | Misleading security surface | P3 |
| Dual i18n helpers (`pickCopy` vs `ui.pick`) | Drift | P3 |
| Empty `firestore.indexes.json` | Fine now; fragile later | P3 |
| Hardcoded owner email | Ops friction | P2 |

---

## 7. Recommended Improvements

### Architecture
- Introduce Firebase Admin SDK for order placement and admin user lifecycle.  
- Split dashboard into route segments or tab modules.  
- Add Next.js middleware or server session for dashboard.

### Performance
- Prefer server-fetched product pages for PDP SEO and less empty flash.  
- Review Unsplash remote images vs self-hosted Cloudinary.  
- Remove unused dependency `next-cloudinary`.

### Security
- Staff-only storage rules.  
- Close or token-gate order `get`.  
- Harden `/api/errors`.  
- Env-only Firebase config in production.

### UX
- Skeletons for store/cart ready states.  
- Dashboard mobile: ensure primary actions clear the bottom nav (POT-004).  
- Surface Firestore permission errors (partially done for products).

### Quality
- Make `npm run lint` pass in CI.  
- Add Playwright: shop → cart; dashboard login → add product.  
- Optional Zod schemas on API bodies.

Avoid large refactors unrelated to P0/P1.

---

## 8. Prioritized Action Plan

### P0 — Fix immediately

| Task | Complexity | Depends on | Benefit |
| --- | --- | --- | --- |
| Harden `/api/orders` input validation (BUG-001) | Small | — | Stop 500s / info leaks |
| Enforce staff on dashboard + wire removed flow (BUG-003) | Medium | Auth understanding | Real access control in UI |
| Transactional stock + order write (BUG-004) | Large | Admin SDK or rules redesign | Prevent oversell |

### P1 — High priority

| Task | Complexity | Depends on | Benefit |
| --- | --- | --- | --- |
| Hydration-safe empty/not-found states (BUG-002, BUG-011) | Medium | store/cart `ready` | Trustworthy UX |
| Tighten storage rules (BUG-005) | Small | Deploy pipeline | Stop upload abuse |
| Fix ESLint errors (BUG-007) | Medium | — | CI quality gate |
| Tokenize order reads (BUG-008) | Medium | Checkout UX redesign | Customer privacy |
| Delete/disable Auth on admin remove (BUG-010) | Medium | Admin SDK | Real revocation |
| Minimal Playwright smoke | Medium | Stable selectors | Catch regressions |

### P2 — Medium

| Task | Complexity | Benefit |
| --- | --- | --- |
| Env-only config / owner email (BUG-006) | Small | Safer deploys |
| Rate-limit / origin-check errors API (BUG-009) | Small | Less spam |
| Split DashboardApp | Large | Maintainability |

### P3 — Low

| Task | Complexity | Benefit |
| --- | --- | --- |
| Remove unused deps/assets/rules leftovers | Small | Clarity |
| Lighthouse + a11y pass | Medium | Polish |
| Compound indexes when queries grow | Small | Scale readiness |

---

## 9. Final Project Health Assessment

**Score (evidence-based, qualitative):** **6.5 / 10** for an early production handmade shop.

**Why not lower:** Builds cleanly; domain model is understandable; Firestore rules show real thought; shop and dashboard happy paths work when authenticated and hydrated; recent product-save bug was fixed properly.

**Why not higher:** No tests; lint failing; checkout stock safety and dashboard UI auth are material risks; hydration empty states look like product bugs to users; several public read/write surfaces need tightening.

**Biggest risks to address first**

1. BUG-004 — inventory integrity under concurrent orders.  
2. BUG-003 — dashboard access model.  
3. BUG-001 / BUG-002 — API + UX correctness that customers hit immediately.

**Next step after this report:** Start P0 from `BUGS_AND_ISSUES.md` (do not mix drive-by refactors). Ask explicitly before implementing fixes if you want a controlled fix PR sequence.

---

## Appendix A — Environment used for this audit

- Local `next dev` on `localhost:3000` with `.env.local`  
- Firebase project `wanas-47c35` (live data reads for products/admins/errorLogs)  
- Browser automation against storefront + (earlier) dashboard  
- No production Vercel deploy verification in this pass  

## Appendix B — Key commits observed

- `47d153e` Initial commit  
- `bffb294` Dashboard orders UX  
- `0ab03aa` Product save undefined-field fix + dashboard error feedback  

## Appendix C — Honesty statement

Every “Pass/Fail” above is tied to a command or browser action run during this audit. Areas not executed are listed as blocked or untested. No coverage percentages were invented.
