# Wanas — Bugs & Issues

**Date:** 14 Dec 2026  
**Legend:** Confirmed = reproduced or proven in code + evidence this audit. Potential = likely from code review, not fully reproduced.  

Severity: Critical / High / Medium / Low.

---

## BUG-001

**Title:** Empty `/api/orders` body returns HTTP 500 instead of 400  

**Severity:** High  

**Category:** Functional / Security  

**Location:** `app/api/orders/route.ts` · `lib/orders-api.ts` (`placeOrder`)  

**Problem:** `POST /api/orders` with `{}` throws while reading `input.customer.name` before validation.  

**Impact:** Clients and scanners get a 500 and a raw JS message (`Cannot read properties of undefined (reading 'name')`) instead of a clean validation error.  

**Root Cause:** Route casts JSON to `PlaceOrderInput` and calls `placeOrder` without guarding missing `customer` / `items`.  

**Evidence:** Executed  
`curl -X POST /api/orders -d '{}'` → **500** `{"error":"Cannot read properties of undefined (reading 'name')"}`.  
Valid invalid-phone payload → **400** `invalid_phone` (works).  

**Proposed Solution:** Validate shape before use; map missing fields to `invalid_name` / `empty_cart`; never return raw exception text for expected bad input.  

**Implementation Steps:**  
1. At start of `placeOrder`, if `!input?.customer` or `!Array.isArray(input.items)`, throw typed codes.  
2. Optionally wrap `request.json()` parse failures as 400.  
3. Keep 500 only for unexpected failures.  

**Testing Strategy:** Curl `{}`, `{items:[]}`, missing phone; expect 400 with stable codes. Never 500.

---

## BUG-002

**Title:** Product and cart screens flash “not found” / empty while data is still loading  

**Severity:** High  

**Category:** Functional / UI  

**Location:**  
- `app/product/[slug]/page.tsx` (early return when `!product`)  
- `app/cart/page.tsx` (rows require `products.find`)  
- `app/checkout/page.tsx` (empty-cart gate)  
- `lib/store.tsx` (products start as `[]`)  
- `lib/cart.tsx` (`ready` not exposed to pages)  

**Problem:** Store products start empty; cart lines hydrate async. Pages treat “not loaded yet” as “does not exist / empty”.  

**Impact:** Users briefly (or longer on slow networks) see **المنتج غير موجود** or **السلة فاضية** while the nav badge already shows a count. Confusing and looks broken.  

**Root Cause:** No loading gate on `store.ready` / cart hydration before empty states.  

**Evidence:** Browser — `/product/galaxy-candle` first paint = “المنتج غير موجود”, later = product OK. Cart badge “1” while page still said empty until products resolved.  

**Proposed Solution:** If `!ready`, show skeleton; only show not-found/empty after ready. Expose cart `ready` from `CartProvider`.  

**Implementation Steps:**  
1. Export `ready` from cart context.  
2. Product page: if `!store.ready` → skeleton; else if `!product` → not found.  
3. Cart/checkout: wait for cart + store ready before empty UI.  

**Testing Strategy:** Throttle network; hard refresh PDP/cart; assert skeleton then content, never false empty.

---

## BUG-003

**Title:** Dashboard does not enforce staff membership in the UI  

**Severity:** High  

**Category:** Security / Functional  

**Location:**  
- `components/dashboard/DashboardApp.tsx` (`onAuthStateChanged`, `touchCurrentAdmin` ignored)  
- `lib/admins.ts` (`touchCurrentAdmin` returns `"removed"`)  
- `app/dashboard/login/page.tsx` (reads `sessionStorage.dashboardRemoved` but nothing writes it)  

**Problem:** Any Firebase Auth user who can sign in is shown the dashboard shell. Staff check return value is discarded. Removed-admin messaging is dead code.  

**Impact:** Non-staff accounts see a broken/partial dashboard (Firestore denies writes). Owner/staff removal does not cleanly kick users out of the UI.  

**Root Cause:** Incomplete implementation of presence/removal flow.  

**Evidence:** Code review — `void touchCurrentAdmin(...)`; no writer for `dashboardRemoved`. Rules still protect data, but UI gate is weak.  

**Proposed Solution:** Await `touchCurrentAdmin`; on `"removed"`, sign out, set `sessionStorage.dashboardRemoved`, redirect to login. Optionally require custom claims.  

