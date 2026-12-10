# ADR-0001: NestJS for the API

| | |
|---|---|
| Status | Accepted |
| Date | 2026-12-06 |

## Context
The first release used a single Express file. Guards, validation and modules were mixed, and it had no types.
## Decision
Rewrite the API in NestJS with TypeScript: modules per area, global guards (throttle → JWT → roles), a global exception filter, zod validation.
## Consequences
+ Clear structure, dependency injection, testable services. + Same JSON contract, so the web app moved with few changes.
− More boilerplate; build step needed (`nest build`). The old app stays in `legacy/` for reference.
