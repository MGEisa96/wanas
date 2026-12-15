# PRODUCT_ROADMAP.md

## Vision

Wanas sells handmade goods in Egypt with a simple loop:

**Browse → Order on site → Pay offline (COD or InstaPay) → Confirm on WhatsApp → Staff fulfill → Customer receives.**

WhatsApp is the **communication channel**, not a payment method (`PRODUCT_BLUEPRINT_REVIEW.md` R1).

Success = correct stock, trustworthy orders, staff can run the shop without spreadsheets, customers can confirm what they ordered.

---

## Strategy classification

| Class | Meaning | Example |
| --- | --- | --- |
| **MVP Launch Blockers** | No public launch; financial or security failure if skipped | Restock, demo/seed kill, order abuse, drafts, error spam, **staff authZ** |
| **Essential for Initial Launch** | Soft launch OK with **documented workaround** | Receipt token, payment status UI, expiry job, WA packet |
| **Post-Launch Improvements** | After first real orders | Perf, a11y, smoke CI, monitoring |
| **Future Business Growth** | When volume justifies | Reports UI, SMS, returns portal, MFA, accounts, cards |

---

## Separation of work types

| Type | Tracked as |
| --- | --- |
| Technical bugs / risks | WAN-* → WPF |
| Missing product features | WPF-* |
| Business processes / OPEN QUESTIONS | BUSINESS_WORKFLOWS.md, REVIEW OQ-* |

---

## Milestones

### Milestone M0 — Stabilize money, inventory & access (1–2 weeks)

**Goal:** Stop silent inventory failure, fake commerce, abuse, and open staff surfaces.

| Feature IDs | Class |
| --- | --- |
| WPF-001 Cancel restock (+ matrix) | MVP Blocker |
| WPF-002 Kill demo order fallback | MVP Blocker |
| WPF-003 Kill prod seed catalog | MVP Blocker |
| WPF-004 Harden place_order API+DB + rate limit | MVP Blocker |
| WPF-005 Close public error ingest | MVP Blocker |
| WPF-006 Hide draft products | MVP Blocker |
| WPF-010 Middleware + DB owner/admin RLS | MVP Blocker *(elevated)* |
| WPF-028 Inventory movements in place/cancel RPCs | Essential co-ship with 001 |

**Completion criteria**

- [ ] Cancel restores stock once; shipped/done per OQ-3 (default refuse)  
- [ ] Ledger rows for commit/release  
- [ ] No `ord_demo_*` / seed SKUs on production  
- [ ] Drafts not anon-readable  
- [ ] Order API+RPC hardened; flood throttled  
- [ ] Error logs not publicly insertable  
- [ ] Unauth dashboard blocked; RLS matches roles  

---

### Milestone M1 — Operable soft launch (1–2 weeks after M0)

**Goal:** Real sale cycle with clear pay vs chat; unpaid stock not forever.

| Feature IDs | Class |
| --- | --- |
| WPF-027 Decouple WA from payment_method | Essential |
| WPF-007 Secure receipt token (+ rate-limited lookup) | Essential |
| WPF-008 Payment lifecycle COD/InstaPay | Essential |
| WPF-009 Atomic idempotent InstaPay expiry | Essential |
| WPF-011 Fulfillment fields | Essential |
| WPF-012 metadataBase + headers | Essential |
| WPF-013 WhatsApp order packet | Essential |
| WPF-029 Shipping rules (thin / copy) | Essential process |
| WPF-030 Refund decision log | Essential |
| WPF-031 Support expectations copy | Essential process |
| WPF-032 Backup & recovery verified | Essential ops |

**Completion criteria**

- [ ] Checkout pay options = COD + InstaPay only  
- [ ] Receipt via token works; phone lookup rate-limited  
- [ ] Staff mark InstaPay paid/rejected; COD collected  
- [ ] Expiry job cancels unpaid once; paid untouched  
- [ ] Refund_pending path for paid cancels  
- [ ] Backup/export path tested  
- [ ] 10 live E2E orders by owner  

