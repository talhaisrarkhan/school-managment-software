# User Stories and Acceptance Criteria

| | |
|---|---|
| Phase | 1: Requirements |
| Version | 2.2 |
| Date | 2026-12-09 |

Format: *As a … I want … so that …*, with acceptance criteria in Given/When/Then. The requirement ID links each story to the [SRS](SRS.md) and to its test in the [traceability matrix](../05-testing/test-cases-and-traceability.md).

## Epic E1: Joining the platform

**US-01 (PLT-004, PLT-005).** As a school owner I want to register online so that I can start without a sales visit.
- Given I submit the signup form with valid details, when I try to sign in before approval, then I see that my school is awaiting approval.
- Given the superadmin approves my school, when I sign in, then I reach my dashboard and default fee heads exist.
- Given the superadmin rejects my school with a reason, when I sign in, then I see the reason.

**US-02 (PLT-001, PLT-003).** As a parent looking for a school I want to filter by city and level and send an enquiry so that I can compare options.
- Given approved schools in Abbottabad, when I filter by Abbottabad, then only those schools are listed, with no private fields.
- Given I send an enquiry to School A, when School B's admin opens enquiries, then mine is not there.

## Epic E2: Accounts and security

**US-03 (AUTH-006).** As an admin I want weak passwords refused so that accounts are hard to guess.
- Given a password "abcdefgh" (no digit), when I save it anywhere (signup, change, reset, new user), then I get "At least 8 characters, with a letter and a number".
- Given a password containing my username, when I save it, then it is refused.

**US-04 (AUTH-007).** As a user I want a password change to sign out my other devices so that a lost phone is no longer signed in.
- Given I am signed in on two devices, when I change my password on device 1, then device 2 gets 401 on its next request and device 1 keeps working with the new token.

**US-05 (AUTH-008).** As a user I want "sign out everywhere" so that I can end every session after sharing a computer.
- Given two sessions, when I press *Sign out everywhere* and confirm, then both tokens are refused.

**US-06 (AUTH-009).** As an admin I want resetting or deactivating a login to take effect at once so that a departing employee cannot keep using the app.
- Given a teacher is signed in, when I deactivate them or reset their password, then their next request gets 401.

**US-07 (SEC-AUD-01).** As a school owner I want to see what was changed, by whom and from where so that I can investigate mistakes or fraud.
- Given an accountant changes a fee amount from 3000 to 2500, when I open the audit log, then the entry shows the field, 3000 → 2500, the user, time and IP.
- Given a record is deleted, then the audit entry contains the record as it was.

## Epic E3: Students and academics

**US-08 (ADM-005).** As a principal I want sections not to exceed capacity so that classrooms are not overfilled.
- Given section 5-A has capacity 2 and 2 active students, when the front office admits a third, then it is refused with the section name and capacity.
- Given the same section, when I promote two students into it, then the promotion is refused and nobody is moved.

**US-09 (EXM-004).** As a teacher I want to see only my subjects in marks entry so that I cannot enter marks for another teacher's subject by mistake.
- Given I teach Maths in 6-A, when I open marks entry for 6-A, then only Maths is offered, and saving English is refused (403).

**US-10 (ATT-004).** As a parent I want one absence SMS per day so that I am not spammed when the teacher corrects the sheet.
- Given my child was saved as Absent today, when the teacher re-saves the sheet, then no second SMS is sent.

## Epic E4: Fees

**US-11 (FEE-012).** As a cashier I want a retried payment not to be recorded twice so that the books balance even on a bad connection.
- Given I record Rs 1,000 with key K, when the request is sent again with key K, then the same receipt number is returned with `replayed: true` and the challan shows Rs 1,000 paid.
- Given key K was used for challan 1, when it is sent for challan 2, then I get 409.

**US-12 (FEE-013).** As a school owner I want only admins to reverse payments, with a reason, so that cashiers cannot hide collections.
- Given an accountant, when they try to reverse a receipt, then 403.
- Given an admin reverses receipt R with reason "Cheque bounced", then the challan balance goes back up, the status is recalculated, the reversal appears on the challan and in the collection report, and the next payment gets a new receipt number (never R).

**US-13 (LIB-005).** As an accountant I want library fines on the challan so that they are actually collected.
- Given a returned-late book with an Rs 50 fine, when challans are generated, then the student's challan has "Library fine (1 book)" Rs 50, and the next month's challan does not repeat it.
- Given the setting "At the library desk", then no fine item is added.

## Epic E5: Staff

**US-14 (HR-006).** As a teacher I want approved leave to count as Leave so that my pay is not cut for it.
- Given my leave for Mon–Wed is approved, then staff attendance shows L for those days, and the request cannot be reviewed again.

**US-15 (LIB-006).** As a librarian I want issuing to a student who has left to be refused so that books are not lost.
- Given a student with status Left, when I issue a book to them, then it is refused.

## Epic E6: Operations

**US-16 (NFR-OPS-02).** As the platform operator I want a readiness check so that the host only sends traffic when the database answers.
- Given the database is down, when the host calls `/api/health/ready`, then it gets 503.

**US-17 (NFR-OPS-03).** As support staff I want a request id on every response so that I can find a user's error in the logs.
- Given a user reports an error and the id from the response, when I search the logs, then the error line carries that id.
