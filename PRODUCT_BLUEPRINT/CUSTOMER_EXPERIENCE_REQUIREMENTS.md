# CUSTOMER_EXPERIENCE_REQUIREMENTS.md

Audience: **Shoppers** in Egypt buying handmade goods.  
**Pay:** COD or InstaPay. **Chat:** WhatsApp (not a payment method).

---

## Experience principles

1. **Honest catalog** — WPF-003, WPF-006, WPF-015.  
2. **Honest checkout** — WPF-002; cart kept on failure.  
3. **Recoverable receipt** — secure token primary (WPF-007).  
4. **Clear payment next step** — InstaPay deadline (WPF-008, WPF-009).  
5. **Human confirmation** — WhatsApp packet as **communication** (WPF-013).  

Do **not** add accounts, wishlist, reviews, or card checkout unless KPIs prove need (WPF-025, WPF-026).

---

## Journeys (target)

### J1 — Browse → cart → place order

| Step | Customer sees | Linked |
| --- | --- | --- |
| Shop | Active products only | WPF-006 |
| PDP | Real stock | WPF-003, WPF-015 |
| Cart | Qty clamped; removed lines | WPF-015 |
| Checkout | Egypt phone; **COD or InstaPay**; delivery or pickup; optional “Message us on WhatsApp” after place | WPF-004, WPF-027 |
| Result | Real order # + receipt link **or** error + cart kept | WPF-002, WPF-007 |

**Acceptance**

- [ ] No WhatsApp radio under payment methods  
- [ ] Invalid phone blocked clearly  
- [ ] Failed place never clears cart  
- [ ] Draft SKUs never appear  

### J2 — After order (thank-you + recovery)

| Step | Customer sees | Linked |
| --- | --- | --- |
| Thank-you | Order #, items, total, pay instructions, **receipt token link** | WPF-007 |
| InstaPay | Pay-by deadline | WPF-009 |
| COD | Pay on delivery/pickup expectation | WPF-008 |
| Lost tab | Open token link; optional phone+number form (rate-limited) | WPF-007 |
| Confirm | “Message shop on WhatsApp” with packet | WPF-013 |

**Acceptance**

- [ ] Token link works on other device  
- [ ] Guessing order id alone does not reveal receipt  
- [ ] Wrong phone+number fails generically; rate limited  
- [ ] WA message includes pay method as COD/InstaPay, not “WhatsApp pay”  

### J3 — Waiting for delivery / pickup

| Step | Customer sees | Linked |
| --- | --- | --- |
| Updates | Via staff WhatsApp | WPF-011, WPF-031 |
| Tracking | Text from staff when shipped | WPF-011 |
| Shipping expectations | Copy from settings (OQ-5) | WPF-029 |

Customer live tracking portal = **out of scope** for launch.

### J4 — Cancel / change / return

| Step | Expectation | Linked |
| --- | --- | --- |
| Request | WhatsApp / phone to shop | WPF-031 |
| Cancel before ship | Staff cancel → stock restored | WPF-001 |
| Paid InstaPay cancel | Owner refunds outside app; status tracked | WPF-030 |
| Return after delivery | Owner decision (OQ-6); logged | WPF-030, WPF-023 |

---

## Feature specs (customer-facing)

### WPF-007 — Secure receipt recovery

| Field | Content |
| --- | --- |
| **Description** | Primary unguessable receipt_token URL; secondary rate-limited phone+number |
| **Business problem** | Lost thank-you → distrust / support load |
| **User affected** | Shoppers |
| **Expected outcome** | Proof of purchase without enumeration |
| **Priority** | Essential |
| **Dependencies** | Token at place_order |
| **Database impact** | receipt_token unique |
| **Backend impact** | Token GET; throttled lookup |
| **Frontend impact** | `/order/r/[token]`; thank-you save link |
| **Acceptance criteria** | Valid token → summary; invalid → generic fail; no staff fields |
| **Testing** | Entropy; rate limit; no sequential idor |

### WPF-009 — Pay-by deadline UX

| Field | Content |
| --- | --- |
| **Description** | Show InstaPay deadline + cancel-if-unpaid copy |
| **Priority** | Essential |
| **Dependencies** | WPF-008, WPF-001; OQ-2 |
| **Acceptance criteria** | Deadline visible; after expiry lookup shows cancelled |
| **Testing** | Copy + post-job status |

### WPF-013 — WhatsApp from thank-you (channel)

| Field | Content |
| --- | --- |
| **Description** | Prefill chat with order packet; not a pay rail |
| **Priority** | Essential |
| **Acceptance criteria** | #, lines, total, **cod|instapay**, city/pickup |
| **Testing** | Snapshot |

### WPF-015 — Cart honesty

| Field | Content |
| --- | --- |
| **Priority** | Post-Launch |
| **Acceptance criteria** | Qty ≤ stock; removed SKU message |
| **Testing** | Hydrate depleted/deleted |

### WPF-019 — A11y basics

| Field | Content |
| --- | --- |
| **Priority** | Post-Launch |
| **Acceptance criteria** | Keyboard selects cod/instapay; filter announced |
| **Testing** | Manual a11y |

### WPF-031 — Support visibility

| Field | Content |
| --- | --- |
| **Description** | WhatsApp number + owner-provided hours text |
| **Priority** | Essential process |
| **Acceptance criteria** | Visible on thank-you/footer from settings |
| **Testing** | Copy present |

---

## Copy / language (launch)

| Surface | Requirement |
| --- | --- |
| Payment options | COD, InstaPay only |
| Checkout errors | Plain language; Egypt phone example |
| Empty catalog | Unavailable — never seed |
| InstaPay | Transfer instructions + deadline |
| COD | Pay on delivery / pickup |
| Support | Channel + hours (owner text) |

---

## Explicitly not required for CX (now)

- Customer login / order history account  
- Live courier map  
- In-app chat product  
- Reviews / loyalty  
- Abandoned-cart email automation  

---

## Soft-launch CX success

| Signal | Target |
| --- | --- |
| Lost-order support after WPF-007 | Near zero |
| Checkout success missing from DB | Zero |
| Vague WA “I ordered something” | Near zero (WPF-013) |
| Customer thinks WhatsApp = payment | Zero (copy + WPF-027) |
