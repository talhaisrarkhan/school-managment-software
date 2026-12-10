## What and why

<!-- What changes, and the problem it solves. Link the issue or change request. -->

## Requirement IDs

<!-- e.g. FEE-013, AUTH-007. New requirement? Add it to docs/01-requirements/SRS.md. -->

## How it was tested

- [ ] `npm test` passes
- [ ] `npm run build --prefix apps/web` passes
- [ ] New or changed behaviour has a test named with its requirement ID
- [ ] Tried in the browser (role(s): …)

## Checklist ([Definition of Done](../docs/04-development/definition-of-done.md))

- [ ] Tenant isolation: every query filters by `school_id`; no `school_id` taken from the request
- [ ] Roles: `@Roles` / resource `read`/`write` set; RBAC matrix updated if access changed
- [ ] OpenAPI (`apps/api/src/docs/openapi.yaml`) updated for route changes
- [ ] Schema changes are additive and idempotent (`IF NOT EXISTS`)
- [ ] Audit entry for changes to money, users or records
- [ ] Docs and CHANGELOG updated
- [ ] No secrets, personal data or real school data in code, tests or screenshots