**Implementation Steps:**  
1. Handle `"removed"` in `DashboardApp` auth effect.  
2. Subscribe to `admins/{uid}` and kick if doc disappears.  
3. Keep Firestore rules as the source of truth.  

**Testing Strategy:** Create Auth user without admin doc; confirm login redirects with message. Remove admin while session open; confirm kick.

---

## BUG-004

**Title:** Checkout stock decrement is not transactional  

**Severity:** High  

**Category:** Functional / Architecture  

**Location:** `lib/orders-api.ts` (`placeOrder` — `setDoc` order then separate stock `setDoc`s)  

**Problem:** Order is written first. Stock updates run afterward in `Promise.all`. Failures are only `console.error`; order still returns success. Updates are not conditional on current stock (TOCTOU).  

**Impact:** Overselling under concurrency; orders without stock movement; hard-to-reconcile inventory.  

**Root Cause:** Client SDK path + no Firestore transaction / Admin SDK.  

**Evidence:** Code path at lines ~174–198; catch logs “order saved but stock decrement failed”.  

**Proposed Solution:** Use a transaction (or Cloud Function with Admin SDK): re-read stock, abort if insufficient, write order + stock together.  

**Implementation Steps:**  
1. Introduce Admin SDK or `runTransaction` with privileged rules path.  
2. Fail the whole request if stock cannot be reserved.  
3. Add idempotency key later if retries matter.  

**Testing Strategy:** Integration test with two parallel orders for stock=1; one must fail. Simulate stock write failure → client must not get success.

---

## BUG-005

**Title:** Firebase Storage allows any authenticated user to upload under `wanas/**`  

**Severity:** Medium  

**Category:** Security  

**Location:** `storage.rules`  

**Problem:** `allow write: if request.auth != null` (+ size/type checks). Not limited to staff/admins.  

**Impact:** Any Auth account (including a non-staff user who somehow signed up) can upload images and incur cost / abuse storage.  

**Root Cause:** Rules mirror “logged in” instead of `admins/{uid}` / owner.  

**Evidence:** Rules file contents.  

**Proposed Solution:** Require staff the same way Firestore `canEditDashboard` does (custom claim or `firestore.get` admins doc).  

**Implementation Steps:** Update `storage.rules`; deploy; verify upload API + dashboard still work; reject anonymous/random Auth.  

**Testing Strategy:** Token without admin → Storage write denied; staff token → allowed.

---

## BUG-006

**Title:** Owner email and Firebase web config hardcoded in source  

**Severity:** Medium  

**Category:** Security / Maintainability  

**Location:** `lib/owner.ts`, `firestore.rules`, `lib/firebase-config.ts`  

**Problem:** Owner identity is a string literal in multiple places. Firebase API key / project IDs have committed fallbacks.  

**Impact:** Fork/deploy mistakes; harder to rotate ownership; public web API keys are expected to be public but committing fallbacks couples repo to one project.  

**Root Cause:** Convenience bootstrap for a single-owner shop.  

**Evidence:** File contents.  

**Proposed Solution:** `OWNER_EMAIL` / project config from env only; document required vars; fail fast if missing in production.  

**Implementation Steps:** Remove fallbacks in production builds; single source for owner email used by rules deploy docs.  

**Testing Strategy:** Build without env in CI should fail loudly; with env should boot.

---

## BUG-007

**Title:** ESLint reports 8 errors (quality gate fails)  

**Severity:** Medium  

**Category:** Code Quality  

**Location:**  
- `app/order/[id]/page.tsx`  
- `components/dashboard/DashboardApp.tsx`  
- `components/shop/LazyImage.tsx`  
- `components/shop/StoreHeader.tsx`  
- `lib/cart.tsx`  
- `lib/ui.tsx`  
- `lib/orders-api.ts` (`prefer-const`)  
- Unused: `pickCopy`, `Area` in `DashboardApp.tsx`  

**Problem:** `react-hooks/set-state-in-effect` and unused vars.  

**Impact:** Cannot use lint as a reliable CI gate; noise hides real issues.  

**Evidence:** `npx eslint .` → 8 errors, 2 warnings (executed). Build still passes.  

**Proposed Solution:** Refactor hydration patterns (lazy init / `useSyncExternalStore` for cart theme); remove unused imports; `let` → `const`.  

**Testing Strategy:** `npm run lint` exits 0.

---

## BUG-008

**Title:** Public Firestore `orders/{id}` get allows anyone with an ID to read an order  

**Severity:** Medium  

