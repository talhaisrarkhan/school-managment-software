# Stakeholder Register

| | |
|---|---|
| Phase | 0: Idea and initiation |
| Version | 1.0 |
| Date | 2026-12-09 |

| ID | Stakeholder | Role in the system | Interest | Influence | Main needs | How we engage |
|---|---|---|---|---|---|---|
| SH-01 | Platform owner / sponsor | Funds and owns the product | High | High | Revenue, reputation, low running cost | Milestone reviews, sign-off of each phase |
| SH-02 | Platform superadmin | `superadmin` | High | High | Approve schools, see platform health, backups | Admin guide, on-call runbook |
| SH-03 | School owner / administrator | `admin` | High | High | Fees collected on time, accurate records, control of logins | Onboarding call, user manual, UAT |
| SH-04 | Principal | `principal` | High | Medium | Attendance, results, leave approvals, reports | User manual, UAT |
| SH-05 | Teachers | `teacher` | Medium | Medium | Quick attendance and marks entry on a phone | Short training, feedback form |
| SH-06 | Accountant / cashier | `accountant` | High | Medium | Challans, collection, receipts, payroll | Hands-on training on fees module |
| SH-07 | Front office | `receptionist` | Medium | Low | Enquiries, admissions, certificates, SMS | Training |
| SH-08 | Librarian, transport manager, hostel warden | `librarian`, `transport`, `warden` | Low | Low | Their own module only | Training |
| SH-09 | Parents | `parent` | High | Medium | See attendance, results and dues; pay; contact school | Portal help page, SMS |
| SH-10 | Students | `student` | Medium | Low | Timetable, homework, results | Portal |
| SH-11 | Families browsing the marketplace | Anonymous visitor | Medium | Medium | Find and compare schools, contact them | Public pages |
| SH-12 | Boards and regulators (BISE, IBCC, HEC, provincial education departments) | External | Low | High | Correct grading rules, SLC rules | Rules kept as editable data |
| SH-13 | Banks, 1Bill/Kuickpay, JazzCash, Easypaisa | External integrators | Medium | Medium | Correct consumer numbers and reconciliation | Integration agreement (roadmap) |
| SH-14 | SMS gateway providers | External integrator | Low | Medium | API usage within their terms | Integration agreement (roadmap) |
| SH-15 | Hosting providers (Vercel, Render, Neon, GitHub) | Infrastructure | Low | High | Usage within plan limits | Monitoring, plan upgrades |
| SH-16 | Development team | Builds and maintains | High | High | Clear requirements, tests, docs | This documentation set |

## Power / interest grid

| | Low interest | High interest |
|---|---|---|
| **High influence** | SH-12, SH-15: keep satisfied | SH-01, SH-02, SH-03, SH-16: manage closely |
| **Low influence** | SH-08, SH-14: monitor | SH-04–SH-07, SH-09–SH-11, SH-13: keep informed |
