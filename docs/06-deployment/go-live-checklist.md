# Go-live Checklist

| | |
|---|---|
| Phase | 6: Deployment |
| Version | 2.2 |
| Date | 2026-12-09 |

Tick every item before opening the system to paying schools. Owner initials and date in the last column.

## Quality
| Item | Done |
|---|---|
| CI green on the release commit (tests, PostgreSQL 17, web build, Flutter) | |
| Manual checks M1–M10 passed ([test plan](../05-testing/test-plan.md)) | |
| UAT signed by every pilot school ([UAT](../05-testing/uat-signoff.md)); no open P1/P2 | |

## Infrastructure
| Item | Done |
|---|---|
| Render on an always-on plan; region Singapore | |
| Neon on a plan with enough point-in-time history; restore drill done | |
| Vercel production `API_URL` correct; previews point at staging | |
| Custom domain with TLS (if used); `CORS_ORIGINS` updated | |
| `TRUST_PROXY` matches the number of proxies | |

## Security
| Item | Done |
|---|---|
| `JWT_SECRET` set by the host (not the default file) | |
| `BOOTSTRAP_SUPERADMIN_PASSWORD` removed; superadmin password changed | |
| `BLOB_READ_WRITE_TOKEN` removed after legacy import | |
| Branch protection on `main` with required checks | |
| Dependabot alerts reviewed; `npm audit` has no high/critical in production deps | |
| Backups downloaded are stored encrypted and access-limited | |

## Operations
| Item | Done |
|---|---|
| Uptime monitor on `/api/health/ready` and the website, alerts to on-call ([monitoring](../07-maintenance/monitoring-and-on-call.md)) | |
| On-call rota and escalation contacts filled in | |
| Status/incident message template ready | |
| Runbook reviewed by the person on call | |

## Business and legal
| Item | Done |
|---|---|
| Terms of service and privacy notice published (school = controller, Taleem360 = processor) | |
| SLA agreed with schools ([SLA](../07-maintenance/sla.md)) | |
| Support channel announced to schools | |
| Release notes published ([release notes](release-notes.md)) | |

## Go / no-go

| Role | Decision | Name | Date |
|---|---|---|---|
| Product owner | | | |
| Tech lead | | | |
