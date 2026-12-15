# PRODUCT_BLUEPRINT_REVIEW.md

**Role:** Senior PO / BA / Ecommerce ops / Software architect  
**Scope:** Documentation only — no application code changed  
**Date:** 2026-03-15  
**Sources reviewed:** README, PRODUCT_ROADMAP, PRODUCT_REQUIREMENTS, BUSINESS_WORKFLOWS, ADMIN_DASHBOARD_REQUIREMENTS, CUSTOMER_EXPERIENCE_REQUIREMENTS, LAUNCH_READINESS_CHECKLIST (+ audit WAN-* for traceability)

---

## 1. Issues found in the current blueprint

| # | Issue | Where | Severity |
| --- | --- | --- | --- |
| R1 | WhatsApp modeled as a **payment method** alongside COD/InstaPay | Roadmap vision, workflows, CX, DB check constraint today | High — confuses pay lifecycle |
| R2 | `payment_status=not_required` applied to “COD / WhatsApp” as if WA were pay | BUSINESS_WORKFLOWS | High |
| R3 | Cancel restock AC says “shipped/done policy defined” but **no rules** written | WPF-001 | High — money/ops risk |
| R4 | No **inventory movement audit trail** | Requirements / Admin | High |
| R5 | Order security described mainly as “rate limit”; dual **API + DB** bar incomplete | WPF-004 | High |
| R6 | Receipt recovery allows phone+number without mandating **unguessable token** as primary | WPF-007 | Medium–High |
| R7 | InstaPay expiry not specified as **atomic + idempotent** job | WPF-009 | High |
| R8 | AuthZ hardening Essential only; launch checklist under-weights **DB RLS** as absolute | WPF-010, Launch | High |
| R9 | Shipping fees, refunds, support SLAs underspecified (process gaps) | Workflows / Admin / CX | Medium |
| R10 | Backup/recovery/monitoring treated as one checklist line | Launch C7 | Medium |
| R11 | Absolute security blockers mixed with workaround-able Essentials | Launch §A/B/F | Medium |
| R12 | Success metrics soft/non-measurable (no conversion, fulfill time, cancel rate, margin) | Roadmap | Medium |
| R13 | Daily SOP still says “confirm COD/**WhatsApp** orders” as pay path | Workflows §8 | Medium |

---

## 2. Proposed corrections (applied in docs)

1. **Payment vs communication**  
   - Payment methods: **`cod` | `instapay` only** (target).  
   - WhatsApp = **order communication channel** (confirm, support, packet) — WPF-013; not pay.  
   - Migration of existing `payment_method='whatsapp'` rows → **OPEN QUESTION** (see §6).  
   - New feature **WPF-027** documents schema/UI split.

2. **Payment lifecycle** (COD + InstaPay) rewritten in BUSINESS_WORKFLOWS + WPF-008/009.

3. **Inventory restoration matrix** for every order status, including shipped/done — WPF-001; unknowns → OPEN QUESTIONS.

4. **Inventory movements ledger** — **WPF-028** (append-only rows on place/cancel/manual adjust).

5. **Order creation security** — WPF-004: Next API validation + throttle; RPC parity; prefer service-role execute; reject invalid pay method.

6. **Receipt recovery** — WPF-007: primary = high-entropy `receipt_token`; phone+number secondary with strict rate limit + constant-time failure.

7. **InstaPay expiry** — WPF-009: single `expire_unpaid_orders` RPC, row lock, status guard, one restock, job idempotent.

8. **Owner/admin** — WPF-010 promoted to **MVP Blocker** (middleware + DB role + RLS = UI).

9. **Shipping / returns / refunds / support** — process sections + **WPF-029–031** (minimal software; no invented fees/windows).

10. **Backup / monitoring** — **WPF-032**, **WPF-033**; launch ops gates.

11. **Launch checklist** — Absolute blockers vs workaround-allowed Essentials.

12. **KPIs** — Roadmap + **WPF-034** measurement points; numeric targets marked OPEN where unknown.

---

## 3. Missing requirements (now added)

| ID | Title | Class |
| --- | --- | --- |
| WPF-027 | Decouple WhatsApp from `payment_method` | Essential (M1) |
| WPF-028 | Inventory movement audit trail | Essential (M1; implement with WPF-001) |
| WPF-029 | Shipping & fulfillment business rules (fee display TBD) | Essential process / thin settings |
| WPF-030 | Refund decision log (manual money movement outside app) | Essential (M1) |
| WPF-031 | Customer support channel & response expectations | Essential process; settings Post optional |
| WPF-032 | Backup & recovery runbook + periodic export | Essential ops |
| WPF-033 | Operational monitoring (order fail, auth, expiry job) | Post-Launch |
| WPF-034 | Business KPI instrumentation | Post-Launch (definitions now) |

Existing IDs **WPF-001–026 preserved**; specs tightened in place.

---

## 4. Business risks (if uncorrected)

| Risk | Loss mode |
| --- | --- |
| WA as payment | Staff/customer think order is “paid via chat”; InstaPay rules never apply consistently |
| Cancel after ship without policy | Double stock or denying legitimate restock → margin / dispute loss |
| No stock ledger | Cannot explain oversell or theft vs bug |
| Weak place_order | Bot empties handmade stock |
| Guessable receipt lookup | Order PII enumeration |
| Non-idempotent expiry | Double restock or stuck unpaid holds |
| UI-only admin gate | Insider or stolen session overreach via API |
| No backup | Order history loss = tax/dispute blindness |
| Soft KPIs | Cannot tell if soft launch is healthy |

---

## 5. Revised priorities

### Absolute MVP Launch Blockers (no workaround)

| ID | Why absolute |
| --- | --- |
| WPF-001 | Inventory money integrity |
| WPF-002 | Fake orders |
| WPF-003 | Fake catalog |
| WPF-004 | Abuse / stock burn |
| WPF-005 | DB spam / cost |
| WPF-006 | Draft leak |
| WPF-010 | Unauth / over-privileged staff access |

### Essential — soft launch OK with **documented manual workaround**

| ID | Temporary workaround |
| --- | --- |
| WPF-007 | Staff finds order in dashboard; WA customer |
| WPF-008 | Owner notes “paid” in internal note (error-prone) |
| WPF-009 | Daily unpaid review + manual cancel (needs WPF-001) |
| WPF-011 | Free-text note only |
| WPF-012 | Soft-launch without ads/share cards |
| WPF-013 | Manually type WA message |
| WPF-027 | Treat legacy `whatsapp` rows as COD + communicate on WA (until migrated) |
| WPF-028 | Weekly physical count (weak) |
| WPF-029–032 | Paper/SOP until thin software |

### Unchanged Post-Launch / Future

WPF-014–026, WPF-033–034 as classified in PRODUCT_REQUIREMENTS.

---

## 6. OPEN QUESTIONS (do not invent answers)

| ID | Question | Blocks |
| --- | --- | --- |
| OQ-1 | Map existing `payment_method='whatsapp'` → `cod` (recommended) or keep legacy enum until zero rows? | WPF-027 |
| OQ-2 | InstaPay unpaid timeout hours **N**? | WPF-009 |
| OQ-3 | May staff cancel `shipped` / `done`? If yes, restock **always / never / ask**? | WPF-001 |
| OQ-4 | After cancel of **paid** InstaPay: required refund SLA? owner-only? | WPF-030 |
| OQ-5 | Shipping: free / flat / per-city? Shown at checkout? | WPF-029 |
| OQ-6 | Return window (days) and who approves? | WPF-023/030 |
| OQ-7 | Soft-launch targets: conversion %, fulfill hours, cancel %, gross margin %? | WPF-034 |
| OQ-8 | Rate limits: max orders per phone / IP per hour? | WPF-004 |
| OQ-9 | Hard-block ship when InstaPay `unpaid` — always on? | WPF-008 |
| OQ-10 | Second admin allowed at soft launch? | Ops / WPF-010 |

---

## 7. Dependencies (revised)

```
WPF-001 ──┬── WPF-009 (expiry calls cancel_order)
          ├── WPF-016 (tests)
          └── WPF-028 (ledger rows on restock)

WPF-008 ── WPF-009 (only expire unpaid InstaPay)
WPF-027 ── WPF-008 (payment_status rules only for real pay methods)

WPF-004 ── public launch traffic
WPF-002 + WPF-003 ── any paid acquisition
WPF-010 ── all staff dashboard work (M0)

WPF-007 ── token issue at place_order
WPF-001 + WPF-030 ── paid cancel path
WPF-032 ── before soft launch (ops)
WPF-034 ── after WPF-008 statuses stable (metrics)
```

---

## 8. Final recommendations

1. **Approve M0** with expanded blockers: WPF-001–006 **+ WPF-010**, and implement **WPF-028 ledger** in the same cancel/place RPCs (even if UI is later).  
2. Answer **OQ-1, OQ-2, OQ-3, OQ-8, OQ-9** before coding payment/expiry.  
3. **Stop presenting WhatsApp as a payment option** in product copy and future schema (WPF-027); keep WA as confirm/support.  
4. Soft-launch gate = Absolute blockers Pass + ops backup (WPF-032 checklist) + 10 E2E orders; Essentials may use workarounds listed above.  
5. Do **not** build card gateway, accounts, or full returns portal until KPIs (WPF-034) show need.  
6. **No application code** until explicit approval of this review + chosen milestone.

---

## 9. Document change log (this review)

| Document | Change |
| --- | --- |
| PRODUCT_BLUEPRINT_REVIEW.md | **Created** (this file) |
| README.md | Review doc + model/KPI notes |
| PRODUCT_ROADMAP.md | Pay≠WA; M0 includes WPF-010; KPIs; deps; new WPFs |
| PRODUCT_REQUIREMENTS.md | Refined 001/004/007–010; added 027–034; OPEN QUESTIONS |
| BUSINESS_WORKFLOWS.md | Pay lifecycle; inventory matrix; shipping/returns/refunds/support; ledger |
| ADMIN_DASHBOARD_REQUIREMENTS.md | AuthZ matrix; payment≠WA; refund/ship/support; ledger UI |
| CUSTOMER_EXPERIENCE_REQUIREMENTS.md | Checkout pay methods; WA as channel; receipt token |
| LAUNCH_READINESS_CHECKLIST.md | Absolute vs workaround; backup/monitoring; OQs |
