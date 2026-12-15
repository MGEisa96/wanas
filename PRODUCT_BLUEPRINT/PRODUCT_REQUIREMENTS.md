# PRODUCT_REQUIREMENTS.md

Features derived from `AUDIT_REPORTS` (WAN-*) and business gaps.  
**IDs:** WPF-* (Wanas Product Feature). Linked audit IDs noted where relevant.  
**Review refinements:** `PRODUCT_BLUEPRINT_REVIEW.md`.

Priority: `MVP Blocker` | `Essential` | `Post-Launch` | `Future`

---

## WPF-001 — Restock on cancel / delete (refined)

| Field | Content |
| --- | --- |
| **Description** | Idempotent `cancel_order` (and delete path) restores line qty exactly once per matrix in BUSINESS_WORKFLOWS. |
| **Business problem** | Cancel leaves stock reduced → lost sales (WAN-001). |
| **User affected** | Owner, staff, customers |
| **Expected outcome** | Active commitments match inventory; no double restock. |
| **Priority** | MVP Blocker |
| **Dependencies** | WPF-028 (ledger write in same transaction preferred) |
| **Database impact** | RPC `cancel_order`; status guard; `restocked_at` or idempotency key; **refuse or owner-gated cancel for `shipped`/`done` until OQ-3** |
| **Backend impact** | Replace bare status→cancelled / delete with RPC |
| **Frontend impact** | Confirm dialog; show restock qty; block/warn on shipped/done per policy |
| **Acceptance criteria** | From `new`/`confirmed`/`preparing`: stock += lines once; second call no-op; shipped/done behavior matches OQ-3 (default refuse); ledger row `sale_release` |
| **Testing** | Concurrent cancel; place→cancel net stock; shipped cancel denied or asked |

**OPEN QUESTION OQ-3:** Cancel/restock rules for `shipped` / `done`.

---

## WPF-002 — Disable demo order fallback in deployed envs

| Field | Content |
| --- | --- |
| **Description** | Never return `ord_demo_*` / clear cart without a real DB order unless explicit local flag. |
| **Business problem** | Fake success destroys trust (WAN-002). |
| **User affected** | Shoppers, staff |
| **Expected outcome** | Checkout fails loudly if persistence fails. |
| **Priority** | MVP Blocker |
| **Dependencies** | None |
| **Database impact** | None |
| **Backend impact** | Remove or gate `NODE_ENV !== production` fallback |
| **Frontend impact** | Error; do not clear cart |
| **Acceptance criteria** | Staging/prod broken RPC → error, cart intact; demo only if `ALLOW_DEMO_ORDERS=1` |
| **Testing** | Mock RPC fail → no demo id |

---

## WPF-003 — Disable production seed catalog fallback

| Field | Content |
| --- | --- |
| **Description** | Empty/error UI only — never seed SKUs on production. |
| **Business problem** | Customers buy non-DB products (WAN-008). |
| **User affected** | Shoppers, staff |
| **Expected outcome** | Catalog = DB truth in prod. |
| **Priority** | MVP Blocker |
| **Dependencies** | Seeded production catalog (ops) |
| **Database impact** | Ops seed |
| **Backend impact** | Env-gated seed off in prod |
| **Frontend impact** | Empty / unavailable states |
| **Acceptance criteria** | Prod empty DB → empty shop, not seed list |
| **Testing** | Mock empty load |

---

## WPF-004 — Harden place_order + rate limit (API + DB)

| Field | Content |
| --- | --- |
| **Description** | Dual-layer order creation security: Next API and Postgres RPC enforce the same rules; throttle abuse. |
| **Business problem** | Anon bypass + flood (WAN-005, WAN-006). |
| **User affected** | Shop, owner |
| **Expected outcome** | Only valid Egyptian mobiles and qty; pay method ∈ {cod, instapay}; abuse throttled. |
| **Priority** | MVP Blocker |
| **Dependencies** | WPF-027 (reject `whatsapp` as payment) |
| **Database impact** | RPC: Egypt phone parity, qty>0, stock lock, payment_method check; prefer revoke anon `EXECUTE` → service role from API only |
| **Backend impact** | `/api/orders` validation + rate limit IP and phone (**OQ-8**); optional Turnstile |
| **Frontend impact** | Clear phone/pay errors; CAPTCHA if used |
| **Acceptance criteria** | Invalid phone/pay rejected at **both** API and RPC; direct RPC abuse path closed or equally strict; &gt;N orders/IP/phone blocked |
| **Testing** | RPC matrix; API matrix; throttle test |

