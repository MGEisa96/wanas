# Wanas — Executive Summary

**Date:** 14 Dec 2026  
**Scope:** Full codebase audit + executed checks (no new feature work)  
**Stack:** Next.js 16.3.3 · React 19 · Firebase (Auth/Firestore/Storage/Analytics) · Cloudinary · Tailwind 4  
**Size:** ~9,280 lines of TypeScript/TSX (app + components + lib)

---

## Overall health

**Moderate — shippable as a small handmade ecommerce MVP, with several real bugs and security gaps that should be fixed before heavier traffic.**

The storefront (browse → product → cart → checkout API) and dashboard (staff CRUD for products/orders/settings) are coherent and build cleanly. Arabic-first RTL UX is intentional and mostly consistent. There is **no automated test suite**.

---

## Code quality

| Area | Assessment |
| --- | --- |
| TypeScript (`tsc --noEmit`) | **Pass** |
| Production build (`next build`) | **Pass** (14 routes) |
| ESLint | **Fail** — 8 errors, 2 warnings (mostly `setState` in effects + unused imports) |
| Unit / integration / e2e tests | **None** (no test runner or test folders) |
| Maintainability | Dashboard is a **~1,745-line monolith**; storefront is clearer |

---

## Architecture quality

**Strengths**

- Clear split: storefront pages + thin API routes + `lib/` domain helpers.
- Live catalog via Firestore subscriptions; cart in `localStorage`.
- Firebase security rules exist for products, orders, admins, logs.

**Weaknesses**

- Almost everything is client-rendered (`"use client"`); little RSC/data fetching on the server.
- Dashboard auth UI only checks “signed in”, not “is staff”.
- Checkout uses the **client Firebase SDK on the server** without transactions.
- Fork leftovers: unused `public/fleet`, rules for unused collections, unused `next-cloudinary`.

---

## Testing coverage (this audit)

| Kind | Result |
| --- | --- |
| Typecheck / build | Executed — pass |
| Lint | Executed — fail (10 issues) |
| HTTP page smoke | Executed — `/`, `/shop`, `/cart`, `/checkout`, `/product/galaxy-candle`, `/dashboard/login` → 200 |
| API smoke | Executed — orders validation, geo, assets, cloudinary 401, errors ingest |
| Browser storefront | Executed — home, shop (38 products), PDP, add-to-cart, EN toggle, cart hydrate |
| Browser dashboard | Executed earlier same day — login, add product, edit/save (after `compareAtPrice` fix) |
| Full checkout place-order | **Not run** (would mutate live stock/orders) |
| Mobile device lab / Lighthouse | **Not run** |
| Automated unit/e2e | **N/A — none exist** |

---

## Main risks

1. **Non-atomic checkout** — order can save while stock decrement fails (`lib/orders-api.ts`).
2. **Dashboard staff gate incomplete** — any Firebase Auth user can open UI; `touchCurrentAdmin("removed")` ignored.
3. **Storage rules too open** — any authenticated user can write images under `wanas/**`.
4. **Hydration races** — product/cart/checkout flash empty or “not found” before Firestore/cart ready.
5. **Public order `get` + public error ingest** — ID guessing / spam surface.
6. **No tests** — regressions (like the recent product-save `undefined` bug) are easy to miss.

---

## Most important findings

| ID | Severity | One-line |
| --- | --- | --- |
| BUG-001 | High | `/api/orders` empty body → **500** instead of 400 |
| BUG-002 | High | Product/cart pages show empty/not-found until data hydrates |
| BUG-003 | High | Staff removal path not wired; non-staff Auth users reach dashboard shell |
| BUG-004 | High | Order write + stock update not transactional |
| BUG-005 | Medium | Storage writes allowed for any Auth user |
| BUG-006 | Medium | Hardcoded owner email + Firebase web config fallbacks in repo |
| BUG-007 | Medium | ESLint errors block a clean quality gate |
| FIXED-001 | — | Product save failed on `compareAtPrice: undefined` — **fixed and verified** (commit `0ab03aa`) |

---

## Recommendation

Treat the next sprint as **stabilize**, not expand:

1. P0: checkout validation + stock transaction (or Admin SDK).  
2. P0: enforce staff before rendering dashboard; wire logout-on-removed.  
3. P1: fix hydration empty states; tighten storage rules.  
4. P1: add a minimal Playwright smoke suite (shop → cart → checkout validation; dashboard login → add product).

Detailed findings: `FULL_AUDIT_REPORT.md` · Issue list: `BUGS_AND_ISSUES.md`.
