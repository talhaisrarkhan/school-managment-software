# Business Requirements Document (BRD)

| | |
|---|---|
| Phase | 1: Requirements |
| Version | 1.0 |
| Date | 2026-12-09 |
| Status | Ready for sign-off |
| Related | [Charter](../00-idea/project-charter.md) · [SRS](SRS.md) · [Gap analysis](gap-analysis.md) |

## 1. Business goals

| ID | Goal |
|---|---|
| BG-1 | Give each school one system for students, fees, exams, staff and parents, usable from a phone. |
| BG-2 | Collect fees accurately: no double payments, no lost arrears, every reversal explained. |
| BG-3 | Let parents follow their child without visiting the school. |
| BG-4 | Bring schools admission leads through a public marketplace. |
| BG-5 | Keep each school's data private from every other school and from the public. |
| BG-6 | Follow Pakistani rules (CNIC/B-Form, board grading, EOBI, income tax, SLC on dues) and let schools update them without new code. |

## 2. Business processes covered

| ID | Process | Owner role | Today (without the system) | With Taleem360 |
|---|---|---|---|---|
| BP-01 | School joins the platform | School admin, superadmin | Not applicable | Online signup → superadmin approval → admin login and default fee heads |
| BP-02 | Admission enquiry to admission | Front office | Register and phone calls | Enquiry with follow-up date → admission form → admission number, parent found by CNIC, logins created |
| BP-03 | Daily attendance | Teacher | Paper register | Mark on phone; parents of absent students get one SMS |
| BP-04 | Exams and results | Principal, teachers | Spreadsheets | Date sheet → marks per subject → result with positions → publish → DMC printed and visible to parents |
| BP-05 | Monthly fees | Accountant | Handwritten challans | Generate challans (arrears, concessions, fines) → collect → receipt → defaulters → SMS reminders |
| BP-06 | Payment correction | Admin | Cutting entries in a register | Reverse a receipt with a reason; the reversal is logged and shown in reports |
| BP-07 | Payroll | Accountant | Spreadsheet | Generate payslips (attendance, leave, EOBI, tax) → pay → slip for staff |
| BP-08 | Staff leave | Staff, principal | Paper application | Apply online → approve/reject once → approved days marked as Leave |
| BP-09 | Library | Librarian | Register | Issue/return, fines worked out, fines billed on the next challan |
| BP-10 | Leaving the school | Front office | SLC typed by hand | SLC printed only when dues are clear (audited override) |
| BP-11 | Finding a school | Family | Word of mouth | Marketplace search by city and level, contact form |

## 3. High-level business requirements

| ID | Requirement | Priority (MoSCoW) | Goal |
|---|---|---|---|
| BR-01 | Schools register themselves; the platform approves, rejects, suspends or deletes them | Must | BG-4, BG-5 |
| BR-02 | Each user has one role, and sees only the screens and records that role allows | Must | BG-5 |
| BR-03 | Student records with Pakistani identity formats, parents linked by CNIC | Must | BG-1, BG-6 |
| BR-04 | Daily student and staff attendance with parent alerts | Must | BG-1, BG-3 |
| BR-05 | Exams, marks and results using board-specific grading scales that the school can edit | Must | BG-1, BG-6 |
| BR-06 | Monthly fee challans with arrears, concessions, late fine cap and bank consumer numbers | Must | BG-2, BG-6 |
| BR-07 | Payments can be recorded safely (no doubles) and reversed only by an admin, with a reason | Must | BG-2 |
| BR-08 | Payroll with EOBI and income tax from editable slabs | Should | BG-1, BG-6 |
| BR-09 | Parent/student portal | Must | BG-3 |
| BR-10 | Library, transport, hostel, inventory | Should | BG-1 |
| BR-11 | SMS to parents (simulated until a gateway is connected) | Should | BG-3 |
| BR-12 | Full audit trail of who changed what, when and from where | Must | BG-2, BG-5 |
| BR-13 | Backups the platform can restore from | Must | BG-5 |
| BR-14 | Works on low bandwidth and on Android/desktop | Should | BG-1 |
| BR-15 | Online fee payment (JazzCash, Easypaisa, Raast QR) | Could (roadmap) | BG-2 |
| BR-16 | Urdu interface | Could (roadmap) | BG-3 |

## 4. Constraints

- Hosting must start on free/entry tiers (Vercel, Render, Neon).
- No real payment or SMS credentials are stored in the code; each school brings its own when gateways are connected.
- Children's data is processed; the design follows the draft Pakistan Personal Data Protection Bill and PECA 2016 (see [security](../03-design/security.md)).

## 5. Assumptions

- One school is one tenant; multi-campus chains register each campus for now.
- Money is whole rupees (PKR); the academic session is configurable (April–March by default).
- Schools have at least one PC or phone with internet in the office.

## 6. Acceptance

The BRD is accepted when the sponsor signs it and every BR is traced to at least one SRS requirement ([traceability matrix](../05-testing/test-cases-and-traceability.md)).

| Role | Name | Signature | Date |
|---|---|---|---|
| Sponsor | | | |
| Pilot school representative | | | |
