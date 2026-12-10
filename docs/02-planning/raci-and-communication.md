# RACI and Communication Plan

| | |
|---|---|
| Phase | 2: Planning |
| Version | 1.0 |
| Date | 2026-12-09 |

## RACI

R = responsible, A = accountable, C = consulted, I = informed.

| Activity | Product owner | Tech lead / developers | Superadmin (ops) | Pilot school admin | Pilot staff & parents |
|---|---|---|---|---|---|
| Requirements and priorities | A | R | C | C | I |
| Architecture and security design | C | A/R | C | I | — |
| Build and code review | I | A/R | — | — | — |
| Testing (automated) | I | A/R | — | — | — |
| UAT | A | C | C | R | R |
| Deployment and releases | A | R | C | I | I |
| School approval and onboarding | I | C | A/R | R | I |
| Incident response | I | R | A | I | I |
| Data protection requests | A | R | R | C | I |

## Communication plan

| What | Who | When | Channel |
|---|---|---|---|
| Release notes | All users | Each release | In-app notice + [release notes](../06-deployment/release-notes.md) |
| Progress update | Product owner | Weekly | Short written update |
| Pilot check-in | Pilot school admins | Weekly during pilot | Call + feedback form |
| Incident notice | Affected school admins | Within 1 h of a P1/P2 ([SLA](../07-maintenance/sla.md)) | Phone/WhatsApp, then email |
| Postmortem | Product owner, team | Within 5 working days of P1/P2 | [Postmortem template](../07-maintenance/postmortem-template.md) |
| Decisions | Team | When made | [Decision log](decision-log.md) |