**OPEN QUESTION OQ-8:** Numeric rate-limit thresholds.

---

## WPF-005 — Close public error log ingest

| Field | Content |
| --- | --- |
| **Description** | Remove public RLS insert; authenticate or sign `/api/errors`. |
| **Business problem** | Spam DB (WAN-003). |
| **User affected** | Owner |
| **Expected outcome** | Only app/staff write errors. |
| **Priority** | MVP Blocker |
| **Dependencies** | None |
| **Database impact** | Drop public insert policy |
| **Backend impact** | HMAC or server-only ingest |
| **Frontend impact** | Secured ErrorTracker path |
| **Acceptance criteria** | Anon insert fails; staff can read |
| **Testing** | Anon insert denied |

---

## WPF-006 — Public products = active only

| Field | Content |
| --- | --- |
| **Description** | Anon select only `status = 'active'`. |
| **Business problem** | Draft leak (WAN-004). |
| **User affected** | Owner, shoppers |
| **Expected outcome** | Drafts staff-only. |
| **Priority** | MVP Blocker |
| **Dependencies** | None |
| **Database impact** | RLS change |
| **Backend impact** | Staff client for drafts |
| **Frontend impact** | Dashboard lists drafts |
| **Acceptance criteria** | Anon returns no drafts |
| **Testing** | RLS tests |

---

## WPF-007 — Order receipt recovery (secure token)

| Field | Content |
| --- | --- |
| **Description** | Primary: unguessable `receipt_token` URL issued at place_order. Secondary: phone + order number with strict rate limit. |
| **Business problem** | sessionStorage-only thank-you (WAN-009). |
| **User affected** | Shoppers, support |
| **Expected outcome** | Recoverable receipt without PII enumeration. |
| **Priority** | Essential (workaround: staff WA lookup) |
| **Dependencies** | Token column at insert |
| **Database impact** | `receipt_token` unique; RPC `get_order_by_receipt_token`; optional phone+number RPC with lockout counters |
| **Backend impact** | Public GET by token; lookup POST rate-limited; no list enumeration |
| **Frontend impact** | Thank-you persists token link; `/order/r/[token]`; optional lookup form |
| **Acceptance criteria** | Valid token → summary (no staff-only fields); invalid token → generic fail; phone+number ≤ rate; brute force blocked |
| **Testing** | Token entropy; rate limit; no idor via sequential order id alone |

---

## WPF-008 — Payment verification lifecycle

| Field | Content |
| --- | --- |
| **Description** | Staff-controlled payment_status for COD and InstaPay (see BUSINESS_WORKFLOWS). |
| **Business problem** | No structured pay verification. |
| **User affected** | Staff, owner, customers |
| **Expected outcome** | Clear pay state before/at fulfill. |
| **Priority** | Essential (workaround: internal notes) |
| **Dependencies** | WPF-027 |
| **Database impact** | `payment_status`, `paid_at`, `paid_by`, transitions constrained |
| **Backend impact** | Staff-only RPC; audit log; ship guard for InstaPay unpaid (**OQ-9**) |
| **Frontend impact** | Payment controls + badges |
| **Acceptance criteria** | InstaPay unpaid→paid logged; COD awaiting_collection→collected; rejected path defined; WhatsApp cannot set paid |
| **Testing** | Transition matrix + authZ deny |

**OPEN QUESTION OQ-9:** Hard-block ship on unpaid InstaPay?

---

## WPF-009 — InstaPay expiry (atomic + idempotent)