**Category:** Security  

**Location:** `firestore.rules` (`match /orders/{id}` → `allow get: if true`)  

**Problem:** Order documents (name, phone, address) are readable without auth if the ID is known/guessed.  

**Impact:** Privacy leak for customers.  

**Root Cause:** Thank-you page loads order without auth; rules opened for that UX.  

**Proposed Solution:** Short-lived opaque token, or session-only cache without public get; or require a secret query param stored only in `sessionStorage`.  

**Implementation Steps:** Redesign order confirmation access; tighten rules; update `loadOrder`.  

**Testing Strategy:** Unauthenticated get without token denied; with token allowed once.

---

## BUG-009

**Title:** `POST /api/errors` is publicly writable  

**Severity:** Low–Medium  

**Category:** Security  

**Location:** `app/api/errors/route.ts`, `lib/error-log.ts`, `firestore.rules` `errorLogs`  

**Problem:** Anyone can POST error payloads (rate-limited/schema-checked, but still open).  

**Impact:** Log spam, cost, noise in Errors tab.  

**Evidence:** Curl POST → **200** `{"ok":true}`.  

**Proposed Solution:** Bot protection (origin check, CAPTCHA, or signed client), stricter rate limits, drop unknown origins.  

**Testing Strategy:** Burst POSTs hit rate limit; cross-origin abuse blocked.

---

## BUG-010

**Title:** Admin user DELETE removes Firestore doc only, not Firebase Auth user  

**Severity:** Medium  

**Category:** Functional / Security  

**Location:** `app/api/dashboard/users/route.ts`  

**Problem:** Removed staff can still authenticate; dashboard UI may still load (see BUG-003).  

**Impact:** “Deleted” users are not fully revoked.  

**Proposed Solution:** Disable or delete Auth user via Admin SDK when removing admin (owner-only).  

**Testing Strategy:** After delete, sign-in fails or is immediately kicked.

---

## BUG-011

**Title:** Home featured section can show “coming soon” during initial load  

**Severity:** Low  

**Category:** UI  

**Location:** `app/page.tsx` (`!featured.length && !products.length`)  

**Problem:** Same hydration race as BUG-002.  

**Evidence:** First home snapshot showed “هنضيف المنتجات قريبًا” while Firestore has 38 active / 12 featured.  

**Proposed Solution:** Gate on `ready`; show skeleton.  

**Testing Strategy:** Hard refresh home on slow 3G; no false empty copy.

---

## FIXED-001 (verified this audit)

**Title:** Dashboard product save failed silently when `compareAtPrice` was `undefined`  

**Severity was:** High (Functional)  

**Location:** `lib/commerce-store.ts` `saveProduct` / `parseProduct`; `components/dashboard/DashboardApp.tsx` error UI  

**Status:** Fixed in commit `0ab03aa`. Verified live: add product + edit/save with empty compare-at price succeeded; toast “تم حفظ المنتج”; Firestore updated.  

**Historical evidence:** `errorLogs` contained `Unsupported field value: undefined (found in field compareAtPrice…)`.

---

## Potential issues (not fully reproduced)

| ID | Note |
| --- | --- |
| POT-001 | Seed fallback in `placeOrder` if Firestore product reads empty could price from seed in misconfigured envs |
| POT-002 | Dev `placeOrder` returns order even when Firebase write fails (`NODE_ENV !== production`) — OK for local, dangerous if mis-set |
| POT-003 | `metadataBase: https://wanas.local` may hurt SEO/OpenGraph until real domain set |
| POT-004 | Bottom nav can intercept clicks on dashboard “حفظ المنتج” (observed in automation) — mobile UX risk |
| POT-005 | Unused `next-cloudinary` and `/api/assets` increase bundle/maintenance noise |

---

## Architectural concerns (not single bugs)

1. `DashboardApp.tsx` monolith (~1745 LOC) — hard to test and review.  
2. No Admin SDK — server routes share client security model.  
3. No automated tests.  
4. Rules-only collections (`applications`, `config/site`, `stats`) and `public/fleet` leftover assets.  

---

## Quick priority map

| Priority | IDs |
| --- | --- |
| P0 | BUG-001, BUG-003, BUG-004 |
| P1 | BUG-002, BUG-005, BUG-007, BUG-008, BUG-010 |
| P2 | BUG-006, BUG-009, BUG-011 |
| P3 | POT-* cleanup, dashboard split, tests |
