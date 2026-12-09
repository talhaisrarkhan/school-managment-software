# Changelog

All notable changes. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/). User-facing notes: [docs/06-deployment/release-notes.md](docs/06-deployment/release-notes.md).

## [2.2.0] - 2026-12-09

### Added
- Payment `Idempotency-Key` support; per-school receipt counter (`doc_counters`).
- Admin-only payment reversal with reason (`POST /api/fees/receipt/{receiptNo}/reverse`), reversal log, and reversals on the challan and collection report.
- Library fines billed on the next fee challan (setting `library_fines_on_challan`).
- Section capacity check on admission, promotion and section changes.
- Token versioning: password change/reset, deactivation, role change and `POST /api/auth/logout-all` end sessions.
- Audit log: old and new values, deleted row, client IP.
- `GET /api/health/ready`, `X-Request-Id`, OpenAPI 3.1 at `/api/docs/openapi.yaml` with a route-coverage test.
- Documentation for phases 0–7 in `docs/`; `CONTRIBUTING.md`; PR and issue templates; Dependabot.

### Changed
- Password policy: 8+ characters with a letter and a digit, not containing the username; stronger generated passwords.
- Approved staff leave writes Leave into staff attendance; leave can be reviewed only once.
- Books are issued only to Active / On Leave borrowers.
- Payments, reversals and cancellations lock the challan row.

### Fixed
- Teachers were offered every subject in marks entry (async filter bug).
- Re-saving attendance sent duplicate absence SMS.
- Payments could be dated in the future.

## [2.1.0] - 2026-12-06

### Added
- NestJS API and Next.js web app (the Express/Vite version moved to `legacy/`).
- Multi-school marketplace with signup, superadmin approval, suspension and deletion.
- PostgreSQL (Neon) with embedded PGlite fallback and a one-time SQLite import.
- Flutter app for Windows, macOS, Linux and Android.

## [2.0.0] - 2026-12-04

### Added
- First release: school and college management for Pakistan (Express + Vite).
