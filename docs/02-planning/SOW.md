# Statement of Work (SOW)

| | |
|---|---|
| Phase | 2: Planning |
| Version | 1.0 |
| Date | 2026-12-09 |

## 1. Purpose
Deliver Taleem360 release 2.x: the marketplace and campus management system described in the [BRD](../01-requirements/BRD.md) and [SRS](../01-requirements/SRS.md), hosted on Vercel, Render and Neon, and run a pilot with three schools.

## 2. Scope of work

| # | Work package | Deliverables |
|---|---|---|
| WP1 | Requirements and design | Phase 0–3 documents in `docs/` |
| WP2 | API | NestJS API, schema, OpenAPI spec, automated tests |
| WP3 | Web app | Next.js portal for every role, PWA |
| WP4 | Apps | Flutter wrapper for Windows, macOS, Linux, Android; release workflow |
| WP5 | Quality | Test strategy, plan, traceability; CI on every push |
| WP6 | Deployment | Environments, CI/CD, runbook, go-live checklist |
| WP7 | Pilot and handover | Training, UAT sign-off, user manual, admin guide, SLA |

## 3. Out of scope
Live SMS and payment gateway contracts, data entry of a school's historical records, hardware (biometric devices, GPS), native iOS app. See the [roadmap](../07-maintenance/roadmap.md).

## 4. Acceptance
Each work package is accepted when its documents are signed and the related tests in the [traceability matrix](../05-testing/test-cases-and-traceability.md) pass in CI. The pilot is accepted by the [UAT sign-off](../05-testing/uat-signoff.md).

## 5. Responsibilities
See the [RACI](raci-and-communication.md).

## 6. Assumptions
Pilot schools provide class lists, fee structures and staff lists in a spreadsheet; each has one trained admin.

## 7. Schedule and milestones
See [timeline and milestones](timeline-and-milestones.md).

## 8. Change control
Any change in scope follows the [change request template](../01-requirements/change-request-template.md).
