# Issues register (WAN-*)

Severity scale: **Critical / High / Medium**  
Status at audit time: **Open** (no fixes applied in Phase 3)

---

## Critical

### WAN-001 — Cancel / delete does not restore stock
- **Category:** Business logic / Backend  
- **Severity:** Critical  
- **Evidence:** `place_order` decrements stock; `updateOrderStatus(..., "cancelled")` / `deleteOrder` only change status  
- **Impact:** Permanent inventory loss when staff cancel  
- **Expected:** Restock on cancel (once)  
- **Actual:** No restock path in migration or `lib/commerce-store`  
- **Repro:** Place order → dashboard cancel → product stock stays decremented  
- **Fix direction:** RPC/trigger `cancel_order` with `FOR UPDATE` + `stock += qty`

### WAN-002 — Demo order fallback outside true persistence
- **Category:** Functional / Reliability  
- **Severity:** Critical  
- **Location:** `lib/orders-api.ts` (~177–217)  
- **Impact:** Checkout can “succeed” with `ord_demo_*`, clear cart, no DB order if `NODE_ENV !== "production"`  
- **Fix direction:** Remove or gate with explicit `ALLOW_DEMO_ORDERS`

---

## High

### WAN-003 — Public insert into `error_logs` + open `POST /api/errors`
- **Category:** Security  
- **Severity:** High  
- **Evidence:** RLS `with check (true)`; API has no auth; in-process rate limit only  
- **Impact:** Log spam, cost, noise, possible PII in stacks  
- **Fix direction:** Staff/HMAC-only ingest; drop public RLS insert

### WAN-004 — Draft products readable by anon
- **Category:** Security / Data exposure  
- **Severity:** High  
- **Evidence:** `products_select … using (true)`  
- **Impact:** Unreleased prices/copy/images leak via anon key  
- **Fix direction:** Public select `status = 'active'`; drafts staff-only

### WAN-005 — Anon can call `place_order` with weaker RPC validation
- **Category:** Security / API  
- **Severity:** High  
- **Evidence:** RPC execute granted to `anon`; phone check ≈ non-empty; app uses Egypt mobile rules  
- **Impact:** Bypass Next validation; junk orders; stock burn  
- **Fix direction:** Parity checks in RPC; rate limit; optional service-role-only execute

### WAN-006 — `/api/orders` has no rate limit / bot protection
- **Category:** Security / Abuse  
- **Severity:** High  
- **Impact:** Order flood, inventory wipe  
- **Fix direction:** Edge rate limit, CAPTCHA/Turnstile, per-phone caps

### WAN-007 — Owner email hardcoded in client + SQL
- **Category:** Security / AuthZ design  
- **Severity:** High  
- **Location:** `lib/owner.ts`, migration `is_owner()`  
- **Impact:** Clear takeover target; ownership not rotatable without deploy  
- **Fix direction:** DB `role = owner`; never ship owner email to browser

### WAN-008 — Production seed fallback for empty/error catalog
- **Category:** Functional / Reliability  
- **Severity:** High  
- **Location:** `lib/commerce-store.ts`  
- **Impact:** Shop shows products that may not exist in DB → checkout failures / wrong inventory  
- **Fix direction:** Empty/error UI only; seed via scripts

### WAN-009 — Thank-you page cannot recover order
- **Category:** Functional / Product  
- **Severity:** High  
- **Location:** `app/order/[id]/page.tsx` (sessionStorage only)  
- **Expected:** Customer can reopen receipt  
- **Actual:** Refresh/other device → not found  
- **Fix direction:** Signed token or phone+order lookup API

### WAN-010 — No dashboard middleware
- **Category:** Architecture / Auth  
- **Severity:** High  
- **Impact:** UI/code exposed before client gate; flash of dashboard shell  
- **Fix direction:** Middleware/session check → `/dashboard/login`

### WAN-011 — Nearly all-client architecture + storefront Realtime
- **Category:** Performance / Architecture  
- **Severity:** High  
- **Impact:** Worse TTFB/SEO/LCP; unnecessary sockets for guests  
- **Fix direction:** RSC catalog; drop guest Realtime

### WAN-012 — Missing security headers in app config
- **Category:** Security  
- **Severity:** High  
- **Evidence:** `next.config.ts` images only; live response has Vercel HSTS but no CSP / X-Frame-Options / nosniff / Referrer-Policy from app  
- **Fix direction:** `headers()` in Next or Vercel

