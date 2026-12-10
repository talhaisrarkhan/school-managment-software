# Project Charter: Taleem360

| | |
|---|---|
| Phase | 0: Idea and initiation |
| Version | 1.0 |
| Date | 2026-12-09 |
| Status | Ready for sign-off |
| Owner | Product owner (repository owner) |

## 1. Purpose

Pakistani schools, colleges and academies still run admissions, fees and results on registers, spreadsheets and desktop programs that only work on one office PC. Families also have no trustworthy place to compare schools in their city.

Taleem360 solves both problems with one product:

1. **A public marketplace** where families find verified schools by city, level and fee, and contact them.
2. **A management system per school**: admissions, attendance, exams, fees, payroll, library, transport, hostel and a parent/student portal. Each school's data is isolated from every other school's.

## 2. Objectives (SMART)

| # | Objective | Measure | Target |
|---|---|---|---|
| O1 | A school can start using the system the day it is approved | Time from signup to first challan printed | Under 1 working day |
| O2 | Fee collection is accurate | Payments recorded twice, or receipts with a duplicate number | Zero (enforced by idempotency keys and a per-school counter) |
| O3 | Parents see their child's data without visiting the school | Portal covers attendance, results, fees, homework, timetable, date sheet, library | All seven views live |
| O4 | One school can never see another school's data | Cross-tenant probe tests in CI | 100% pass on every commit |
| O5 | The product runs on free/low-cost hosting | Monthly hosting cost for the first 50 schools | Under USD 25 (Vercel + Render + Neon free/entry tiers) |
| O6 | Low-bandwidth friendly | Initial JS of a signed-in page | Under 200 KB gzipped |

## 3. Scope

**In scope (release 2.x):**
- Public marketplace, school signup and superadmin approval.
- Every campus module listed in the [BRD](../01-requirements/BRD.md).
- Web app (Next.js), installable PWA, and Flutter desktop/Android wrapper.
- Pakistan rules: CNIC/B-Form, Kuickpay/1Bill consumer numbers, IBCC/BISE/HEC grading, EOBI, income-tax slabs, SLC blocked on dues.

**Out of scope (see the [roadmap](../07-maintenance/roadmap.md)):**
- Live SMS/WhatsApp gateway and live payment gateway callbacks (code is ready to plug in; needs each school's contracts).
- Raast QR settlement, BS semester/credit-hour engine, multi-campus per school, native iOS app.

## 4. Stakeholders

See the [stakeholder register](stakeholder-register.md). Main groups: platform owner, superadmin, school management, school staff, parents and students, and families browsing the marketplace.

## 5. High-level timeline

| Milestone | Date | State |
|---|---|---|
| M0 Market survey and blueprint | 2026-12-04 | Done |
| M1 First working release (Express + Vite) | 2026-12-04 | Done, moved to `legacy/` |
| M2 Rewrite on NestJS + Next.js, multi-tenant marketplace | 2026-12-06 | Done |
| M3 Flow fixes, security hardening, full documentation (v2.2) | 2026-12-09 | This release |
| M4 Pilot with 3 schools (UAT) | 2027-01 | Planned |
| M5 SMS and payment gateway integration | 2027-Q1 | Planned |

Details: [timeline and milestones](../02-planning/timeline-and-milestones.md).

## 6. Budget (indicative)

| Item | Cost |
|---|---|
| Hosting (Vercel Hobby/Pro, Render free/starter, Neon free/launch) | USD 0–25 a month at pilot size |
| Domain and email | About USD 20 a year |
| SMS (when connected) | Paid by each school per message through its own gateway account |
| Development | Owner's team; estimates in the [WBS](../02-planning/wbs-and-estimates.md) |

## 7. Main risks

Data leak between schools, wrong fee figures, gateway contracts taking long, low adoption by teachers, and free-tier hosting limits. All are tracked in the [risk register](../02-planning/risk-register.md).

## 8. Success criteria

- Pilot schools run a full month of fees, attendance and one exam without falling back to paper.
- No P1 incident (data leak or lost payment) during the pilot.
- UAT signed off by each pilot school ([UAT sign-off](../05-testing/uat-signoff.md)).

## 9. Approval

| Role | Name | Signature | Date |
|---|---|---|---|
| Sponsor / product owner | | | |
| Technical lead | | | |
