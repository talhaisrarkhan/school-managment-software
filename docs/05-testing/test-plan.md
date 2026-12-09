# Test Plan: Release 2.2

| | |
|---|---|
| Phase | 5: Testing |
| Version | 2.2 |
| Date | 2026-12-09 |

## 1. Scope
All modules, with focus on the 2.2 changes: payments (idempotency, row locks, reversal), library fines on challans, capacity checks, leave review, attendance SMS, marks subjects, session revocation, password policy, audit detail, readiness, request ids, OpenAPI.

## 2. Automated runs

| Suite | Tests | Command |
|---|---|---|
| API (PGlite): platform, workflows, security, flows, directory, postgres-driver, cloud-backup | 93 | `npm test --prefix apps/api` |
| API on PostgreSQL 17 | same suites | `npm run test:postgres --prefix apps/api` (CI job) |
| Web | 13 | `npm test --prefix apps/web` |
| Web build | all pages | `npm run build --prefix apps/web` |

## 3. Manual checks before release

| # | Check | Role | Expected |
|---|---|---|---|
| M1 | Record a payment, press Save twice quickly | accountant | One receipt; challan paid once |
| M2 | Reverse a receipt | admin | Reason required; challan back to Unpaid/Partial; listed under "Reversed payments" in the collection report |
| M3 | Change password on laptop while signed in on phone | any | Phone is signed out at its next action; laptop stays signed in |
| M4 | Sign out everywhere | any | Every device signed out |
| M5 | Print challan, receipt, DMC, payslip, SLC on A4 | various | Layout fits one page, letterhead correct |
| M6 | Teacher marks attendance on a 360 px phone | teacher | Usable without horizontal scroll |
| M7 | Library fine appears on next challan; setting "At the library desk" stops it | librarian, accountant | As described |
| M8 | Light/dark/system theme on login, dashboard, print | any | Readable; prints use light ink |
| M9 | Flutter app: download a PDF, print, open offline | any | Native dialogs work |
| M10 | `/api/health/ready` with the database stopped (staging) | ops | 503 |

## 4. Environments
Local (PGlite), CI (PGlite + PostgreSQL 17), Vercel preview + staging API ([environments](../06-deployment/environments.md)).

## 5. Schedule and responsibility
Automated: every push (developers). Manual: the day before release (tech lead). UAT: pilot schools ([UAT sign-off](uat-signoff.md)).

## 6. Results for 2.2

| Run | Date | Result |
|---|---|---|
| API suites on PGlite | 2026-12-09 | 93/93 pass |
| Web tests | 2026-12-09 | 13/13 pass |
| Web production build | 2026-12-09 | Pass |
| API suites on PostgreSQL 16 (local) | 2026-12-09 | 93/93 pass |
| API on PostgreSQL 17 | CI on push | See the GitHub Actions run for the release commit |
| Manual M1–M10 | Before pilot | Pending |