| Field | Content |
| --- | --- |
| **Description** | Scheduled job calls single RPC `expire_unpaid_orders` that cancels eligible InstaPay unpaid rows past `payment_due_at`, restocks once. |
| **Business problem** | Unpaid holds lock stock (WAN-016). |
| **User affected** | Owner inventory capital |
| **Expected outcome** | Stock returns after timeout without double restock. |
| **Priority** | Essential (workaround: daily manual cancel — needs WPF-001) |
| **Dependencies** | WPF-001, WPF-008; **OQ-2** hours N |
| **Database impact** | `payment_due_at`; RPC with `FOR UPDATE` skip locked; status/`payment_status` guards; idempotency with cancel |
| **Backend impact** | Cron/edge invoke with service role; heartbeat for WPF-033 |
| **Frontend impact** | Pay-by copy on thank-you; staff countdown |
| **Acceptance criteria** | Eligible row cancelled + one `sale_release`; re-run job no second restock; paid rows untouched; non-InstaPay untouched |
| **Testing** | Time-travel; concurrent job workers; paid race (staff pays during job) |

**OPEN QUESTION OQ-2:** Timeout hours N.

---

## WPF-010 — Staff auth hardening (middleware + DB) — elevated

| Field | Content |
| --- | --- |
| **Description** | Middleware for `/dashboard`; owner/admin from DB; RLS enforces same matrix as UI (WAN-007, WAN-010, WAN-014, WAN-018). |
| **Business problem** | Client-only gate; hardcoded owner; API overreach. |
| **User affected** | Owner, admins |
| **Expected outcome** | Least privilege at DB. |
| **Priority** | **MVP Blocker** (revised) |
| **Dependencies** | Role migration |
| **Database impact** | `admins.role`; policies for orders/products/users/logs; no owner email in client |
| **Backend impact** | Middleware session check; owner-only destructive ops |
| **Frontend impact** | Hide owner-only controls; remove hardcoded owner email |
| **Acceptance criteria** | Unauth `/dashboard` redirects; anon/staff cannot delete users/orders/logs beyond role; RLS tested without UI |
| **Testing** | AuthZ matrix (owner / admin / anon) |

**OPEN QUESTION OQ-10:** Second admin at soft launch?

---

## WPF-011 — Fulfillment SOP fields on order

| Field | Content |
| --- | --- |
| **Description** | Internal note, courier, tracking, customer-notified flag. |
| **Business problem** | Status alone insufficient for Egypt handoff. |
| **User affected** | Staff |
| **Expected outcome** | One screen pack→ship. |
| **Priority** | Essential (workaround: free-text note) |
| **Dependencies** | None |
| **Database impact** | Columns/JSONB |
| **Backend impact** | Staff allowlisted patch |
| **Frontend impact** | Orders drawer |
| **Acceptance criteria** | Fields persist; optional in WA packet |
| **Testing** | CRUD; anon deny |

---

## WPF-012 — Production metadata + security headers

| Field | Content |
| --- | --- |
| **Description** | Real `metadataBase`; CSP/frame/nosniff/referrer (WAN-012, WAN-013). |
| **Business problem** | Broken OG; weaker headers. |
| **User affected** | Marketing, customers |
| **Expected outcome** | Correct share cards; safer headers. |
| **Priority** | Essential (workaround: soft launch without ads) |
| **Dependencies** | Production domain |
| **Database impact** | None |
| **Backend impact** | next.config / Vercel headers |
| **Frontend impact** | Layout metadata env |
| **Acceptance criteria** | Headers on prod; OG URL correct |
| **Testing** | curl; share debugger |

---

## WPF-013 — Structured WhatsApp order packet (communication)

| Field | Content |
| --- | --- |
| **Description** | One-tap WhatsApp message with order #, items, total, **payment method (cod/instapay)**, address. Not a payment method. |
| **Business problem** | Retype errors. |
| **User affected** | Staff, customers |
| **Expected outcome** | Consistent confirmation chat. |
| **Priority** | Essential (workaround: type manually) |
| **Dependencies** | None |
| **Database impact** | None |
| **Backend impact** | Message builder |
| **Frontend impact** | Dashboard + thank-you WA buttons |
| **Acceptance criteria** | Includes number, lines, total, pay method, city/address or pickup; never labels WhatsApp as payment |
| **Testing** | Snapshot builder |

---

## WPF-014 — Low-stock alerts

