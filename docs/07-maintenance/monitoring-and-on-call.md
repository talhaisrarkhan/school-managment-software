# Monitoring and On-call

| | |
|---|---|
| Phase | 7: Maintenance |
| Version | 2.2 |
| Date | 2026-12-09 |

## 1. What is watched

| Signal | Source | Alert when | Severity |
|---|---|---|---|
| Website up | External uptime monitor (e.g. UptimeRobot, Better Stack) on `/` | 2 failed checks in a row | P1 |
| API and database ready | Uptime monitor on `/api/health/ready` | 503 or timeout twice in a row | P1 |
| Error rate | Render logs: lines from the `Errors` logger | More than 20 in 10 minutes | P2 |
| Latency | Render metrics | p95 > 2 s for 15 minutes | P3 |
| Database storage and compute | Neon console | Storage > 80% of plan; compute at limit | P3 |
| Login lockouts / 429s | Render logs | Sudden spike (possible attack) | P2 |
| Failed deploys | Render / Vercel notifications | Any | P3 |
| CI on `main` | GitHub notifications | Any failure | P3 |
| Dependency alerts | Dependabot | High or critical | P2 |

## 2. Dashboards
- Render: service metrics (CPU, memory, response times) and logs.
- Neon: compute, storage, connections.
- Vercel: deployments and function logs.
- Superadmin *Overview & Analytics*: schools, users, activity.

## 3. On-call
- One person on call per week; a backup person.
- Phone/WhatsApp alerts for P1, email for others.
- Hand over at the weekly check-in with open issues.

| Week | Primary | Backup |
|---|---|---|
| | | |

## 4. Incident process
1. **Acknowledge** the alert; open an incident note (time, symptoms).
2. **Assess** severity (SLA table). For P1/P2, tell affected school admins within 1 hour.
3. **Mitigate:** roll back (see [CI/CD](../06-deployment/ci-cd.md#rollback)), restart the Render service, scale up, or restore (runbook).
4. **Resolve** and confirm with `/api/health/ready` and a sign-in.
5. **Communicate** the end of the incident.
6. **Postmortem** within 5 working days for P1/P2 ([template](postmortem-template.md)).

For a suspected data leak: revoke sessions (rotate `JWT_SECRET` if needed), preserve logs and the audit log, find the cause, and notify affected schools within 24 hours of confirmation.
