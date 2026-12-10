# ADR-0003: Declarative resource registry

| | |
|---|---|
| Status | Accepted |
| Date | 2026-12-06 |

## Context
About 35 modules are plain lists and forms (classes, books, vehicles, notices…).
## Decision
Describe each in `resource.definitions.ts` (fields, types, read/write roles, row scope, hooks such as `beforeSave`). `ResourcesService` serves `/api/r/{res}`, and `/api/meta` sends the field list so the web app builds forms and tables.
## Consequences
+ Adding a field is one line; validation, permissions, audit and tenant rules are shared. + The OpenAPI spec documents them once with an enum of resource names.
− Complex workflows (fees, exams, payroll) still need their own services.
