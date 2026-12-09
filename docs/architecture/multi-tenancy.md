# Multi-tenancy and the marketplace boundary

Taleem360 is one deployment serving many schools (tenants), plus a public marketplace.

## Data model

- One PostgreSQL database: Neon in production (`DATABASE_URL`), or the embedded PostgreSQL (PGlite) in `apps/api/data/pgdata` on a single computer.
- `schools` is the tenant table. It holds each school's public profile, its status (`Pending`, `Approved`, `Rejected`, `Suspended`), the admin username chosen at signup, and a bcrypt hash of the password chosen at signup (kept only until approval).
- Every operational table (students, staff, fees, attendance, exams, settings, audit log…) has a `school_id` column with `ON DELETE CASCADE` to `schools`.
- `users.school_id` ties every login to one school. Superadmins have `school_id = NULL`.
- `school_inquiries` stores messages sent from the marketplace to a school.

## Where the tenant comes from

1. A login returns a JWT that carries the user id (`sub`), role and token version (`tv`). The school is never taken from the token or the request: it is read from the user row.
2. `JwtAuthGuard` loads the user row on every request, joined to the user's school. The request is refused (401) if:
   - the user is inactive, or
   - the user is not a superadmin and their school is not `Approved`.
   - the token's version (`tv`) is older than the user's `token_version` (password changed or reset, deactivated, role changed, or signed out everywhere).

   Because the check runs on every request, suspending, rejecting or deleting a school ends its sessions at once.
3. Services call `AccessService.schoolId(user)` and add `school_id = ?` to every query.
4. The generic resource CRUD:
   - sets `school_id` from the session on insert;
   - drops any `school_id` sent in a request body;
   - scopes updates and deletes with `WHERE id = ? AND school_id = ?`;
   - rejects foreign keys that point to another school's rows.

Records from another school answer **404**, so callers cannot tell whether they exist.

## Roles

| Role | Scope |
|---|---|
| `superadmin` | Platform only: schools, approvals, analytics, all marketplace inquiries, platform audit. It cannot read school operational data through the tenant endpoints (they answer 403). Platform analytics use counts only. |
| `admin`, `principal`, staff roles | Their own school, further limited per role (see `common/roles.ts` and each resource's `read`/`write`). |
| `student`, `parent` | Their own records inside their school. |

## Public marketplace boundary

These endpoints are `@Public()`:
- `GET /api/public/marketplace`
- `GET /api/public/marketplace/:slugOrId`
- `POST /api/public/marketplace/:id/contact`
- `POST /api/public/schools/register`

The read endpoints:
- return only `Approved` schools;
- select an explicit column list (`PUBLIC_COLS`), which never includes admin contact details, usernames, password hashes, rejection reasons or approval metadata;
- show student and staff numbers as counts only.

The e2e tests assert that none of those private fields appear in public responses.

The contact and register endpoints:
- are rate-limited (15 and 8 per minute per IP);
- are validated with zod;
- write only `school_inquiries` and `schools` rows (status `Pending`).

School websites are shown as public links, so the API normalises them to `http(s)://…` and refuses script schemes. This applies both at signup and in school Settings.

## Web

- The public pages are `/`, `/signup` and `/schools/[slug]`.
- `/schools/[slug]` is a Server Component. It reads only `GET /api/public/marketplace/:slug` (see `apps/web/src/lib/public-api.js`).
- All signed-in screens are client components that call the API through the same-origin `/api` proxy with the user's bearer token.
