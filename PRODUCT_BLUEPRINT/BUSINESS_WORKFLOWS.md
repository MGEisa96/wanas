# BUSINESS_WORKFLOWS.md

How Wanas should run as a handmade Egypt shop.  
Processes mix **current system** + **required changes** (WPF-*).  
**Review:** `PRODUCT_BLUEPRINT_REVIEW.md` (pay ≠ WhatsApp; inventory matrix; OPEN QUESTIONS).

---

## Model rule (mandatory)

| Concept | Allowed values | Not |
| --- | --- | --- |
| **Payment method** | `cod`, `instapay` | WhatsApp |
| **Communication channel** | WhatsApp (primary), phone | A payment rail |
| **Fulfillment** | `delivery`, `pickup` | — |

WhatsApp confirms orders, handles support, and carries the order packet (**WPF-013**). It must not appear as `payment_method` in the target model (**WPF-027**).

**OPEN QUESTION OQ-1:** How to migrate existing DB rows with `payment_method='whatsapp'`.

---

## 1. Order lifecycle (target)

```
Browse → Checkout → Order NEW
         ├─ payment=COD ─────► Confirm (via WhatsApp) → Prepare → Ship/Pickup → Done
         │                      payment_status: awaiting_collection → collected (at done)
         └─ payment=InstaPay ► payment_status=unpaid (+ payment_due_at)
                                  ├─ Staff marks paid → Confirm → Prepare → Ship/Pickup → Done
                                  ├─ Staff marks rejected → Cancel + restock (WPF-001)
                                  └─ Expiry job → Cancel + restock once (WPF-009)
```

Communication (WhatsApp) runs **in parallel** at confirm and support steps for both payment methods.

### Fulfillment status meanings (staff SOP)

| Status | Meaning | Staff action |
| --- | --- | --- |
| `new` | Just placed | Contact customer; verify pay if InstaPay |
| `confirmed` | Accepted | Prepare package |
| `preparing` | Being packed | Finish packing |
| `shipped` | With courier / out for delivery | Tracking note (WPF-011) |
| `done` | Delivered or picked up | Close; COD → mark collected |
| `cancelled` | Dead order | Stock restored per matrix (WPF-001) |

### Payment status (target — WPF-008)

| payment_status | When |
| --- | --- |
| `unpaid` | InstaPay awaiting verified transfer |
| `paid` | InstaPay verified by staff |
| `rejected` | InstaPay wrong amount / fake proof |
| `awaiting_collection` | COD — cash not yet received |
| `collected` | COD cash received (typically at `done`) |
| `refunded` | Money returned outside app; logged (WPF-030) |
| `refund_pending` | Cancel/return needs owner refund action |

**Rules**

- InstaPay: do not move to `shipped` while `unpaid` (**OPEN QUESTION OQ-9:** hard-block always on?).  
- COD: may ship while `awaiting_collection`; must not mark `collected` before cash in hand.  
- WhatsApp never sets `paid`.

---

## 2. Payment lifecycles

### COD

1. Place order → `payment_method=cod`, `payment_status=awaiting_collection`.  
2. Staff confirms details on **WhatsApp** (WPF-013).  
3. Fulfill (delivery or pickup).  
4. Collect cash → set `collected` (usually with `done`).  
5. If cancelled before collection → cancel + restock (WPF-001); no refund object.

### InstaPay

1. Place order → `unpaid`, set `payment_due_at` (**OQ-2:** hours N).  
2. Customer transfers using settings instructions.  
3. Staff verifies in bank/InstaPay app → `paid` + actor audit (WPF-008).  
4. Then confirm → fulfill.  
5. `rejected` or expiry → `cancel_order` once (WPF-001, WPF-009).  
6. If `paid` then cancelled → `refund_pending` until owner completes manual refund + `refunded` (WPF-030) (**OQ-4**).

**Do not build:** automatic bank reconciliation.

---

## 3. Inventory management

### Commit stock

- On successful `place_order`: decrement under row lock; write movement `sale_commit` (WPF-028).

### Release stock

- Only via `cancel_order` (or equivalent RPC): restock **at most once**; write movement `sale_release`.

### Restoration matrix (WPF-001)

| Current status | Cancel allowed? | Restock? |
| --- | --- | --- |
| `new` | Yes | Yes, once |
| `confirmed` | Yes | Yes, once |
| `preparing` | Yes | Yes, once |
| `shipped` | **OQ-3** | **OQ-3** (ask / never / always) |
| `done` | **OQ-3** (usually no) | **OQ-3** |
| `cancelled` | No-op | No (already released) |

Until OQ-3 is answered: **implementation must refuse cancel of `shipped`/`done` or require owner confirmation flag** — do not silently restock.

### Manual stock adjust

- Staff product edit that changes `stock` must write movement `manual_adjust` with actor (WPF-028).

### Operational rules

1. Never sell drafts publicly (WPF-006).  
2. Low stock threshold → alert (WPF-014).  
3. Physical count weekly vs dashboard for top SKUs.  
4. No seed catalog in prod (WPF-003).

---

## 4. Inventory movement audit trail (WPF-028)

Each row (append-only):