---

### Milestone M2 — Reliable operations (2–3 weeks)

| Feature IDs | Class |
| --- | --- |
| WPF-014 Low-stock alerts | Post-Launch |
| WPF-015 Cart clamp | Post-Launch |
| WPF-016 Smoke tests | Post-Launch |
| WPF-017 Docs rewrite | Post-Launch |
| WPF-018 Upload harden | Post-Launch |
| WPF-019 A11y basics | Post-Launch |
| WPF-020 Guest Realtime/RSC | Post-Launch |
| WPF-033 Operational monitoring | Post-Launch |
| WPF-034 KPI instrumentation | Post-Launch |

---

### Milestone M3 — Growth (when volume justifies)

| Feature IDs | Class |
| --- | --- |
| WPF-021 Sales report | Future |
| WPF-022 SMS/email confirmation | Future |
| WPF-023 Returns UI | Future |
| WPF-024 Owner MFA | Future |
| WPF-025 Customer accounts | Future |
| WPF-026 Card gateway | Future |

---

## Dependency graph

```
WPF-001 + WPF-028
   ├─ WPF-009 (expire → cancel_order)
   └─ WPF-016

WPF-027 ─ WPF-008 ─ WPF-009
WPF-008 ─ WPF-030 (paid cancel → refund_pending)

WPF-002 + WPF-003 + WPF-004 + WPF-010 ─ public traffic / staff ops

WPF-007 ─ token at place_order
WPF-032 ─ before soft-launch GO
WPF-034 ─ after statuses stable (WPF-008)
```

---

## Operational risks → roadmap

| Risk | Milestone |
| --- | --- |
| Cancel without restock / no ledger | M0 WPF-001/028 |
| Fake demo/seed | M0 WPF-002/003 |
| Order bots | M0 WPF-004 |
| Open dashboard / weak RLS | M0 WPF-010 |
| WA-as-payment confusion | M1 WPF-027 |
| Unpaid InstaPay forever | M1 WPF-008/009 |
| Paid cancel without refund trail | M1 WPF-030 |
| No backup | M1 WPF-032 |
| Guessable receipt lookup | M1 WPF-007 |

---

## What we will not build yet

| Idea | Why skip |
| --- | --- |
| Full customer accounts | Guest converts; support load |
| Stripe/Paymob | Offline pay chosen |
| Wishlist / reviews | No launch evidence |
| Multi-warehouse | Single workshop |
| Auto bank reconciliation | Volume too low |
| Native apps | Responsive web enough |

---

## Business KPIs (measurable)

Definitions only — **numeric targets = OQ-7** (do not invent).

| KPI | Definition | Soft-launch use |
| --- | --- | --- |
| **Conversion rate** | Placed orders ÷ unique checkout sessions (or add-to-cart→place if sessions unavailable) | Trend weekly |
| **Order fulfillment time** | Median hours from `created_at` → `shipped` or `done` (pickup) | Ops capacity |
| **Cancellation rate** | Cancelled ÷ placed (same period) | Abuse / stock / pay friction |
| **Gross margin** | (GMV − COGS) / GMV on non-cancelled **only if COGS known**; else mark **unavailable** | Pricing health |
| **InstaPay collect rate** | Paid ÷ InstaPay placed (excl. still-within-due window) | Pay friction |
| **Stock integrity** | Cancelled orders with exactly one `sale_release` | 100% target |
| **Lost-receipt contacts** | Support msgs “where is my order” after WPF-007 | Near zero |

Instrumentation: **WPF-034**. Lightweight ops checks until then: count orders by status/payment in dashboard/SQL.

---

## Next step after approval

1. Answer OPEN QUESTIONS needed for M0/M1 (esp. OQ-1,2,3,8,9).  
2. Implement **M0** (WPF-001–006, 010, 028).  
3. Then M1.  

**No application code until explicit approval.**
