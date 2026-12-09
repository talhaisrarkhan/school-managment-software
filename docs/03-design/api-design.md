# API Design

| | |
|---|---|
| Phase | 3: Design |
| Version | 2.2 |
| Date | 2026-12-09 |
| Contract | [`apps/api/src/docs/openapi.yaml`](../../apps/api/src/docs/openapi.yaml), served at `/api/docs/openapi.yaml` |

## 1. Style

- REST over HTTPS, JSON bodies, all paths under `/api`.
- Nouns for collections (`/r/students`, `/fees/invoices`), verbs only for workflow actions that are not plain CRUD (`/fees/invoices/{id}/pay`, `/exams/{id}/publish`, `/fees/receipt/{no}/reverse`).
- `GET` never changes data. `POST` creates or runs an action; `PUT` replaces the given fields (partial update: missing fields are left as they are); `DELETE` removes.
- The OpenAPI file lists every route with its roles (`x-roles`) and tighter rate limits (`x-rate-limit`). A test fails if a route is missing from it or the file lists a route that does not exist.

## 2. Authentication

`Authorization: Bearer <jwt>` (HS256, default life 12 h). Claims: `sub` (user id), `role`, `tv` (token version). Public routes are marked `security: []`. See [security](security.md).

## 3. Status codes

| Code | When |
|---|---|
| 200 | Read, update, or an action that returns a result (most workflow `POST`s, as listed in the spec) |
| 201 | A new record was created (`POST /r/{res}`, admissions, certificates, signup, enquiry, leave, complaint, library issue, school creation) |
| 400 | Validation failed or a business rule refused the action (`details` holds field errors) |
| 401 | No token, bad token, expired, or session ended (token version changed, school suspended, user inactive) |
| 403 | Signed in but the role or row scope does not allow it |
| 404 | Not found, or belongs to another school (the API does not reveal which) |
| 409 | Unique conflict (duplicate username, admission number, challan for the month) or an idempotency key reused for another request |
| 413 | Body over 2 MB |
| 429 | Rate limit reached |
| 500 | Unexpected error; the body has no internals, the log has the request id |
| 503 | `/health/ready` when the database does not answer |

## 4. Errors

```json
{ "error": "Some marks are out of range.", "details": { "42": "Marks must be between 0 and 100" } }
```

`error` is always a full sentence a user can read. Every response carries `X-Request-Id`; support asks for it.

## 5. Lists and paging

Generic lists: `GET /r/{res}?q=&page=1&pageSize=25&sort=name&dir=asc&f_<field>=value` → `{ rows, total, page, pageSize }`. `pageSize` is capped per resource. Drop-downs: `GET /options/{res}?q=` → `[{ id, label }]`.

## 6. Idempotency

`POST /fees/invoices/{id}/pay` accepts `Idempotency-Key` (8–100 characters `A–Z a–z 0–9 . _ : -`). The web app creates one key per payment dialog. Behaviour:

| Situation | Result |
|---|---|
| New key | Payment recorded, response stored for 7 days |
| Same key, same challan | Stored response with `"replayed": true`; nothing recorded |
| Same key, different challan | 409 |
| No key | Recorded normally (no retry protection) |

## 7. Concurrency

Payments, reversals and cancellations lock the challan row (`SELECT … FOR UPDATE`) inside a transaction, so two cashiers on one challan are applied one after the other and the second sees the new balance.

## 8. Versioning and compatibility

- The API and web app deploy together from one repository, so there is no URL version prefix.
- Changes are backward compatible within a major version: add fields and endpoints; do not remove or rename them. Breaking changes need a new major version, a [change request](../01-requirements/change-request-template.md) and an entry in the [changelog](../../CHANGELOG.md).
- The Flutter app loads the website, so it needs no API version of its own.

## 9. Rate limits

| Scope | Limit |
|---|---|
| Every client (by IP, behind `TRUST_PROXY` hops) | 300 a minute |
| `POST /auth/login` | 10 a minute, plus lockout after 8 failures (10 minutes) |
| `POST /public/schools/register` | 8 a minute |
| `POST /public/marketplace/{id}/contact` | 15 a minute |

## 10. Main endpoint groups

| Group | Endpoints |
|---|---|
| Health and docs | `/health`, `/health/ready`, `/docs`, `/docs/openapi.yaml`, `/public/school` |
| Marketplace | `/public/marketplace…`, `/public/schools/register` |
| Auth | `/auth/login`, `/auth/me`, `/auth/change-password`, `/auth/logout-all` |
| Generic modules | `/meta`, `/options/{res}`, `/r/{res}[/{id}]` |
| Workflows | admissions, students, attendance, marks/results, fees, library, payroll, leaves, SMS, portal, reports, settings |
| Platform | `/superadmin/…`, `/school-inquiries` |

Full list with roles: the [OpenAPI file](../../apps/api/src/docs/openapi.yaml) and the [RBAC matrix](../01-requirements/rbac-matrix.md).
