# Test Cases and Traceability Matrix

| | |
|---|---|
| Phase | 5: Testing |
| Version | 2.2 |
| Date | 2026-12-09 |

Each row links a requirement to the business requirement it serves and the test that proves it. Test files are in `apps/api/test/` unless shown otherwise. "Manual" refers to the checks in the [test plan](test-plan.md#3-manual-checks-before-release).

## 1. Business → software requirements

| BR | SRS requirements |
|---|---|
| BR-01 | PLT-004, PLT-005, PLT-006, PLT-007 |
| BR-02 | AUTH-001..009, SEC-RBAC-01, SEC-TEN-01 |
| BR-03 | ADM-001..008 |
| BR-04 | ATT-001..005, HR-002 |
| BR-05 | EXM-001..006 |
| BR-06 | FEE-001..011 |
| BR-07 | FEE-012, FEE-013 |
| BR-08 | HR-003..006 |
| BR-09 | PRT-001, PRT-002 |
| BR-10 | LIB-001..006, TRN-001, HST-001, ACC-001, ACC-002 |
| BR-11 | COM-001..003 |
| BR-12 | SEC-AUD-01 |
| BR-13 | PLT-008, NFR-OPS-05 |
| BR-14 | NFR-PERF-04, NFR-UX-01 |
| BR-15, BR-16 | FEE-014, NFR-UX-05 (planned) |

## 2. Software requirements → tests

| Requirement | Test (file: name) | Type |
|---|---|---|
| PLT-001, PLT-002 | platform: "lists approved schools city-wise without private fields"; directory: "public output carries no admin or login fields" | Auto |
| PLT-003 | platform: "visitors can contact a school; only that school sees the inquiry", "contact form input is validated"; directory: "the Taleem360 contact form is refused for an unclaimed listing…" | Auto |
| PLT-004 | platform: "a pending registration is not public and cannot sign in", "duplicate admin usernames are rejected" | Auto |
| PLT-005 | platform: "superadmin approves; the school admin can then sign in", "a rejected registration cannot sign in and sees the reason", "suspending a school revokes its open sessions…", "deleting a school removes its users and data" | Auto |
| PLT-006 | platform: "superadmin cannot read school management data directly", "dashboard and reports return platform analytics"; workflows: "superadmin analytics count both schools" | Auto |
| PLT-007 | directory: all 8 tests | Auto |
| PLT-008 | platform: "only the superadmin can download the full database backup"; cloud-backup (3) | Auto |
| AUTH-001 | postgres: "old passwords still work and usernames stay case-insensitive" | Auto |
| AUTH-002 | security: "a school admin cannot create superadmins…"; resources hide `password_hash` (workflows: "meta lists the modules…") | Auto |
| AUTH-003 | security: "repeated wrong passwords lock the account for a while" | Auto |
| AUTH-004 | security: "every private route refuses requests without a token", "forged, expired-looking or malformed tokens are refused" | Auto |
| AUTH-005 | platform: "suspending a school revokes its open sessions…" | Auto |
| AUTH-006 | flows: "AUTH-006: weak passwords are refused everywhere a person chooses one" | Auto |
| AUTH-007 | flows: "AUTH-007: changing the password ends every other session…"; Manual M3 | Auto + manual |
| AUTH-008 | flows: "AUTH-008: \"sign out everywhere\" revokes every token of the user"; Manual M4 | Auto + manual |
| AUTH-009 | flows: "AUTH-009: an admin password reset or deactivation signs that user out at once" | Auto |
| ADM-001, ADM-002 | workflows: "admission creates student and parent logins" | Auto |
| ADM-003 | workflows: "a row can be created in each writable module…" (CNIC/mobile normalised on save) | Auto (partial) + manual |
| ADM-004 | workflows: "fee challans are generated and a payment is recorded" (concession applied) | Auto (partial) |
| ADM-005 | flows: "ADM-005: admission stops at the section capacity" | Auto |
| ADM-006 | flows: ADM-005 (promotion into a full section refused) | Auto |
| ADM-007 | workflows: "a certificate is issued" | Auto; SLC dues override manual |
| ADM-008 | workflows: "every read endpoint answers without a server error, for every role" (cards) | Auto (smoke) |
| ACD-001..003 | workflows: "a row can be created in each writable module, in both schools" | Auto |
| ATT-001, ATT-002, ATT-005 | workflows: "attendance is marked and reported" | Auto |
| ATT-003, ATT-004 | flows: "ATT-004: re-saving a sheet does not text the same parents again" | Auto |
| EXM-001..003, EXM-005, EXM-006 | workflows: "marks are entered and results are produced" | Auto |
| EXM-004 | flows: "EXM-004: a teacher is offered only the subjects they teach" | Auto |
| FEE-001..006, FEE-009 | workflows: "fee challans are generated and a payment is recorded" | Auto |
| FEE-007 | flows: FEE-013 test (next receipt follows the reversed one) | Auto |
| FEE-008 | workflows: "every read endpoint answers…" (defaulters) | Auto (smoke) |
| FEE-010 | flows: "LIB-005…" (cancel releases fines) | Auto |
| FEE-011 | flows: FEE-012 test (future date refused) | Auto |
| FEE-012 | flows: "FEE-012: a retried payment with the same Idempotency-Key is recorded once", "FEE-012: two cashiers paying the same challan at once…"; Manual M1 | Auto + manual |
| FEE-013 | flows: "FEE-013: only an admin can reverse a payment, with a reason; the number is never re-used"; Manual M2 | Auto + manual |
| ACC-001, ACC-002 | workflows: "a row can be created in each writable module…" | Auto |
| HR-001, HR-003, HR-004 | workflows: "payroll is generated, paid and a slip printed" | Auto |
| HR-005, HR-006 | flows: "HR-006: approving staff leave marks those days as Leave…"; workflows: "the parent sees only their own child…" (leave) | Auto |
| LIB-001..004 | workflows: "a library book is issued and returned" | Auto |
| LIB-005 | flows: "LIB-005: a lost-book fine is billed on the next challan, once"; Manual M7 | Auto + manual |
| LIB-006 | flows: "LIB-006: books are not issued to students who have left" | Auto |
| TRN-001, HST-001 | workflows: "a row can be created in each writable module…" | Auto (partial) |
| COM-001..003 | workflows: "every read endpoint answers…" | Auto (smoke) + manual |
| PRT-001, PRT-002 | workflows: "the parent sees only their own child in the portal", "a parent of school A cannot open another child" | Auto |
| RPT-001 | workflows: "school dashboards and reports load for school staff" | Auto |
| SET-001 | security: "a school admin cannot create superadmins or change their own role"; flows: AUTH-009 | Auto |
| SET-002 | Manual (Settings screen) | Manual |
| SET-003 | workflows: "meta lists the modules a school admin can manage" | Auto |
| SEC-TEN-01 | workflows: "school B cannot read, list, edit or delete any of school A rows", "every id-based endpoint refuses another school…"; platform: "school_id in the request body is ignored", "school B cannot point its records at school A rows" | Auto |
| SEC-RBAC-01 | security: "a teacher cannot use admin, finance or platform endpoints" | Auto |
| SEC-INP-01 | security: "injection-style query input never causes a server error…", "malformed JSON and oversized bodies get clean 4xx errors"; postgres: "a non-numeric value … is a 400" | Auto |
| SEC-OUT-01 | security: "stored text is returned as data, not markup", "unknown routes and wrong methods answer 404 without internals" | Auto |
| SEC-HDR-01 | security: "security headers are set…", "CORS only allows configured origins" | Auto |
| SEC-RATE-01 | security: lockout test; rate limits by configuration | Auto (partial) |
| SEC-AUD-01 | flows: "SEC-AUD-01: updates keep old and new values plus the client IP…" | Auto |
| NFR-OPS-01 | security: "public routes are the only ones reachable anonymously" | Auto |
| NFR-OPS-02 | flows: "NFR-OPS-02: readiness checks the database; the OpenAPI contract is served"; security: "documents every route, and only real routes…"; Manual M10 | Auto + manual |
| NFR-OPS-03 | flows: "NFR-OPS-03: every response carries a request id…" | Auto |
| NFR-OPS-04 | postgres: "a restart does not import again" (schema reapplied) | Auto |
| NFR-REL-01 | postgres: "a failed transaction leaves nothing behind; concurrent transactions both commit" | Auto |
| NFR-PERF-01..03 | Manual / monitoring | Manual |
| NFR-PERF-04 | `next build` output | Build |
| NFR-UX-01..04 | `apps/web/test/theme.test.mjs`, `menu.test.mjs`; Manual M6, M8 | Auto + manual |

## 3. Coverage summary

| | Count |
|---|---|
| Functional, security and operations requirements implemented (✅ in the SRS) | 90 |
| Of those, with no automated test at all (manual check only) | SET-002 and part of COM-001..003 |
| Covered only by a smoke test (endpoint answers for every role) | ADM-008, FEE-008, COM-001..003 |
| Quality targets (NFR-PERF, NFR-REL, NFR-UX, NFR-MNT) | 15, checked by build output, tests or monitoring |
| Planned (⏳), not yet testable | 9 |

Next steps to raise coverage: tests for SLC dues override (ADM-007), CNIC/mobile normalisation (ADM-003), defaulter rules (FEE-008), notices by audience (COM-001) and settings validation (SET-002).