| Field | Content |
| --- | --- |
| **Description** | Notify owner when stock ≤ threshold. |
| **Business problem** | Late stockouts. |
| **User affected** | Owner |
| **Expected outcome** | Proactive restock. |
| **Priority** | Post-Launch |
| **Dependencies** | Settings threshold |
| **Database impact** | Optional alert log |
| **Backend impact** | Trigger/cron |
| **Frontend impact** | Settings |
| **Acceptance criteria** | One notify/day/SKU on cross |
| **Testing** | Threshold edges |

---

## WPF-015 — Cart honesty (stock clamp / unavailable)

| Field | Content |
| --- | --- |
| **Description** | Clamp qty; surface removed lines (WAN-019). |
| **Business problem** | Late checkout fail. |
| **User affected** | Shoppers |
| **Expected outcome** | Cart matches sellable stock. |
| **Priority** | Post-Launch |
| **Dependencies** | WPF-003 |
| **Database impact** | None |
| **Backend impact** | Optional validate |
| **Frontend impact** | Cart warnings |
| **Acceptance criteria** | Qty ≤ stock; missing SKU removed message |
| **Testing** | Hydrate cases |

---

## WPF-016 — Automated smoke tests

| Field | Content |
| --- | --- |
| **Description** | Playwright + RPC place+cancel restock (WAN-015). |
| **Business problem** | No safety net. |
| **User affected** | Dev/owner |
| **Expected outcome** | CI catches regressions. |
| **Priority** | Post-Launch |
| **Dependencies** | WPF-001 |
| **Database impact** | Test DB |
| **Backend impact** | Harness |
| **Frontend impact** | Test ids |
| **Acceptance criteria** | CI on PR; place+cancel covered |
| **Testing** | Feature is testing |

---

## WPF-017 — Rewrite ops docs

| Field | Content |
| --- | --- |
| **Description** | Replace Firebase BUSINESS.md; point to blueprint + Supabase (WAN-021). |
| **Business problem** | Wrong runbooks. |
| **User affected** | Owner, staff |
| **Expected outcome** | Docs match prod. |
| **Priority** | Post-Launch |
| **Dependencies** | M0/M1 frozen |
| **Database impact** | None |
| **Backend impact** | None |
| **Frontend impact** | None |
| **Acceptance criteria** | No Firestore in active docs; pay≠WA documented |
| **Testing** | Doc review |

---

## WPF-018 — Harden uploads

| Field | Content |
| --- | --- |
| **Description** | Raster-only / magic-byte sniff; no SVG (WAN-017). |
| **Business problem** | Upload XSS risk. |
| **User affected** | Staff, security |
| **Expected outcome** | Safe images. |
| **Priority** | Post-Launch |
| **Dependencies** | None |
| **Database impact** | None |
| **Backend impact** | Upload validation |
| **Frontend impact** | File-type errors |
| **Acceptance criteria** | SVG rejected; jpeg/png/webp OK |
| **Testing** | Upload matrix |

---

## WPF-019 — Checkout/shop a11y basics

| Field | Content |
| --- | --- |
| **Description** | Radiogroup payment/fulfillment; aria-current filters; live cart (WAN-020). |
| **Business problem** | Keyboard/SR friction. |
| **User affected** | Shoppers |
| **Expected outcome** | Basics without redesign. |
| **Priority** | Post-Launch |
| **Dependencies** | None |
| **Database impact** | None |
| **Backend impact** | None |
| **Frontend impact** | Checkout/shop/header |
| **Acceptance criteria** | Keyboard selects **cod/instapay**; filter announced |
| **Testing** | Manual a11y |

---

## WPF-020 — Reduce guest Realtime / RSC catalog

| Field | Content |
| --- | --- |
| **Description** | One-shot/RSC catalog; Realtime mainly dashboard (WAN-011). |
| **Business problem** | Extra JS/sockets. |
| **User affected** | Shoppers |
| **Expected outcome** | Faster first load. |
| **Priority** | Post-Launch |
| **Dependencies** | None |
| **Database impact** | None |
| **Backend impact** | Server loaders |
| **Frontend impact** | Client islands |
| **Acceptance criteria** | ≤1 catalog fetch; no 3 guest channels required |
| **Testing** | Network panel |