### WAN-013 — Broken `metadataBase` (`wanas.local`)
- **Category:** SEO / Product  
- **Severity:** High  
- **Location:** `app/layout.tsx`  
- **Fix direction:** Production URL from env

### WAN-014 — Staff RLS broader than UI
- **Category:** Security / AuthZ  
- **Severity:** High  
- **Evidence:** Staff can update any order columns; manage audit logs; delete errors — UI restricts more  
- **Impact:** Compromised admin exceeds product intent via direct API  
- **Fix direction:** Align RLS with UI (status-only updates; owner-only deletes)

### WAN-015 — No automated tests
- **Category:** Quality  
- **Severity:** High  
- **Evidence:** `yarn test` missing; 0 test files  
- **Impact:** Regressions on checkout/stock/RLS undetected  
- **Fix direction:** Playwright smoke + RPC unit tests

### WAN-016 — InstaPay / unpaid stock hold forever
- **Category:** Product / Ops  
- **Severity:** High  
- **Impact:** Unpaid InstaPay orders lock stock indefinitely  
- **Fix direction:** `awaiting_payment` + expiry release job

---

## Medium

### WAN-017 — SVG upload allowed; MIME trust
- **Category:** Security (upload)  
- **Severity:** Medium  
- **Location:** `app/api/cloudinary/upload`  
- **Fix direction:** Raster allowlist + magic-byte sniff

### WAN-018 — Admin can create other admins
- **Category:** Security / AuthZ  
- **Severity:** Medium  
- **Location:** `POST /api/dashboard/users` uses `requireDashboardStaff`  
- **Fix direction:** Owner-only create if policy requires

### WAN-019 — Cart hydrate ignores stock / missing products
- **Category:** Functional / UX  
- **Severity:** Medium  
- **Fix direction:** Clamp qty; show unavailable lines

### WAN-020 — Accessibility gaps
- **Category:** UI/UX / a11y  
- **Severity:** Medium  
- **Details:** Checkout Choice, filter chips, gallery alts, cart badge live region  
- **Fix direction:** radiogroup / `aria-pressed` / `aria-current` / `aria-live`

### WAN-021 — Stale Firebase documentation
- **Category:** Docs / Ops  
- **Severity:** Medium  
- **Location:** `BUSINESS.md`, `PROJECT_AUDIT/`  
- **Impact:** Wrong runbooks  
- **Fix direction:** Rewrite or archive

### WAN-022 — Lint warnings on analytics stub
- **Category:** Code quality  
- **Severity:** Medium  
- **Location:** `lib/analytics.ts`  
- **Fix direction:** Remove or implement

### WAN-023 — FilterChip uses raw `<a>` (full reload)
- **Category:** UX / Perf  
- **Severity:** Medium  
- **Location:** `app/shop/page.tsx`  
- **Fix direction:** `next/link`

### WAN-024 — Dual image path + public Cloudinary API key pattern
- **Category:** Architecture / Security hygiene  
- **Severity:** Medium  
- **Fix direction:** Prefer signed server upload; drop `NEXT_PUBLIC_CLOUDINARY_API_KEY` if unused client-side

### WAN-025 — Missing `not-found.tsx` / route `loading.tsx`
- **Category:** UX  
- **Severity:** Medium  
- **Fix direction:** Add consistent 404 + segment loading

### WAN-026 — Order PII in `sessionStorage`
- **Category:** Security / Privacy  
- **Severity:** Medium  
- **Impact:** XSS can read customer details  
- **Fix direction:** Short-lived opaque token

### WAN-027 — Cairo loads 5 weights; global `MotionRoot` observer
- **Category:** Performance  
- **Severity:** Medium  
- **Fix direction:** Fewer weights; scoped motion

### WAN-028 — Unused / stub APIs
- **Category:** Architecture  
- **Severity:** Medium  
- **Evidence:** `/api/assets`, geo analytics largely unused  
- **Fix direction:** Remove or wire intentionally

### WAN-029 — Dependency audit not executed
- **Category:** Security  
- **Severity:** Medium  
- **Evidence:** yarn project; `npm audit` needs lockfile; no package install allowed in Phase 3  
- **Fix direction:** Approve `yarn npm audit` / CI lockfile audit

### WAN-030 — Passkeys enabled in Supabase but not in app
- **Category:** Product / Auth  
- **Severity:** Medium  
- **Impact:** Dashboard config unused; false sense of MFA  
- **Fix direction:** Wire or disable in Supabase

---

## Counts

| Severity | Count |
| --- | --- |
| Critical | 2 |
| High | 14 |
| Medium | 14 |
| **Total** | **30** |
