# Coding Standards

| | |
|---|---|
| Phase | 4: Development |
| Version | 1.0 |
| Date | 2026-12-09 |

## General
- Plain, specific names (`recordPayment`, `assertSectionHasRoom`); no abbreviations beyond common ones (`sid` for school id).
- Comments explain *why*, not *what*.
- User-facing text: full sentences, sentence case, rupees as `Rs 12,500`.
- No personal data in logs.

## API (NestJS, TypeScript)
- One module per area: `*.controller.ts` (routes, roles, validation), `*.service.ts` (rules, SQL).
- Validate bodies with zod schemas (`@Body({ schema })`); business errors with `bad()`, `forbidden()`, `notFound()`, `conflict()` from `common/errors.ts`.
- SQL with `?` placeholders only. Identifiers (table and column names) come from code, never from input.
- Tenant: `const sid = this.access.schoolId(user)` and `AND school_id = ?` on every statement.
- Transactions: `await this.db.tx(async () => { … })`; nested calls join the same transaction.
- Numbering: use `db.nextNumber(sid, kind, seedSql)` for document numbers, never `MAX()+1`.
- Simple CRUD modules go in `resource.definitions.ts`, not new controllers.
- Schema: add to `schema.sql` with `IF NOT EXISTS`; never drop or rename in place.
- Status codes: `@HttpCode(200)` for actions that do not create a record.

## Web (Next.js, React)
- Screens in `src/features/<area>/`, routes in `src/app/(portal)/…/page.jsx` wrapped in `Screen` with allowed roles.
- Use `api`, `get`, `post`, `put`, `del` from `lib/api.js`; for payments send `Idempotency-Key` from `newIdempotencyKey()`.
- Use the UI kit (`Card`, `DataTable`, `Field`, `Modal`, `Empty`) and design tokens; no hard-coded colours.
- Accessible: labels on inputs, `title`/`aria-label` on icon buttons, confirm destructive actions.

## Tests
- Node's built-in test runner, end-to-end against a throwaway database (`test/*.test.mjs`).
- Test names start with the requirement ID when there is one.
- Each suite creates its own schools and users; no shared state between files.
