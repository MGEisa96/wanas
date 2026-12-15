# LAUNCH_READINESS_CHECKLIST.md

**Go / no-go** before inviting real paying customers.  
Source: Roadmap M0/M1 + `PRODUCT_BLUEPRINT_REVIEW.md` §5 (absolute vs workaround).

---

## How to use

1. **Absolute blockers** — any Fail = **NO-GO**. No workaround.  
2. **Essential with workaround** — soft launch allowed if workaround written in Decision.  
3. Post-launch / Future — do not delay soft launch.  
4. Resolve critical OPEN QUESTIONS (OQ-1,2,3,8,9) before coding pay/expiry; note answers in Decision.  
5. Owner signs Decision.

---

## A. Absolute blockers (security / money / trust)

| # | Check | Feature | Pass? |
| --- | --- | --- | --- |
| A1 | Cancel restores stock exactly once; shipped/done per OQ-3 | WPF-001 | [ ] |
| A2 | Inventory movements written on place/cancel | WPF-028 | [ ] |
| A3 | No `ord_demo_*` / cart clear on failed place in prod | WPF-002 | [ ] |
| A4 | No seed catalog on prod empty/error | WPF-003 | [ ] |
| A5 | Real products seeded in prod DB | Ops | [ ] |
| A6 | place_order hardened at **API and DB**; rate limited | WPF-004 | [ ] |
| A7 | Public cannot insert `error_logs` | WPF-005 | [ ] |
| A8 | Anon cannot read drafts | WPF-006 | [ ] |
| A9 | Unauth `/dashboard` blocked; RLS = role matrix | WPF-010 | [ ] |

**Gate:** All A* Pass → M0 complete for launch security/money.

---

## B. Essential — workaround allowed

| # | Check | Feature | Temporary workaround if open | Pass / Workaround |
| --- | --- | --- | --- | --- |
| B1 | Checkout pay = COD + InstaPay only | WPF-027 | Treat legacy WA-pay rows as COD+chat (OQ-1) | [ ] |
| B2 | Receipt via secure token | WPF-007 | Staff finds order; WA customer | [ ] |
| B3 | Payment status controls + audit | WPF-008 | Internal notes (error-prone) | [ ] |
| B4 | Unpaid InstaPay atomic expiry | WPF-009 | Daily unpaid review + manual cancel | [ ] |
| B5 | Fulfillment note/courier/tracking | WPF-011 | Free-text note | [ ] |
| B6 | metadataBase + security headers | WPF-012 | Soft launch without share ads | [ ] |
| B7 | WhatsApp order packet | WPF-013 | Type message manually | [ ] |
| B8 | Refund_pending → refunded log | WPF-030 | Owner notebook + order note | [ ] |
| B9 | Shipping/support copy set | WPF-029, WPF-031 | Verbal WA only | [ ] |
| B10 | Backup/export path tested | WPF-032 | **Strongly prefer Pass** — treat Fail as soft NO-GO | [ ] |
| B11 | Owner 10 E2E orders (COD + InstaPay) | Ops | — | [ ] |

**Soft-launch gate:** All A* Pass + B11 Pass + B10 Pass (or owner accepts data-loss risk in writing) + every open B* has workaround text.

---

## C. Environment & access

| # | Check | Pass? |
| --- | --- | --- |
| C1 | Vercel prod Supabase URL + anon + service role correct | [ ] |
| C2 | Staff uploads work | [ ] |
| C3 | Owner admin row; second admin only if OQ-10 yes | [ ] |
| C4 | InstaPay number/instructions correct | [ ] |
| C5 | WhatsApp **communication** number correct (not a pay method) | [ ] |
| C6 | No Firebase required at runtime | [ ] |
| C7 | Backup/export (links B10) | [ ] |

---

## D. Business process readiness

| # | Check | Pass? |
| --- | --- | --- |
| D1 | Order lifecycle SOP read | [ ] |
| D2 | COD + InstaPay payment SOP; WA confirm SOP | [ ] |
| D3 | Cancel/restock matrix + OQ-3 decision recorded | [ ] |
| D4 | Refunds: paid cancel → owner outside app + log | [ ] |
| D5 | Returns: manual until WPF-023; OQ-6 noted | [ ] |
| D6 | Support hours text published | [ ] |
| D7 | Low-stock: daily glance until WPF-014 | [ ] |

---

## E. Smoke tests (~30–45 min)

| # | Scenario | Expected | Pass? |
| --- | --- | --- | --- |
| E1 | Place COD | Real order; stock −; movement commit | [ ] |
| E2 | Cancel COD | Stock +; one sale_release; second cancel no-op | [ ] |
| E3 | Place InstaPay unpaid | unpaid + due_at | [ ] |
| E4 | Mark paid → ship | OK; unpaid ship blocked if OQ-9 on | [ ] |
| E5 | Expiry job / manual expire | Cancel once; paid untouched | [ ] |
| E6 | Logout → `/dashboard` | Redirect / no data | [ ] |
| E7 | Anon drafts | Denied | [ ] |
| E8 | Receipt token | Works; sequential id alone fails | [ ] |
| E9 | Wrong phone lookup | Fail; throttled | [ ] |
| E10 | WA packet | COD/InstaPay labeled; not “WA pay” | [ ] |
| E11 | Broken RPC staging | Error; cart kept; no demo | [ ] |
| E12 | Paid cancel | refund_pending until logged | [ ] |

---

## F. Explicit NO-GO (absolute)

Stop launch if any is true:

- Demo or seed paths on production  
- Cancel leaves stock wrong or double-restocks  
- Unauthenticated dashboard or anon staff RPCs  
- Drafts readable with anon key  
- Order flood unprotected  
- Public error_logs insert  

**Not absolute alone** (use workaround column): missing auto-expiry UI, missing fancy fulfillment fields, missing OG tags, typing WA by hand.

---

## G. Post-launch backlog

WPF-014–026, WPF-033, WPF-034 (and any deferred B*).

---

## OPEN QUESTIONS log (fill before implement)

| ID | Decision |
| --- | --- |
| OQ-1 Legacy whatsapp pay rows | |
| OQ-2 InstaPay hours N | |
| OQ-3 Cancel shipped/done | |
| OQ-4 Refund SLA / who | |
| OQ-5 Shipping fee model | |
| OQ-6 Return window / approver | |
| OQ-7 KPI numeric targets | |
| OQ-8 Rate-limit N | |
| OQ-9 Hard-block unpaid ship | |
| OQ-10 Second admin | |

---

## Decision

| Field | Value |
| --- | --- |
| Date | |
| Owner | |
| Absolute blockers | Pass / Fail |
| Soft launch | **GO** / **NO-GO** |
| Open Essential workarounds | |
| OQ answers attached | Y/N |
| First public channel | |
| Rollback | Pause ads; unavailable copy |

---

## Implementation order after approval

1. Answer OQs needed for M0/M1.  
2. **M0** — A* features.  
3. Re-run A + E1–E2, E6–E7, E11.  
4. **M1** — B* features.  
5. Full E + B11 → Decision.  

**Do not implement application code until explicit approval.**
