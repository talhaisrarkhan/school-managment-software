# Product Roadmap

| | |
|---|---|
| Phase | 7: Maintenance |
| Version | 2.2 |
| Date | 2026-12-09 |

Ordered by value to schools and the risk they remove. Estimates from the [WBS](../02-planning/wbs-and-estimates.md).

| ID | Item | Why | Requirement | Estimate | Target |
|---|---|---|---|---|---|
| R1 | Payment gateways (JazzCash, Easypaisa, 1Bill/Kuickpay callbacks) and Raast QR on challans | Parents pay from phones; automatic reconciliation | FEE-014 | 12.7 PD + contracts | 2027-Q1 |
| R2 | Live SMS gateway, then WhatsApp Business messages | Attendance and fee alerts actually reach parents | COM-004 | 3.3 PD + contract | 2027-02 |
| R3 | Push notifications in the apps | Free alerts instead of paid SMS | COM-005 | 5 PD | 2027-Q2 |
| R4 | Online admission form on the school's marketplace page | Leads straight into enquiries | ADM-009 | 3.2 PD | 2027-03 |
| R5 | Offline attendance in the app with later sync | Classrooms with poor signal | ATT-006 | 8 PD | 2027-Q2 |
| R6 | Urdu interface | Parents and staff who prefer Urdu | NFR-UX-05 | 8.2 PD | 2027-Q2 |
| R7 | Two-factor sign-in for admin and superadmin | Stolen passwords | AUTH-010 | 3.2 PD | 2027-03 |
| R8 | Data export per family and retention rules | Likely PDP duties; parent requests | SEC-PRIV-01 | 4 PD | Before PDP takes effect |
| R9 | Content-Security-Policy and cookie-based session | Reduce XSS impact | — | 3 PD | 2027-Q1 |
| R10 | Shared store for rate limits and lockouts | Run more than one API instance | — | 2 PD | Before scaling out |
| R11 | BS semester / credit-hour engine with CGPA transcripts | Colleges with BS programmes | — | 15 PD | 2027-H2 |
| R12 | Multi-campus per school, BISE registration export, question-paper generator, early-warning alerts | Differentiators from the survey | — | — | Later |

Changes to this list go through the [decision log](../02-planning/decision-log.md).
