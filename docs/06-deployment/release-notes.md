# Release Notes

## Taleem360 2.2 (2026-12-09)

### For school staff

**Fees**
- Saving a payment twice (double-click or a dropped connection) now records it only once.
- Two cashiers taking money on the same challan at the same moment can no longer take more than the balance.
- Admins can **reverse a payment** with a reason (for example a bounced cheque). The challan goes back to unpaid or partly paid, and the reversal shows on the challan and in the collection report under "Reversed payments". Receipt numbers are never reused.
- Payments cannot be dated in the future.
- **Library fines** now appear on the student's next fee challan as "Library fine". A school that collects fines at the library desk can switch this off in *Settings → Library fines → Collect library fines*.

**Students and academics**
- Admission, promotion and moving a student are refused when the section is full. Raise the capacity in *Sections* if needed.
- In marks entry, teachers now see only the subjects they teach.
- Correcting an attendance sheet no longer sends a second absence SMS to the same parents.
- Books can only be issued to students and staff who are Active or On Leave.

**Staff**
- Approved staff leave is marked as Leave in staff attendance, so payroll does not deduct those days.
- A leave request can be approved or rejected only once.

**Accounts and security**
- Passwords now need at least 8 characters with a letter and a number. Existing passwords keep working until they are changed.
- Changing your password signs you out on your other devices.
- New **Sign out everywhere** button on *My account*.
- When an admin resets a password, deactivates a user or changes their role, that user is signed out at once.
- The audit log now shows old and new values, the deleted record, and the IP address.

### For the platform team
- `GET /api/health/ready` checks the database (503 if down).
- Every response has an `X-Request-Id` header; errors are logged with it.
- OpenAPI 3.1 contract at `/api/docs/openapi.yaml`; a test keeps it in step with the routes.
- Database: new tables `doc_counters`, `idempotency_keys`, `fee_payment_reversals`; new columns `users.token_version`, `audit_log.ip`, `book_issues.invoice_id`. Applied automatically at start.
- Full documentation set in `docs/` (phases 0–7).

### Upgrade notes
No manual steps. Deploy the API and web as usual; the schema updates itself. Users stay signed in (existing tokens carry no version and are treated as version 0).

## Taleem360 2.1 (2026-12-06)
NestJS API and Next.js web app replace the first Express/Vite version; multi-school marketplace with superadmin approval; PostgreSQL (Neon) with a one-time import from SQLite; Flutter desktop and Android app.
