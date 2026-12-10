# Test Strategy

| | |
|---|---|
| Phase | 5: Testing |
| Version | 2.2 |
| Date | 2026-12-09 |

## 1. Objectives
Prove that every requirement in the [SRS](../01-requirements/SRS.md) works, that schools cannot see each other's data, and that money is never recorded twice or lost, on every commit.

## 2. Test levels

| Level | What | Tool | Where | When |
|---|---|---|---|---|
| Static | TypeScript types, Nest build | `tsc`, `nest build` | `apps/api` | Every build |
| API end-to-end | Real HTTP calls against the full app and a throwaway database | Node test runner + `fetch` | `apps/api/test/*.e2e.test.mjs` | Every push (CI) and locally |
| Database driver | Placeholder conversion, transactions, types, TLS, legacy import | Node test runner | `apps/api/test/postgres.test.mjs` | CI on PostgreSQL 17 |
| Web unit | Menu/route roles, theme boot, app files | Node test runner | `apps/web/test` | Every push |
| Web build | Production build of every page | `next build` | CI | Every push |
| Flutter | Format, analyse, unit, Linux integration test, builds | Flutter CLI | `.github/workflows/flutter.yml` | When `apps/flutter` changes |
| Manual exploratory | Screens per role, print layouts, phone sizes | Browser | Preview deploy | Before each release |
| UAT | Real school data, real staff | Browser | Pilot environment | Before go-live ([UAT sign-off](uat-signoff.md)) |

## 3. Why mostly end-to-end
The risks that matter (tenant leaks, role mistakes, wrong money) live in the combination of guards, SQL and business rules. Tests that call the real HTTP API on a real PostgreSQL engine catch them; mocks would not. PGlite keeps these tests fast (the whole API suite runs in about a minute) and the CI job repeats them on PostgreSQL 17.

## 4. Test design techniques
- **Requirement-based:** every test that proves a requirement starts with its ID.
- **Negative and boundary:** capacity exactly full, marks above total, future dates, reason too short.
- **Security:** every private route without a token; forged tokens; another school's IDs on every id endpoint; injection strings; oversized bodies.
- **Concurrency:** parallel payments on one challan.
- **Idempotency:** the same payment sent twice.

## 5. Test data
Each suite creates its own schools through the real signup → approval flow, with generated names and numbers. No real personal data is used anywhere.

## 6. Entry and exit criteria

| | Criteria |
|---|---|
| Entry (release testing) | Feature complete, CI green, preview deployed |
| Exit | 100% of automated tests pass on both databases; no open P1/P2 defects; every ✅ SRS requirement traced to a passing test or a manual check; UAT signed for go-live |

## 7. Defect management
Issues use the [bug template](../../.github/ISSUE_TEMPLATE/bug_report.md) with severity P1–P4. P1/P2 block a release. Each fixed bug gets a regression test.

## 8. Not covered by automated tests (known)
Real SMS and payment gateways (simulated), print layout on paper, the Flutter wrapper's native dialogs on every OS, load above pilot size. These are covered by manual checks in the [test plan](test-plan.md).