---

## WPF-027 — Decouple WhatsApp from payment_method

| Field | Content |
| --- | --- |
| **Description** | Target schema/UI: `payment_method` ∈ {cod, instapay} only; WhatsApp is communication (settings phone + WPF-013). |
| **Business problem** | WA-as-pay confuses lifecycle and stock/pay rules. |
| **User affected** | Staff, shoppers, reporting |
| **Expected outcome** | Clear pay vs chat. |
| **Priority** | Essential |
| **Dependencies** | **OQ-1** migration of legacy rows |
| **Database impact** | Constrain check; migrate legacy `whatsapp` per OQ-1; optional `prefer_whatsapp_contact` bool default true |
| **Backend impact** | place_order rejects whatsapp pay; settings: enable cod/instapay only |
| **Frontend impact** | Checkout: two pay options; WA CTA separate |
| **Acceptance criteria** | New orders never store payment_method=whatsapp; checkout has no WA pay radio |
| **Testing** | API/RPC reject; UI snapshot |

**OPEN QUESTION OQ-1:** Legacy row mapping.

---

## WPF-028 — Inventory movement audit trail

| Field | Content |
| --- | --- |
| **Description** | Append-only `inventory_movements` on commit/release/manual/return. |
| **Business problem** | Cannot explain stock drift or double restock. |
| **User affected** | Owner |
| **Expected outcome** | Auditable stock history. |
| **Priority** | Essential (implement with WPF-001) |
| **Dependencies** | WPF-001 |
| **Database impact** | New table; writes inside place/cancel/adjust RPCs; idempotency_key unique |
| **Backend impact** | No public write |
| **Frontend impact** | Optional product movement history (owner); min: queryable in SQL |
| **Acceptance criteria** | place→cancel = commit + release; duplicate cancel ≠ second release |
| **Testing** | Ledger counts vs stock delta |

---

## WPF-029 — Shipping & fulfillment business rules

| Field | Content |
| --- | --- |
| **Description** | Document and (thinly) configure delivery vs pickup expectations; fee display per OQ-5. |
| **Business problem** | Unclear shipping → failed deliveries / disputes. |
| **User affected** | Customers, staff |
| **Expected outcome** | Checkout + staff share same rules. |
| **Priority** | Essential process; software thin |
| **Dependencies** | **OQ-5** |
| **Database impact** | Settings fields for copy / optional fee when decided |
| **Backend impact** | totals include fee only after OQ-5 |
| **Frontend impact** | Checkout copy; fulfillment fields (WPF-011) |
| **Acceptance criteria** | Delivery vs pickup paths clear; fee behavior matches owner decision (or “TBD — not charged in app” stated) |
| **Testing** | Checkout copy review |

**OPEN QUESTION OQ-5:** Fee model.

---

## WPF-030 — Refund decision log

| Field | Content |
| --- | --- |
| **Description** | When money must return (paid InstaPay cancel / approved return), log `refund_pending` → `refunded` with note/amount/actor; money moves outside app. |
| **Business problem** | Paid cancels without trail → double-pay risk / forgotten refunds. |
| **User affected** | Owner, customers |
| **Expected outcome** | Every refund accountable. |
| **Priority** | Essential |
| **Dependencies** | WPF-008; **OQ-4**, **OQ-6** |
| **Database impact** | payment_status values + refund note fields |
| **Backend impact** | Owner/admin transition rules |
| **Frontend impact** | Refund panel on order |
| **Acceptance criteria** | Paid cancel sets refund_pending; cannot clear without actor+note; no auto bank API |
| **Testing** | Transition + authZ |

---

## WPF-031 — Customer support expectations

| Field | Content |
| --- | --- |
| **Description** | Single support channel (WhatsApp) + owner-defined response hours text in settings/store. |
| **Business problem** | Support chaos without stated expectations. |
| **User affected** | Customers, staff |
| **Expected outcome** | Clear where/when to get help. |
| **Priority** | Essential process |
| **Dependencies** | Owner provides hours text (do not invent) |
| **Database impact** | Optional settings string |
| **Backend impact** | None beyond settings |
| **Frontend impact** | Footer/thank-you support line |
| **Acceptance criteria** | Published channel + hours text from settings |
| **Testing** | Copy present |

