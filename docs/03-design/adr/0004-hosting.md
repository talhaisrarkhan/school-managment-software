# ADR-0004: Hosting on Vercel, Render and Neon

| | |
|---|---|
| Status | Accepted |
| Date | 2026-12-06 |

## Context
Start free, scale later; users are in Pakistan.
## Decision
Web on Vercel; API as a Docker web service on Render (Singapore); PostgreSQL on Neon (pooled connection, TLS). `/api/*` is rewritten from Vercel to Render.
## Consequences
+ Zero cost at pilot size, managed TLS, automatic deploys from `main`.
− Free Render instances sleep; move to a paid instance before general availability.
− In-memory rate-limit and lockout counters are per instance; with more than one instance, move them to PostgreSQL or Redis.
