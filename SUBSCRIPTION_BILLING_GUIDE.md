# Sentinel AI Enterprise Subscription & Billing Guide

## 1. Overview
Sentinel AI operates a multi-tier SaaS commercial model with automated GST tax compliance for the Indian jurisdiction and international enterprise billing.

---

## 2. Subscription Plan Catalogue

| Plan Code | Display Name | Base Price (INR) | Active Assessments | Monthly Invites | AI Question Quota | Target Customer |
|:---|:---|:---:|:---:|:---:|:---:|:---|
| `STARTER` | Starter Tier | ₹9,999 / mo | 3 | 50 | 100 Qs | Early-stage Startups, Small Boutiques |
| `PRO` | Pro Enterprise | ₹29,999 / mo | 20 | 500 | 1,000 Qs | Mid-size Enterprises, Growing Colleges |
| `ENTERPRISE` | Enterprise Custom | ₹89,999 / mo | 100 | 5,000 | 10,000 Qs | Major IT Conglomerates, Large Universities |
| `INTERNAL_UNLIMITED` | Heal Bharat Dedicated HQ | ₹0 | Unlimited | Unlimited | Unlimited | Platform Owner Internal Operations |

---

## 3. GST (Goods & Services Tax) Invoicing Policy
- **Tax Rate**: 18% GST (9% CGST + 9% SGST for intra-state or 18% IGST for inter-state) applied to all commercial transactions within India.
- **Formula**:
  $$\text{Base Amount} \times 0.18 = \text{GST Amount}$$
  $$\text{Total Payable} = \text{Base Amount} + \text{GST Amount}$$
- **Example (Pro Tier)**:
  - Base Subscription: ₹29,999.00
  - GST @ 18%: ₹5,399.82 (Rounded to ₹5,400.00)
  - Total Invoice: ₹35,399.00

---

## 4. Invoice Lifecycle & Settlement
```
[ SUBSCRIPTION DUE ] --> [ INVOICE ISSUED ] --> [ PAYMENT GATEWAY / MANUAL ] --> [ STATUS: PAID ]
                                |
                                v (If payment fails / overdue > 7 days)
                       [ GRACE PERIOD (7 Days) ] --> [ TENANT SUSPENDED ]
```

### Manual Settlement Workflow
For organizations paying via corporate NEFT/RTGS bank transfers or purchase orders:
1. Navigate to `/platform-admin` -> **Billing & Finance**.
2. Locate the outstanding invoice in the invoice table.
3. Click **Mark Paid**.
4. Enter payment method (`BANK_TRANSFER` or `CHEQUE`) and reference number (e.g., `UTR_9823471029`).
5. Confirm transaction. The organization's subscription status immediately reconciles to `ACTIVE`.

### Refund & Reversal Procedures
1. Finance Administrators can issue partial or full credit note refunds directly from the billing interface.
2. Every refund action records an immutable audit log entry detailing the reason, refunded amount, and authorizing Finance Administrator ID.
