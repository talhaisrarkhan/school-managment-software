# Software Architecture Document (SAD)

| | |
|---|---|
| Phase | 3: Design |
| Version | 2.2 |
| Date | 2026-12-09 |

Related: [ADRs](adr/) · [Database](database.md) · [API design](api-design.md) · [Security](security.md) · [Multi-tenancy](../architecture/multi-tenancy.md)

## 1. Goals and constraints

| Driver | Architectural answer |
|---|---|
| Many schools, low cost | One deployment, shared PostgreSQL, `school_id` on every row ([ADR-0002](adr/0002-shared-schema-multi-tenancy.md)) |
| Strong isolation | Tenant taken from the token on the server; tested by cross-tenant probes |
| Free/entry hosting | Vercel (web), Render (API, Docker), Neon (PostgreSQL), all in or near Singapore ([ADR-0004](adr/0004-hosting.md)) |
| Many simple modules | Declarative resource registry ([ADR-0003](adr/0003-declarative-resources.md)) |
| Phones and desktops | Responsive web + PWA; Flutter wrapper ([ADR-0005](adr/0005-flutter-wrapper.md)) |
| Rules change by law | Rules stored as settings/tables |

## 2. C4 level 1: system context

```mermaid
flowchart TB
  family([Family / visitor]) -->|search, enquire| T[Taleem360]
  staff([School staff]) -->|manage school| T
  parent([Parent / student]) -->|portal| T
  sa([Platform superadmin]) -->|approve schools| T
  T -.->|SMS, planned live| sms[(SMS gateway)]
  T -.->|payments, planned| pay[(1Bill / JazzCash / Easypaisa / Raast)]
  T -->|one-off legacy import| blob[(Vercel Blob)]
```

## 3. C4 level 2: containers

```mermaid
flowchart LR
  subgraph Client
    B[Browser / PWA]
    F[Flutter app<br/>Win · macOS · Linux · Android]
  end
  subgraph Vercel
    W[Next.js 16 web app<br/>React 19 · App Router]
  end
  subgraph Render
    A[NestJS 12 API<br/>Node 22+ · Docker]
  end
  subgraph Neon
    D[(PostgreSQL)]
  end
  B -->|HTTPS| W
  F -->|HTTPS, web view| W
  W -->|/api/* rewrite| A
  A -->|pg pool, TLS| D
```

- The browser only talks to the web origin. `/api/*` is rewritten to the API, so the bearer token never crosses origins.
- On a single computer (`npm start`) the API uses embedded PGlite instead of Neon.

## 4. C4 level 3: API components

```mermaid
flowchart TB
  req[HTTP request] --> mw[requestContext middleware<br/>X-Request-Id, client IP]
  mw --> h[helmet, CORS, 2 MB body limit]
  h --> g1[ThrottlerGuard]
  g1 --> g2[JwtAuthGuard<br/>user + school status + token version]
  g2 --> g3[RolesGuard<br/>@Roles]
  g3 --> c[Controller + zod validation]
  c --> s[Service]
  s --> acc[AccessService<br/>schoolId, section access, capacity]
  s --> db[DatabaseService<br/>tx via AsyncLocalStorage, audit, counters]
  db --> pg[(PostgreSQL / PGlite)]
  c -. error .-> ef[Global exception filter<br/>error + details, logs request id]
```

| Module | Responsibility |
|---|---|
| `auth` | Login, lockout, change password, sign out everywhere |
| `platform` | Signup, approvals, marketplace, directory import, superadmin analytics |
| `resources` | Generic CRUD for 35 resources from `resource.definitions.ts`, `/meta`, `/options` |
| `students` | Admissions, promotion, ID cards, certificates |
| `attendance` | Student and staff attendance, absence SMS |
| `exams` | Marks, grading, results, publishing |
| `fees` | Challans, payments, reversals, defaulters, collection |
| `payroll` | Payslips, payments |
| `library` | Issue/return, fines |
| `communication` | SMS, notices, leave, complaints |
| `portal` | Parent/student views |
| `dashboard`, `reports`, `admin`, `health` | Dashboards, reports, settings, backups, health and docs |

## 5. Request lifecycle: recording a payment

```mermaid
sequenceDiagram
  participant C as Cashier (web)
  participant W as Next.js
  participant A as API
  participant D as PostgreSQL
  C->>W: POST /api/fees/invoices/42/pay + Idempotency-Key K
  W->>A: rewrite
  A->>A: guards: token valid, tv matches, role accountant
  A->>D: SELECT idempotency_keys WHERE school, K
  alt key seen for this challan
    D-->>A: stored response
    A-->>C: 201 same receipt, replayed true
  else new key
    A->>D: BEGIN
    A->>D: lock challan, check balance and date
    A->>D: doc_counters upsert RETURNING n (receipt no.)
    A->>D: INSERT fee_payments, UPDATE fee_invoices, INSERT audit_log
    A->>D: INSERT idempotency_keys (K, response)
    A->>D: COMMIT
    A-->>C: 201 receipt RCP-000124
  end
```

## 6. Deployment view

```mermaid
flowchart LR
  gh[GitHub repo] -->|push main| v[Vercel build<br/>apps/web]
  gh -->|push main, apps/api/**| r[Render Docker build<br/>apps/api]
  gh -->|push, PR| ci[GitHub Actions<br/>tests + PG17 + web build]
  gh -->|tag app-v*| rel[App release workflow<br/>Flutter builds → GitHub Release]
  v --> r
  r --> n[(Neon PostgreSQL<br/>pooled, sslmode=require)]
```

Environments are described in [environments](../06-deployment/environments.md) and the pipeline in [CI/CD](../06-deployment/ci-cd.md).

## 7. Quality attributes and how they are met

| NFR | Mechanism |
|---|---|
| SEC-TEN-01 isolation | `AccessService.schoolId`, `school_id` filters, ignored body field, FK checks, 404 for foreign rows |
| SEC-RBAC-01 | `@Roles` + resource `read`/`write` + row scopes |
| AUTH-007..009 revocation | `users.token_version` vs JWT `tv`, checked in `JwtAuthGuard` |
| FEE-012 correctness | Idempotency table, counter row, single transaction |
| NFR-REL-01 | `DatabaseService.tx` (AsyncLocalStorage carries the transaction through nested calls) |
| NFR-OPS-02/03 | `/health/ready`, `X-Request-Id`, OpenAPI file with coverage test |
| NFR-OPS-04 | Idempotent `schema.sql` applied at start (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`) |
| NFR-PERF-03 | Paged lists (default 25), indexes on `school_id` and foreign keys |

## 8. Cross-cutting concerns

- **Configuration:** `config/app.config.ts` (`registerAs('app')`); secrets from environment; JWT secret generated into `data/.jwt-secret` when not given.
- **Logging:** Nest logger; unexpected errors logged with the request id and stack trace; no request bodies or personal data in logs.
- **Time:** dates are `YYYY-MM-DD` strings in the school's local day; Sundays are off by default.
- **Money:** whole rupees as integers/numerics.

## 9. Known limitations

- Login lockout and rate-limit counters are in memory: they reset on restart and are per instance. Moving to more than one API instance needs a shared store (see [ADR-0004](adr/0004-hosting.md)).
- Free Render instances sleep when idle; the first request after a sleep is slow.
