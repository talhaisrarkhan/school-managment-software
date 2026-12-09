# ADR-0002: Shared schema multi-tenancy

| | |
|---|---|
| Status | Accepted |
| Date | 2026-12-06 |

## Context
Hundreds of small schools on low-cost hosting. Options: database per school, schema per school, or shared tables with a tenant column.
## Decision
One database, shared tables, `school_id` on every tenant row with `ON DELETE CASCADE`. The tenant always comes from the signed-in user, never from the request.
## Consequences
+ One migration path, one backup, cheapest. + Platform analytics are simple counts.
− A missing filter would leak data, so every id-based endpoint is probed with another school's ids in CI (`workflows.e2e`), and body `school_id` is ignored.
− Row-level security in PostgreSQL could be added later as defence in depth.
