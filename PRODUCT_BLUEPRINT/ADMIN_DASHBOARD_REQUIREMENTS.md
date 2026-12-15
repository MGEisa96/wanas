# ADMIN_DASHBOARD_REQUIREMENTS.md

Audience: **Owner** and **Admin** staff running Wanas day-to-day.  
Aligned with `PRODUCT_BLUEPRINT_REVIEW.md` and WPF-010/027–032.

---

## Roles & DB authorization (WPF-010)

| Role | UI | Must also be true in **RLS/RPC** |
| --- | --- | --- |
| **Owner** | Users CRUD; delete orders; audit logs; refunds; payment policy settings; all admin | Same — API alone must not grant more |
| **Admin** | Catalog; order pipeline; payment mark paid; fulfillment fields; non-destructive settings; uploads | Cannot delete owner, wipe audit, or escalate role |
| **Anon** | None | No dashboard data; no staff RPCs |

**Required:** Middleware redirect for `/dashboard`; remove hardcoded owner email from client.

**OPEN QUESTION OQ-10:** Second admin at soft launch?

---

## Existing modules (keep)

| Tab | Keep? | Notes |
| --- | --- | --- |
| Overview | Yes | Unpaid InstaPay + refund_pending counts |
| Orders | Yes | Payment ≠ WhatsApp; fulfillment; refund log |
| Products | Yes | Drafts staff-only; optional movement history |
| Categories | Yes | — |
| Settings | Yes | InstaPay timeout hours (OQ-2); support hours text; shipping copy (OQ-5); enable **cod/instapay only** |
| Users | Yes | Owner-only create preferred |
| Logs | Owner | Keep |
| Errors | Yes | Admin read; owner delete if any |

---

## Required dashboard capabilities

### A. Orders ops

| ID | Need |
| --- | --- |
| WPF-008 | Payment controls (COD + InstaPay statuses) |
| WPF-009 | Unpaid countdown / expired |
| WPF-001 | Cancel with restock once; block shipped/done per OQ-3 |
| WPF-011 | Courier / tracking / notes |
| WPF-013 | Send WhatsApp packet (communication) |
| WPF-030 | Refund_pending → refunded |

**Acceptance**

- [ ] Filter by fulfillment status + payment_status  
- [ ] Cancel restocks once; second cancel no-op  
- [ ] InstaPay unpaid cannot ship if OQ-9 hard-block on  
- [ ] WhatsApp button does not change payment_status  
- [ ] Paid cancel shows refund_pending until logged refunded  

### B. Inventory

| ID | Need |
| --- | --- |
| WPF-006 | Drafts never public |
| WPF-028 | Movements queryable (SQL min; UI optional) |
| WPF-014 | Low-stock threshold (Post) |

### C. Access & trust

| ID | Need |
| --- | --- |
| WPF-010 | Middleware + RLS matrix |
| WPF-005 | Errors not public-writable |

### D. Ops

| ID | Need |
| --- | --- |
| WPF-032 | Export / backup awareness |
| WPF-031 | Support hours string in settings |
| WPF-029 | Shipping expectation copy |

---

## Feature specs (dashboard-focused)

### WPF-008 — Payment controls

| Field | Content |
| --- | --- |
| **Description** | Mark InstaPay unpaid/paid/rejected; COD awaiting_collection/collected |
| **Business problem** | Ship unpaid / forget collect |
| **User affected** | Staff, owner |
| **Expected outcome** | Clear pay state |
| **Priority** | Essential |
| **Dependencies** | WPF-027 |
| **Database impact** | payment_status + audit |
| **Backend impact** | Staff RPC only |
| **Frontend impact** | Badges + buttons |
| **Acceptance criteria** | Actor logged; WA control separate |
| **Testing** | Transition + authZ |

### WPF-011 — Fulfillment fields

| Field | Content |
| --- | --- |
| **Description** | Note, courier, tracking, notified |
| **Priority** | Essential |
| **Acceptance criteria** | Persist; optional in WA packet |
| **Testing** | CRUD; anon deny |

### WPF-030 — Refund log UI

| Field | Content |
| --- | --- |
| **Description** | Owner/admin marks refunded with amount note after external transfer |
| **Priority** | Essential |
| **Acceptance criteria** | Cannot clear refund_pending without note+actor |
| **Testing** | AuthZ |

### WPF-028 — Movements (min UI)

| Field | Content |
| --- | --- |
| **Description** | Owner can see recent stock movements per product (or SQL-only at first) |
| **Priority** | Essential data; UI Post OK if SQL documented |
| **Acceptance criteria** | Every cancel creates one sale_release |

---

## Settings: payment vs communication

| Setting | Type |
| --- | --- |
| Enable COD | Payment |
| Enable InstaPay + number + instructions | Payment |
| InstaPay timeout hours | Payment (OQ-2) |
| WhatsApp business number | **Communication** |
| whatsappCheckout-as-payment | **Remove** (WPF-027) |

---

## Explicitly not required now

- Full accounting / PDF invoices  
- Multi-branch inventory  
- Live chat inbox product  
- RBAC beyond owner/admin  
- Auto bank feed  

---

## Daily staff UI flow

1. Login → Overview (new + unpaid + refund_pending).  
2. Verify InstaPay → mark paid.  
3. WhatsApp confirm (packet).  
4. Prepare → ship with tracking.  
5. COD done → collected.  
6. Clear refunds.  
7. Glance low stock.  

**Time target:** &lt; 5 minutes per straightforward COD order.