---

## WPF-032 — Backup & recovery

| Field | Content |
| --- | --- |
| **Description** | Documented Supabase backup posture + periodic orders/products export; owner knows restore path. |
| **Business problem** | Data loss = ops/tax/dispute failure. |
| **User affected** | Owner |
| **Expected outcome** | Recoverable commerce data. |
| **Priority** | Essential ops (before soft launch) |
| **Dependencies** | None |
| **Database impact** | Use platform PITR/backups as available |
| **Backend impact** | Optional scheduled export job later |
| **Frontend impact** | Optional owner “export orders” |
| **Acceptance criteria** | Written restore steps; export tested once to owner storage |
| **Testing** | Restore drill on staging |

---

## WPF-033 — Operational monitoring

| Field | Content |
| --- | --- |
| **Description** | Alerts/metrics: place_order failure rate, auth failures, expiry job last success. |
| **Business problem** | Silent breakage during soft launch. |
| **User affected** | Owner/dev |
| **Expected outcome** | Failures noticed within hours not days. |
| **Priority** | Post-Launch |
| **Dependencies** | WPF-009 job |
| **Database impact** | Optional job_runs table |
| **Backend impact** | Log drains / Vercel + Supabase monitors |
| **Frontend impact** | None required |
| **Acceptance criteria** | Expiry miss & order 5xx visible to owner channel |
| **Testing** | Inject failure in staging |

---

## WPF-034 — Business KPI instrumentation

| Field | Content |
| --- | --- |
| **Description** | Measure conversion, fulfillment time, cancellation rate, gross margin inputs (definitions in Roadmap). |
| **Business problem** | Cannot manage what is not measured. |
| **User affected** | Owner |
| **Expected outcome** | Weekly numbers without spreadsheet archaeology. |
| **Priority** | Post-Launch (definitions now; targets OQ-7) |
| **Dependencies** | Stable statuses (WPF-008); sales report WPF-021 helpful |
| **Database impact** | Queries on orders/items/cost if cost exists |
| **Backend impact** | Report endpoints |
| **Frontend impact** | Simple KPI cards |
| **Acceptance criteria** | Each KPI queryable for a date range; cancelled excluded from GMV per definition |
| **Testing** | Fixture orders → expected KPI math |

**OPEN QUESTION OQ-7:** Numeric targets.  
**Note:** Do not invent COGS; if product cost absent, gross margin = **OPEN** until cost field exists.

---

## Future (brief)

### WPF-021 — Simple sales report
- **Priority:** Future · **AC:** Day/week order count + revenue excluding cancelled  

### WPF-022 — SMS/email confirmation
- **Priority:** Future · **Depends:** WPF-007  

### WPF-023 — Returns / exchange logging UI
- **Priority:** Future · Complements WPF-030 · **OQ-6**  

### WPF-024 — Owner MFA / passkeys
- **Priority:** Future  

### WPF-025 — Customer accounts
- **Priority:** Future  

### WPF-026 — Card gateway
- **Priority:** Future · only if COD/InstaPay fail at scale  

---

## Traceability (audit → product)

| WAN-* | WPF-* |
| --- | --- |
| WAN-001 | WPF-001, WPF-028 |
| WAN-002 | WPF-002 |
| WAN-003 | WPF-005 |
| WAN-004 | WPF-006 |
| WAN-005, WAN-006 | WPF-004 |
| WAN-007, WAN-010, WAN-014, WAN-018 | WPF-010 |
| WAN-008 | WPF-003 |
| WAN-009 | WPF-007 |
| WAN-011 | WPF-020 |
| WAN-012, WAN-013 | WPF-012 |
| WAN-015 | WPF-016 |
| WAN-016 | WPF-008, WPF-009 |
| WAN-017 | WPF-018 |
| WAN-019 | WPF-015 |
| WAN-020 | WPF-019 |
| WAN-021 | WPF-017 |
| (model gap) | WPF-027 |
| (ops gaps) | WPF-029–034 |
