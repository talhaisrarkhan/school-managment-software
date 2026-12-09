# ADR-0007: Payment idempotency, receipt counter and reversals

| | |
|---|---|
| Status | Accepted |
| Date | 2026-12-09 |

## Context
Cashiers on slow connections press Save twice; two cashiers can take payments at the same moment; mistakes were fixed by editing data.
## Decision
- Clients send `Idempotency-Key` with each payment. The API stores the key, scope (`pay:{invoiceId}`) and response for 7 days. A repeat returns the stored response with `replayed: true`; the same key on another challan is a 409.
- Receipt numbers come from `doc_counters` (upsert … RETURNING) inside the payment transaction, seeded from the highest number in payments and reversals.
- Payments are never edited. An admin reverses one with a reason; the row moves to `fee_payment_reversals`, the challan is recalculated, and the audit log records it. Reversed numbers are never reused.
## Consequences
+ No double payments, no duplicate receipts, a full trail for auditors. − One more table and header for clients to send (the web app does it).