| Field | Purpose |
| --- | --- |
| `product_id` | SKU |
| `delta` | +/− qty |
| `reason` | `sale_commit` \| `sale_release` \| `manual_adjust` \| `return_restock` |
| `order_id` | nullable |
| `actor_id` | staff or `system` |
| `created_at` | timestamp |
| `idempotency_key` | e.g. `cancel:{order_id}` |

**Acceptance:** Two cancel calls → one release movement; place+cancel → net zero stock vs start.

---

## 5. Order creation security (WPF-004)

| Layer | Requirement |
| --- | --- |
| **API** (`/api/orders`) | Validate Egypt phone, qty, pay method ∈ {cod,instapay}, fulfillment; rate limit IP+phone (**OQ-8**); no demo success |
| **DB** (`place_order`) | Same validation; stock lock; reject unknown pay method; prefer execute via service role only |
| **Both** | Invalid → error; cart uncleared (WPF-002) |

---

## 6. Customer management

**Current:** No CRM accounts — phone is the identity.

| Need | How |
| --- | --- |
| Contact | Phone / WhatsApp from order |
| Find order | Receipt token (primary) or phone+number rate-limited (WPF-007) |
| Support | WhatsApp SOP (WPF-031) |

**Avoid:** Full customer accounts until repeat rate proven (WPF-025).

---

## 7. Order fulfillment & shipping (WPF-029)

### Delivery

1. Confirm city/address on WhatsApp.  
2. Pack → `preparing`.  
3. Hand to courier → `shipped` + courier/tracking (WPF-011).  
4. Delivered → `done` (+ COD `collected` if cash taken).  

### Pickup

1. Confirm ready via WhatsApp.  
2. Hand over → `done` (+ COD `collected`).  

### Shipping fee / coverage

**OPEN QUESTION OQ-5:** free / flat / per-city; whether fee is in `totals` at checkout.

Until answered: document actual practice in settings **copy only**; do not invent fee engine.

### Packaging SOP (business, not software)

- Care card + thank-you.  
- Optional pack photo for disputes.  

---

## 8. Returns, cancellations, refunds

### Cancellation (before ship — default)

1. Staff or customer request (usually WhatsApp).  
2. `cancel_order` → restock once + ledger.  
3. If InstaPay was `paid` → `refund_pending`; owner refunds outside app → `refunded` + note (WPF-030).  

### After ship / done

Follow **OQ-3** / **OQ-6**. No silent restock.

### Return after delivery (manual)

1. Customer contacts support (WhatsApp).  
2. Owner decides: refund / exchange / deny (**OQ-6**).  
3. Log decision on order (WPF-030); restock only if item sellable → movement `return_restock`.  
4. Structured returns UI later (WPF-023).  

**Avoid:** Full reverse-logistics portal at launch.

---

## 9. Customer support (WPF-031)

| Topic | Process |
| --- | --- |
| Channel | WhatsApp business number in settings |
| Intake | Order # + phone; use dashboard search |
| Response expectation | State hours/SLA in store copy — **do not invent hours** (owner sets) |
| Escalation | Payment disputes → owner only |
| Record | Internal note on order (WPF-011) |

---

## 10. Sales reporting & KPIs

**Now:** Overview cards.  
**After launch:** day/week totals excluding cancelled (WPF-021).  
**Definitions:** PRODUCT_ROADMAP + WPF-034. Targets **OQ-7**.

---

## 11. Backup, recovery, monitoring

| Need | Feature / process |
| --- | --- |
| Orders/products backup | WPF-032 — Supabase backup + periodic export known to owner |
| Recovery drill | Restore test to staging before major migrate |
| Monitoring | WPF-033 — place_order errors, auth failures, expiry job heartbeats |

---

## 12. Operational efficiency

| Friction | Fix |
| --- | --- |
| Retyping into WhatsApp | WPF-013 |
| Lost thank-you | WPF-007 |
| Guessing InstaPay paid | WPF-008 |
| Stock wrong after cancel | WPF-001 + WPF-028 |
| Fake/seed catalog | WPF-002/003 |
| Bot orders | WPF-004 |
| WA confused as payment | WPF-027 |

### Daily owner checklist

1. Dashboard → `new` + InstaPay `unpaid`.  
2. Verify transfers → mark `paid`.  
3. WhatsApp-confirm COD (and InstaPay after paid).  
4. Pack / ship / pickup.  
5. Clear `refund_pending`.  
6. Glance low stock.  

---

## Swimlanes

### COD

```
Customer          System              Staff
   |-- place COD -->|-- awaiting_collection
   |                 |-- stock-- + ledger
   |<- thank-you ----|                   
   |                 |-- list ---------->|-- WA confirm
   |                 |                   |-- fulfill → done + collected
```

### InstaPay

```
Customer          System              Staff
   |-- place ------>|-- unpaid + due_at  
   |-- transfer --->|                    |-- verify → paid
   |                 |                    |-- fulfill
   |  (no transfer)  |-- expire RPC ---->|-- cancelled + restock once
```

---

## Risks tied to workflows

| Gap | Money risk | Feature |
| --- | --- | --- |
| No restock / no ledger | Lost units / unexplainable stock | WPF-001, WPF-028 |
| No pay timeout | Capital locked | WPF-009 |
| WA as payment | Wrong fulfill/pay decisions | WPF-027 |
| No lookup security | PII leak / support chaos | WPF-007 |
| No payment state | Ship unpaid | WPF-008 |
| No backup | Irrecoverable history | WPF-032 |
