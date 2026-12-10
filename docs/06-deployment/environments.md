# Environments and Infrastructure

| | |
|---|---|
| Phase | 6: Deployment |
| Version | 2.2 |
| Date | 2026-12-09 |

## 1. Environments

| Environment | Web | API | Database | Who uses it | Deploys |
|---|---|---|---|---|---|
| Local | `npm run dev` / `npm start` on :3000 | :5050 | PGlite in `apps/api/data/pgdata` (or a local `DATABASE_URL`) | Developers | Manual |
| CI | — | Started inside the tests | PGlite per suite; PostgreSQL 17 service container | GitHub Actions | Every push / PR |
| Preview | Vercel preview URL per branch | Production API (read the note) | Production | Reviewers | Every push to a branch |
| Staging (recommended before GA) | Vercel preview with `API_URL` to a staging Render service | Render service `taleem360-api-staging` | Neon branch of production | Team, UAT | Manual |
| Production | https://taleem360-schools.vercel.app | Render `ilmora-api` (Singapore) | Neon (pooled, TLS) | Schools, families | Push to `main` |

> Note: Vercel previews use the production `API_URL` unless overridden per environment in Vercel. Set a staging `API_URL` for previews before pilot schools hold real data, so reviewers do not change production records.

## 2. Infrastructure

| Component | Service | Plan today | Before general availability |
|---|---|---|---|
| Web hosting + CDN | Vercel | Hobby | Pro (team, analytics, more build minutes) |
| API | Render web service, Docker, Singapore | Free (sleeps when idle) | Starter or above (always on) |
| Database | Neon PostgreSQL | Free | Launch plan (longer point-in-time history) |
| Source, CI, app releases | GitHub, GitHub Actions, GitHub Releases | Free | — |
| Legacy import (one-off) | Vercel Blob | — | Delete the token after import |

**Vercel projects.** Only the website is built on Vercel: project `ilmora-schools`, whose Root Directory must be `apps/web` (with the repository root it runs the root `build` script, which needs the API's packages and fails with `nest: command not found`). The API runs on Render; `apps/api/vercel.json` turns off Git deployments for any Vercel project pointed at `apps/api`.

## 3. Configuration (API)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Production | Neon pooled connection string with `sslmode=require` |
| `JWT_SECRET` | Production (Render generates it) | Token signing; rotate to sign everyone out |
| `TOKEN_TTL` | No (12h) | Token lifetime |
| `CORS_ORIGINS` | Yes | Allowed browser origins for direct calls |
| `TRUST_PROXY` | Yes behind proxies (`2` on Render behind Vercel) | Real client IP for rate limits and audit |
| `DATA_DIR` | No | Where the generated secret and PGlite data live |
| `DATABASE_POOL_SIZE` | No (10) | pg pool size |
| `DIRECTORY_SEED` | No | Marketplace listings to import |
| `BOOTSTRAP_SUPERADMIN_*` | First start only | First superadmin; remove afterwards |
| `BLOB_READ_WRITE_TOKEN`, `LEGACY_*` | Legacy import only | Remove afterwards |

Web: `API_URL` (the API origin, fixed at build time).

## 4. Network and security
- TLS terminates at Vercel and Render; the API connects to Neon over verified TLS.
- The browser only calls the web origin; the API's CORS list is for direct callers.
- No inbound access to the database except from the API (Neon IP allow-list on paid plans).
