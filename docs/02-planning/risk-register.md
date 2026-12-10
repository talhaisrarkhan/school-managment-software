# Risk Register

| | |
|---|---|
| Phase | 2: Planning |
| Version | 1.0 |
| Date | 2026-12-09 |

Probability (P) and impact (I) on 1–5; score = P × I. Review at every milestone.

| ID | Risk | P | I | Score | Mitigation | Owner | Status |
|---|---|---|---|---|---|---|---|
| R-01 | One school sees another school's data | 1 | 5 | 5 | `school_id` on every query; body `school_id` ignored; cross-tenant probe tests on every id endpoint in CI | Tech lead | Mitigated |
| R-02 | Payment recorded twice or lost | 2 | 5 | 10 | Idempotency keys, per-school receipt counter, transactions, reversal log, audit | Tech lead | Mitigated (2.2) |
| R-03 | Stolen or shared login keeps working | 3 | 4 | 12 | Token versioning, sign-out-everywhere, lockout, stronger passwords; 2FA on roadmap | Tech lead | Partly mitigated |
| R-04 | Free-tier hosting sleeps or hits limits (Render spins down, Neon compute limits) | 4 | 3 | 12 | Move API to a paid instance before GA; readiness check; status page | Owner | Open |
| R-05 | Gateway contracts (SMS, 1Bill, JazzCash) take months | 4 | 3 | 12 | SMS simulated and logged; payment methods recorded manually; integration isolated | Owner | Open |
| R-06 | Teachers do not adopt the app | 3 | 4 | 12 | Phone-first screens, short training, only own sections shown | Product | Open |
| R-07 | Grading or tax rules change by law | 4 | 2 | 8 | Rules stored as editable data | Product | Mitigated |
| R-08 | Data loss | 1 | 5 | 5 | Neon point-in-time restore; JSON export; restore drill in runbook | Ops | Mitigated |
| R-09 | Personal data law (PDP) enacted with new duties | 3 | 3 | 9 | Privacy design in [security](../03-design/security.md); data export and retention on roadmap | Owner | Watch |
| R-10 | Single maintainer (bus factor) | 3 | 4 | 12 | This documentation, tests, ADRs, handover pack | Owner | Partly mitigated |
| R-11 | Dependency vulnerability | 3 | 3 | 9 | Dependabot weekly, `npm audit` in review | Tech lead | Mitigated |
| R-12 | Real PostgreSQL behaves differently from PGlite | 2 | 3 | 6 | CI job on PostgreSQL 17 | Tech lead | Mitigated |
