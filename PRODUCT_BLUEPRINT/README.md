# Wanas – Product Development Blueprint

**Source:** `AUDIT_REPORTS/` + refinement in `PRODUCT_BLUEPRINT_REVIEW.md`  
**Branch:** `audit/discovery`  
**Goal:** Make ونس a reliable, commercially viable handmade ecommerce business in Egypt.

| Document | Purpose |
| --- | --- |
| [PRODUCT_BLUEPRINT_REVIEW.md](./PRODUCT_BLUEPRINT_REVIEW.md) | Issues, corrections, OPEN QUESTIONS, revised priorities |
| [PRODUCT_ROADMAP.md](./PRODUCT_ROADMAP.md) | Milestones, deps, KPIs, completion criteria |
| [PRODUCT_REQUIREMENTS.md](./PRODUCT_REQUIREMENTS.md) | WPF-001–034 specs + acceptance tests |
| [BUSINESS_WORKFLOWS.md](./BUSINESS_WORKFLOWS.md) | Order, pay, inventory matrix, shipping, refunds, support |
| [ADMIN_DASHBOARD_REQUIREMENTS.md](./ADMIN_DASHBOARD_REQUIREMENTS.md) | Staff/owner ops + DB authZ |
| [CUSTOMER_EXPERIENCE_REQUIREMENTS.md](./CUSTOMER_EXPERIENCE_REQUIREMENTS.md) | Shopper journeys |
| [LAUNCH_READINESS_CHECKLIST.md](./LAUNCH_READINESS_CHECKLIST.md) | Absolute blockers vs workaround Essentials |

**Rule:** No application code until explicit approval.

### Model invariants (post-review)

1. **Payment methods:** `cod` | `instapay` only.  
2. **WhatsApp:** communication / confirmation / support — not payment.  
3. **Inventory:** place commits; cancel releases once; movements ledger (WPF-028).  
4. **AuthZ:** UI and Postgres RLS must match (WPF-010 = MVP Blocker).

### Priority classes

1. **MVP Launch Blockers** — no workaround  
2. **Essential** — soft launch OK with documented workaround  
3. **Post-Launch**  
4. **Future**

### Explicitly out of scope (for now)

Customer accounts, card gateways, wishlist, reviews, coupons, multi-warehouse, full CRM, auto bank reconciliation, marketplace integrations.
