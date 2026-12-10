# Handover Pack

| | |
|---|---|
| Phase | 7: Maintenance |
| Version | 2.2 |
| Date | 2026-12-09 |

Everything a new maintainer or operator needs, in reading order.

| # | Read | Why |
|---|---|---|
| 1 | [README](../../README.md), [LOGINS](../../LOGINS.md) | What it is, how to run it, first superadmin |
| 2 | [SRS](../01-requirements/SRS.md), [RBAC matrix](../01-requirements/rbac-matrix.md) | What it must do and who may do it |
| 3 | [Architecture](../03-design/SAD.md), [ADRs](../03-design/adr/), [multi-tenancy](../architecture/multi-tenancy.md) | How it is built and why |
| 4 | [Database](../03-design/database.md), [API design](../03-design/api-design.md), [OpenAPI](../../apps/api/src/docs/openapi.yaml) | Data and contract |
| 5 | [Security](../03-design/security.md) | Threats, controls, residual risks |
| 6 | [CONTRIBUTING](../../CONTRIBUTING.md), [coding standards](../04-development/coding-standards.md), [DoD](../04-development/definition-of-done.md) | How to change it |
| 7 | [Test strategy](../05-testing/test-strategy.md), [traceability](../05-testing/test-cases-and-traceability.md) | How it is proven |
| 8 | [Environments](../06-deployment/environments.md), [CI/CD](../06-deployment/ci-cd.md), [runbook](../runbooks/operations.md) | How it runs |
| 9 | [Monitoring and on-call](monitoring-and-on-call.md), [SLA](sla.md) | How it is looked after |

## Accounts and access to hand over

| System | What | Holder today | Hand over by |
|---|---|---|---|
| GitHub repository | Admin, Actions secrets (`ANDROID_KEYSTORE_*`) | Owner | Adding the new maintainer as admin |
| Vercel project (`ilmora-schools`) | Owner | Owner | Team invite |
| Render service (`ilmora-api`) | Owner, environment variables | Owner | Team invite |
| Neon project | Owner, connection strings, restore | Owner | Project member |
| Superadmin login | Platform | Owner | New superadmin user; old one deactivated |
| Android signing key | Keystore + passwords | Owner | Secure vault; never by chat or email |
| Domain / DNS (if any) | Registrar | Owner | Registrar transfer or user |

Never send secrets in plain chat or email; use a password manager's sharing feature.

## Known issues and technical debt

| Item | Impact | Plan |
|---|---|---|
| Rate-limit and lockout counters in memory | Reset on restart; per instance | Move to PostgreSQL/Redis before scaling out |
| Token in `localStorage` | XSS would expose it | Add CSP; consider HttpOnly cookie |
| No live SMS/payment gateways | Manual reconciliation | Roadmap R1, R2 |
| Some requirements covered only by smoke or manual tests | Regressions could slip | Tests listed in the [traceability summary](../05-testing/test-cases-and-traceability.md#3-coverage-summary) |
| `legacy/` folder | Old code kept for reference | Delete after the 2.x pilot |

## Handover sign-off

| | Name | Date |
|---|---|---|
| Handed over by | | |
| Received by | | |
