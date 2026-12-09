# ADR-0005: Flutter wrapper for desktop and Android

| | |
|---|---|
| Status | Accepted |
| Date | 2026-12-06 |

## Context
Schools want an installable app; maintaining native screens for every module would double the work.
## Decision
`apps/flutter` opens the live website in a native window and handles downloads, printing, uploads, offline screen and update checks. Releases are built by GitHub Actions on `app-v*` tags. iOS users add the site to the home screen.
## Consequences
+ Every app always shows the current website. − No offline data entry yet (roadmap).
