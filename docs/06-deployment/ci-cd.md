# CI/CD Pipeline

| | |
|---|---|
| Phase | 6: Deployment |
| Version | 2.2 |
| Date | 2026-12-09 |

```mermaid
flowchart LR
  dev[Push / PR] --> ci{GitHub Actions}
  ci --> t1[Tests and build:<br/>API + web tests, web production build]
  ci --> t2[API tests on PostgreSQL 17]
  ci --> t3[Flutter: format, analyse, tests,<br/>Linux/Windows/Android builds<br/>only when apps/flutter changes]
  dev -->|any branch| vp[Vercel preview]
  main[Merge to main] --> vprod[Vercel production build]
  main -->|apps/api/** changed| rprod[Render Docker build + deploy<br/>health check /api/health]
  tag[Tag app-v*] --> rel[app-release.yml:<br/>build all platforms → GitHub Release]
```

| Workflow | File | Trigger | Gate |
|---|---|---|---|
| Tests and build | `.github/workflows/ci.yml` (job `test`) | Push, PR | Must pass to merge |
| API tests on PostgreSQL | `ci.yml` (job `postgres`) | Push, PR | Must pass to merge |
| Flutter app | `.github/workflows/flutter.yml` | Changes in `apps/flutter` | Must pass to merge |
| App release | `.github/workflows/app-release.yml` | Tag `app-v*` or manual | Publishes release |
| Web deploy | Vercel Git integration | Push (preview), `main` (production) | Vercel build must pass |
| API deploy | Render Blueprint (`render.yaml`, `autoDeployTrigger: commit`, `buildFilter` on `apps/api/**`) | `main` | Render keeps the old version if the build or health check fails |
| Dependency updates | `.github/dependabot.yml` | Weekly | Normal PR rules |

## Rollback

| Part | How |
|---|---|
| Web | Vercel ▸ Deployments ▸ previous production deployment ▸ *Promote to Production* (instant) |
| API | Render ▸ service ▸ Events ▸ previous deploy ▸ *Rollback*; or revert the commit on `main` |
| Database | Schema changes are additive, so the previous API version runs on the newer schema. For data problems, use a Neon point-in-time branch ([runbook](../runbooks/operations.md#restore-drill-do-it-once-a-quarter)) |
| App | Publish a new `app-v*` tag with the fix; installed apps offer the update |
