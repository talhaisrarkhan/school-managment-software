# Definition of Done

| | |
|---|---|
| Phase | 4: Development |
| Version | 1.0 |
| Date | 2026-12-09 |

A change is done when every item that applies is true.

## Code
- [ ] Builds without TypeScript errors (`npm run typecheck`).
- [ ] Follows the [coding standards](coding-standards.md).
- [ ] Every query is scoped by `school_id` from the signed-in user; IDs from other schools give 404.
- [ ] Roles are set on the server (`@Roles` or the resource's `read`/`write`); the UI hides what the role cannot use, but never relies on hiding.
- [ ] Input validated (zod or resource fields); errors are sentences.
- [ ] Multi-row writes run in `db.tx`; money changes lock the rows they read.
- [ ] Changes to money, users, roles or records write an audit entry.

## Tests
- [ ] New behaviour has an end-to-end test named with its requirement ID.
- [ ] `npm test` passes; the PostgreSQL CI job passes.
- [ ] A bug fix has a test that failed before the fix.

## Contract and data
- [ ] `openapi.yaml` updated for any route change.
- [ ] Schema changes additive and idempotent.
- [ ] RBAC matrix updated if access changed.

## Documentation
- [ ] SRS row added or updated (status ✅).
- [ ] User manual or admin guide updated if users see the change.
- [ ] CHANGELOG entry.

## Release
- [ ] Deployed to preview and checked with the roles involved.
- [ ] No secrets or real personal data committed.
