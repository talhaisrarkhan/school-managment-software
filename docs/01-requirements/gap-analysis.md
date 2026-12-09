# Gap Analysis: Features and Flows

| | |
|---|---|
| Phase | 1: Requirements |
| Version | 2.2 |
| Date | 2026-12-09 |
| Method | Code review of every module + comparison with Pakistani and international school ERPs + OWASP and privacy guidance |

This document records what was missing or wrong in release 2.1, what release 2.2 fixed, and what is left for the roadmap.

## 1. Flows that were wrong (fixed in 2.2)

| # | Module | What was wrong | Effect | Fix | Requirement / test |
|---|---|---|---|---|---|
| F1 | Exams | The subject list for marks entry filtered with an `async` callback, which always returns a (truthy) promise | Teachers were offered every subject of a section and could save marks for subjects they do not teach | Filter after `Promise.all` | EXM-004 |
| F2 | Attendance | Absence SMS was sent for every absent student on every save | Parents got repeat texts whenever a teacher corrected the sheet; SMS cost doubled | Text only students whose saved status was not already Absent | ATT-004 |
| F3 | HR / payroll | Approving staff leave did not touch staff attendance | Payroll counted approved leave as unpaid absence | Approved staff leave writes L for each day except Sundays | HR-006 |
| F4 | HR | A leave request could be approved/rejected again | Status and attendance could flip after payroll | Only Pending requests can be reviewed | HR-006 |
| F5 | Library | Fines were worked out but never billed | Lost revenue; no way to collect | Fines are added once to the next challan (setting), released when a challan is cancelled | LIB-005 |
| F6 | Library | Books could be issued to students who had left | Books lost | Only Active / On Leave borrowers | LIB-006 |
| F7 | Students | Admission and promotion ignored section capacity | Over-full sections | Capacity check (default 40) on admission, promotion and moving a student | ADM-005 |
| F8 | Fees | A double-click or retry recorded a payment twice | Books did not balance | `Idempotency-Key`, stored 7 days | FEE-012 |
| F9 | Fees | Receipt numbers were taken as `MAX()+1` | Two cashiers at once could get the same number | Per-school counter row (`doc_counters`), seeded from existing payments and reversals | FEE-012 |
| F10 | Fees | No way to undo a wrong payment | Staff edited the database or left errors | Admin-only reversal with reason and log | FEE-013 |
| F11 | Fees | Payments could be dated in the future | Reports wrong | Refused | FEE-011 |
| F12 | Auth | Password change/reset, deactivation or role change left old tokens valid for up to 12 h | A fired employee or stolen phone stayed signed in | Token version claim (`tv`) checked on every request | AUTH-007..009 |
| F13 | Auth | 6-character passwords with no other rule | Easy to guess | 8+ with letter and digit, not containing the username; stronger generated passwords | AUTH-006 |
| F14 | Audit | Updates recorded only field names; deletes recorded nothing of the row; no IP | Could not investigate changes | Old/new values (secrets masked), deleted row, client IP | SEC-AUD-01 |
| F15 | Ops | No readiness check, no request id, no API contract | Hard to run and support | `/health/ready`, `X-Request-Id`, OpenAPI 3.1 at `/api/docs/openapi.yaml` with a coverage test | NFR-OPS-02/03 |

## 2. Feature comparison with the market

Features offered by Pakistani products (eSchool, StudentCare, OpenEduCat's Pakistan offering) and by international ERPs (Extramarks, IITMS and similar).

| Feature | Common in market | Taleem360 2.2 | Action |
|---|---|---|---|
| Fee challan with bank/1Bill consumer number | Yes | ✅ | — |
| Defaulter list + SMS reminders | Yes | ✅ | — |
| Payment reversal / refund log | Yes | ✅ (added in 2.2) | — |
| Online payment (JazzCash, Easypaisa, card) | Yes | Methods recorded, no live gateway | Roadmap R1 |
| Raast QR on challan | Emerging | ⏳ | Roadmap R1 |
| SMS / WhatsApp alerts | Yes | Simulated + logged | Roadmap R2 (needs gateway contract) |
| Parent mobile app | Yes | PWA + Android/desktop app | Push notifications: roadmap R3 |
| Online admission form | Yes | Marketplace enquiry only | Roadmap R4 |
| Offline attendance | Some | ⏳ | Roadmap R5 |
| Urdu interface | Some | Urdu on prints and SMS only | Roadmap R6 |
| Board-specific grading (BISE/IBCC/HEC) | Pakistani products | ✅ editable | — |
| EOBI and income-tax payroll | Pakistani products | ✅ | — |
| SLC blocked on dues | Pakistani products | ✅ with audited override | — |
| Two-factor sign-in | Larger ERPs | ⏳ | Roadmap R7 |
| Audit trail with old/new values | Larger ERPs | ✅ (2.2) | — |
| Library fines on fee challan | Some | ✅ (2.2) | — |
| Transport GPS tracking | Some | ⏳ | Later (hardware dependency) |
| LMS / online classes | Some | Homework diary only | Out of scope |
| Public school marketplace | Rare | ✅ | Differentiator |

## 3. Security and privacy review

| Area | Guidance | Finding | Status |
|---|---|---|---|
| Session after password change | OWASP ASVS 4.0.3 V3.3.3: offer to end other sessions after a password change; OWASP JWT guidance: a deny-list or versioning is needed for revocation | Tokens could not be revoked | Fixed (token version) |
| Password policy | ASVS V2.1: length over complexity, block weak passwords | 6 characters | Raised to 8 + letter/digit; longer passphrases allowed up to 200 |
| Brute force | ASVS V2.2 | Lockout after 8 failures + rate limits | Already in place |
| Audit | ASVS V7: log security events with enough detail | Missing values and IP | Fixed |
| Children's data | Pakistan PDP Bill (draft) proposes stricter handling of children's data and parental consent; PECA 2016 covers unauthorised access | Data is scoped per role and tenant; no export for parents yet | Data-subject export and retention policy: roadmap R8 |
| Backups | — | Superadmin-only, contains every school | Documented in runbook; keep private |

## 4. Remaining gaps (accepted for now)

Listed with owners and dates in the [roadmap](../07-maintenance/roadmap.md) and risks in the [risk register](../02-planning/risk-register.md).

## 5. Sources

- [OWASP ASVS 4.0.3, V3 Session Management](https://github.com/OWASP/ASVS/tree/v4.0.3/4.0/en)
- [OWASP Cheat Sheet Series: JSON Web Token](https://cheatsheetseries.owasp.org/)
- [Chambers Practice Guides: Data Protection & Privacy 2026, Pakistan](https://practiceguides.chambers.com/)
- [The Express Tribune: Personal Data Protection Bill coverage](https://tribune.com.pk/)
- [eSchool (Pakistan)](https://eschool.pk/) · [StudentCare (Pakistan)](https://studentcare.pk/) · [OpenEduCat](https://openeducat.org/)
- [Extramarks school ERP](https://www.extramarks.com/) · [IITMS ERP](https://www.iitms.co.in/)
- Earlier survey: [01-Market-Survey.md](../01-Market-Survey.md)
