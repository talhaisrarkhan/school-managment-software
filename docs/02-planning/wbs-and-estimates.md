# Work Breakdown Structure and Estimates

| | |
|---|---|
| Phase | 2: Planning |
| Version | 1.0 |
| Date | 2026-12-09 |

Estimates are in person-days (PD) using three-point estimation: E = (O + 4M + P) / 6. "Done" means the [Definition of Done](../04-development/definition-of-done.md) is met.

| WBS | Work item | O | M | P | E (PD) | State |
|---|---|---|---|---|---|---|
| 1 | **Initiation and requirements** | | | | | |
| 1.1 | Market survey | 2 | 3 | 5 | 3.2 | Done |
| 1.2 | Charter, business case, stakeholders | 1 | 1.5 | 3 | 1.7 | Done |
| 1.3 | BRD, SRS, stories, use cases, RBAC | 3 | 5 | 8 | 5.2 | Done |
| 2 | **Design** | | | | | |
| 2.1 | Architecture, ADRs | 2 | 3 | 5 | 3.2 | Done |
| 2.2 | Database design | 2 | 3 | 5 | 3.2 | Done |
| 2.3 | API design + OpenAPI | 1 | 2 | 4 | 2.2 | Done |
| 2.4 | UI/UX, design system | 3 | 5 | 8 | 5.2 | Done |
| 2.5 | Security design (STRIDE) | 1 | 2 | 3 | 2.0 | Done |
| 3 | **Build: API** | | | | | |
| 3.1 | Core: config, DB layer, auth, guards, errors | 3 | 5 | 8 | 5.2 | Done |
| 3.2 | Platform: signup, approvals, marketplace, directory | 4 | 6 | 9 | 6.2 | Done |
| 3.3 | Generic resources (35 modules) | 4 | 6 | 10 | 6.3 | Done |
| 3.4 | Admissions, students, certificates | 3 | 4 | 6 | 4.2 | Done |
| 3.5 | Attendance | 2 | 3 | 4 | 3.0 | Done |
| 3.6 | Exams and grading | 3 | 5 | 7 | 5.0 | Done |
| 3.7 | Fees (challans, payments, idempotency, reversal) | 5 | 8 | 12 | 8.2 | Done |
| 3.8 | Payroll and leave | 3 | 4 | 6 | 4.2 | Done |
| 3.9 | Library, transport, hostel, communication, portal | 4 | 6 | 9 | 6.2 | Done |
| 4 | **Build: web and apps** | | | | | |
| 4.1 | App shell, auth, menu, theme | 3 | 4 | 6 | 4.2 | Done |
| 4.2 | Screens per module | 10 | 15 | 22 | 15.3 | Done |
| 4.3 | Print templates (challan, receipt, DMC, slips, certificates) | 3 | 4 | 6 | 4.2 | Done |
| 4.4 | Flutter wrapper + release workflow | 3 | 5 | 8 | 5.2 | Done |
| 5 | **Quality** | | | | | |
| 5.1 | E2E suites (platform, workflows, security, flows, directory, Postgres) | 6 | 9 | 14 | 9.3 | Done |
| 5.2 | Pilot UAT | 5 | 8 | 12 | 8.2 | Planned |
| 6 | **Deployment and operations** | | | | | |
| 6.1 | CI/CD, Render, Vercel, Neon | 2 | 3 | 5 | 3.2 | Done |
| 6.2 | Monitoring and alerting setup | 1 | 2 | 3 | 2.0 | Planned |
| 7 | **Handover** | | | | | |
| 7.1 | Manuals, admin guide, training | 3 | 4 | 6 | 4.2 | Docs done, training planned |
| 8 | **Roadmap (next release)** | | | | | |
| 8.1 | SMS gateway | 2 | 3 | 6 | 3.3 | Planned |
| 8.2 | Payment gateways + Raast QR | 8 | 12 | 20 | 12.7 | Planned |
| 8.3 | Two-factor sign-in | 2 | 3 | 5 | 3.2 | Planned |
| 8.4 | Online admission form | 2 | 3 | 5 | 3.2 | Planned |
| 8.5 | Urdu interface | 5 | 8 | 12 | 8.2 | Planned |

**Totals:** delivered release ≈ 125 PD; next release ≈ 31 PD (excluding UAT and training).
