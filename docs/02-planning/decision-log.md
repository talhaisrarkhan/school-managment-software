# Decision Log

| | |
|---|---|
| Phase | 2: Planning |
| Version | 1.0 |
| Date | 2026-12-09 |

Architecture decisions have full records in [ADRs](../03-design/adr/). This log lists every decision briefly, newest first.

| ID | Date | Decision | Why | Ref |
|---|---|---|---|---|
| D-14 | 2026-12-09 | Library fines go on the next challan by default, switchable per school | Fines were never collected; some schools prefer desk collection | LIB-005 |
| D-13 | 2026-12-09 | Payments are reversed (logged), never edited or deleted | Audit and cash reconciliation | FEE-013, [ADR-0007](../03-design/adr/0007-payment-idempotency-and-reversal.md) |
| D-12 | 2026-12-09 | Idempotency keys for payments; per-school counter for receipt numbers | Retries and concurrent cashiers | FEE-012, ADR-0007 |
| D-11 | 2026-12-09 | Token version claim for revocation instead of a deny-list | One integer per user, no extra store | AUTH-007..009, [ADR-0006](../03-design/adr/0006-token-versioning.md) |
| D-10 | 2026-12-09 | Password policy 8+ with letter and digit (not stricter composition rules) | Follows ASVS: length matters more; teachers on phones | AUTH-006 |
| D-09 | 2026-12-09 | OpenAPI file is hand-maintained and a test checks it lists every route | No decorators needed across the code; drift caught in CI | NFR-OPS-02 |
| D-08 | 2026-12-06 | Flutter wrapper instead of Capacitor | One app for desktop and Android, always current website | [ADR-0005](../03-design/adr/0005-flutter-wrapper.md) |
| D-07 | 2026-12-06 | Next.js on Vercel, API on Render, PostgreSQL on Neon | Free tiers, managed, Singapore region close to Pakistan | [ADR-0004](../03-design/adr/0004-hosting.md) |
| D-06 | 2026-12-06 | Shared database, `school_id` per row | Cheapest multi-tenancy, simple backups | [ADR-0002](../03-design/adr/0002-shared-schema-multi-tenancy.md) |
| D-05 | 2026-12-06 | Generic resource registry for simple modules | 35 modules from one definition each | [ADR-0003](../03-design/adr/0003-declarative-resources.md) |
| D-04 | 2026-12-06 | Rewrite API in NestJS | Structure, guards, DI, TypeScript | [ADR-0001](../03-design/adr/0001-nestjs-api.md) |
| D-03 | 2026-12-04 | Grading, tax and fine rules as data | They change by law | NFR-MNT-03 |
| D-02 | 2026-12-04 | SLC refused while dues are outstanding, admin override audited | Common provincial practice | ADM-007 |
| D-01 | 2026-12-04 | Target Pakistani schools from Playgroup to BS | Market survey | [Survey](../01-Market-Survey.md) |
