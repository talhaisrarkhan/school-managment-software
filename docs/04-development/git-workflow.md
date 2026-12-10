# Git Workflow

| | |
|---|---|
| Phase | 4: Development |
| Version | 1.0 |
| Date | 2026-12-09 |

## Branches

| Branch | Purpose | Deploys to |
|---|---|---|
| `main` | Always releasable | Production (Vercel web, Render API) on every push |
| `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, `chore/<topic>` | Short-lived work branches from `main` | Vercel preview per push |
| `claude/<topic>` | Work by the coding assistant | Vercel preview |

Trunk-based: branches live days, not weeks. Rebase or merge `main` in before opening a pull request.

## Pull requests

- Use the [template](../../.github/pull_request_template.md); link the issue and requirement IDs.
- CI must be green: tests and web build (`ci.yml`), PostgreSQL 17 job, and the Flutter workflow when `apps/flutter` changes.
- One approving review for code; changes to auth, tenancy, fees or payroll need a second look from the tech lead.
- Squash-merge with a clear message.

## Tags and releases

| Tag | Meaning |
|---|---|
| `v2.2.0` | Release of web + API (semantic versioning; same version in the three `package.json` files) |
| `app-v1.x.y` | Flutter app release; triggers `app-release.yml` |

Each release adds a section to [CHANGELOG.md](../../CHANGELOG.md) and [release notes](../06-deployment/release-notes.md).

## Hotfixes

Branch `fix/<topic>` from `main`, smallest possible change plus a test, fast review, merge, tag a patch version. Write a [postmortem](../07-maintenance/postmortem-template.md) for P1/P2.

## Protected `main` (recommended settings)

Require pull requests, require status checks "Tests and build" and "API tests on PostgreSQL", block force pushes and deletions.
