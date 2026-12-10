# Glossary

| | |
|---|---|
| Phase | 1: Requirements |
| Version | 2.2 |
| Date | 2026-12-09 |

| Term | Meaning |
|---|---|
| **1Bill / Kuickpay** | Pakistani bill-payment networks. A challan's *consumer number* lets parents pay it through any bank app or agent. |
| **Arrears** | Unpaid balance from earlier challans, carried into the next one. |
| **Audit log** | Record of every create, update and delete: who, when, IP, and what changed. |
| **B-Form** | NADRA child registration certificate; its number has the CNIC format. |
| **BISE** | Board of Intermediate and Secondary Education (provincial exam boards). |
| **Challan** | Fee voucher (invoice) printed in three parts: bank, school, parent. |
| **CNIC** | Computerised National Identity Card number, `#####-#######-#`. |
| **Concession** | A discount on fees for a reason (sibling, Hafiz-e-Quran, staff child, orphan, merit, need-based, sports). |
| **DMC** | Detailed Marks Certificate: the printed result card. |
| **Defaulter** | Student with an overdue amount (past the due date, or arrears). |
| **EOBI** | Employees' Old-Age Benefits Institution; employee share deducted in payroll. |
| **HEC** | Higher Education Commission; GPA grading for BS classes. |
| **IBCC** | Inter Boards Coordination Commission; the 2026 scheme uses a 40% pass mark. |
| **Idempotency key** | A random value the client sends with a payment so a retry is recognised and not recorded twice. |
| **Management** | The `admin` and `principal` roles together. |
| **Marketplace** | Public directory of approved schools. |
| **PDP Bill** | Pakistan's draft Personal Data Protection Bill (not yet law as of December 2026). |
| **PECA** | Prevention of Electronic Crimes Act 2016. |
| **PGlite** | Embedded PostgreSQL used when no `DATABASE_URL` is set (single computer, tests). |
| **Raast** | State Bank of Pakistan's instant payment system; Raast QR is a planned challan feature. |
| **Readiness / liveness** | `health/ready` (database reachable) vs `health` (process up). |
| **Receipt number** | Per-school sequence (`RCP-000123`) for payments; never reused, even after a reversal. |
| **Resource** | A simple module defined once in `resource.definitions.ts` and served by the generic `/api/r/{resource}` routes. |
| **Reversal** | Undoing a recorded payment with a reason; kept in `fee_payment_reversals`. |
| **Row scope** | Server-side filter that limits which rows a role sees (e.g. teacher → own sections). |
| **SLC** | School Leaving Certificate. |
| **Superadmin** | Platform operator who approves schools; cannot read school records. |
| **Tenant** | One school; isolated by `school_id`. |
| **Token version (`tv`)** | Counter on each user; tokens carrying an older version are refused, which ends sessions. |
