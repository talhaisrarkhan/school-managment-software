# Taleem360 — School & Academy Marketplace + Campus Management

Taleem360 (formerly Taleem360) does two jobs:

1. **Marketplace (public):** families find verified schools, colleges, academies and coaching centres city by city. They can open a school's official website, or call, WhatsApp, email or send an inquiry from the app.
2. **Management system (per school):** each approved school runs admissions, attendance, exams, fees, payroll, library, transport, hostel and a parent/student portal. Every school's data is isolated from every other school's.

A school joins by submitting a registration request at `/signup`. The platform **superadmin** approves or declines it, and can also add, edit, suspend or delete schools and see platform-wide analytics.

The system covers Pakistani institutions from Playgroup through Matric and Intermediate to BS.

- **Signing in / first superadmin:** [LOGINS.md](LOGINS.md)
- **How tenancy and the marketplace boundary work:** [docs/architecture/multi-tenancy.md](docs/architecture/multi-tenancy.md)
- **Platform API:** [docs/api/platform.md](docs/api/platform.md) · **Features:** [docs/features/marketplace-and-superadmin.md](docs/features/marketplace-and-superadmin.md) · **Operations:** [docs/runbooks/operations.md](docs/runbooks/operations.md)
- **Market survey:** [docs/01-Market-Survey.md](docs/01-Market-Survey.md)
- **Blueprint:** [docs/02-Blueprint.md](docs/02-Blueprint.md)
- **Full documentation (phases 0–7: charter, requirements, design, testing, deployment, maintenance):** [docs/README.md](docs/README.md)
- **API contract:** [OpenAPI 3.1](apps/api/src/docs/openapi.yaml), also served at `/api/docs/openapi.yaml`
- **Changes:** [CHANGELOG.md](CHANGELOG.md) · **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md)

## What's inside

| Area | Modules |
|---|---|
| Front office | Admission enquiries, visitor book, complaints, admissions, certificates (SLC / character / bonafide) |
| Students | Records with B-Form/CNIC validation, parents, promotion, ID cards, profile with attendance / results / fees |
| Academics | Sessions, classes, sections, subjects, teacher allocation, timetable, homework diary |
| Attendance | Daily marking with SMS to parents, monthly register, staff attendance |
| Exams | Exams, date sheet, marks entry, results with positions, DMC result cards. Grading: IBCC 2026 (40% pass), legacy BISE (33%), HEC GPA for BS — all editable |
| Fees | Fee heads and structures, monthly challans with arrears, concessions, capped late fine and library fines, 3-part bank challan with Kuickpay/1Bill number, retry-safe payments, receipts, admin-only payment reversal, defaulters with SMS reminders, collection reports |
| Accounts & HR | Expenses, other income, inventory, staff, leave approvals, payroll with EOBI and income-tax slabs, payslips |
| Library / Transport / Hostel | Catalogue, issue/return and fines; routes and vehicles; hostels, rooms and residents |
| Communication | Notice board, events & holidays, SMS alerts (simulated and logged until a gateway is connected) |
| Parent & student portal | Child switcher, attendance calendar, timetable, homework, results, date sheet, fee challans, library |
| Admin | Users & logins (bulk generation, password reset), settings, database backup, audit log, reports |

## Requirements

- **Node.js 22.13 or newer** (Node 24 recommended).
- **Database:** PostgreSQL. Hosted deployments set `DATABASE_URL` (Neon in production). Without it the API runs an embedded PostgreSQL (PGlite) in `apps/api/data/pgdata`, so a single computer needs no database server.
- **macOS, Windows or Linux.**
- **For the mobile apps only:**
  - iOS: Xcode 16 or newer on a Mac.
  - Android: Android Studio with JDK 21.

## Architecture

Taleem360 is two apps that run side by side:

| App | Stack | Port | Role |
|---|---|---|---|
| `apps/api` | NestJS 12 · TypeScript · PostgreSQL (`pg`, or PGlite when `DATABASE_URL` is unset) | 5050 | REST API under `/api`: auth, permissions, all business rules, database |
| `apps/web` | Next.js 16 App Router · React 19 | 3000 | Web portal. `/api/*` is proxied to the API, so the browser talks to one origin |

How the API is organised (`apps/api/src`):

- `config/`: typed configuration (`registerAs('app')`). It reads `.env`, and the JWT secret is auto-generated in `data/.jwt-secret`.
- `common/`: guards (JWT → roles), decorators (`@Public`, `@Roles`, `@CurrentUser`), a global exception filter (`{error, details}`), zod validation and utilities.
- `database/`: `DatabaseService` over PostgreSQL (`drivers.ts`: Neon/Postgres pool or embedded PGlite), with transactions that follow the async call chain, settings, audit and backup; `schema.sql` is applied on every start; `legacy-import.ts` moves a former SQLite database across once.
- `modules/`: one Nest module per area (auth, students, attendance, exams, fees, payroll, library, communication, portal, dashboard, reports, admin, plus generic `resources` CRUD).

Security defaults:
- helmet headers and a CORS allowlist;
- a global rate limit of 300/min (10/min on login), with a 10-minute lock after repeated failed sign-ins;
- a 2 MB body limit, bcrypt passwords (8+ characters with a letter and a digit) and HS256 tokens with a version number, so a password change or reset, deactivation, role change or *Sign out everywhere* ends sessions at once;
- role checks on every route;
- `/api/health` (liveness), `/api/health/ready` (database) and an `X-Request-Id` on every response.

How the web app is organised (`apps/web/src`):

- `app/`: routes. `app/(portal)/**/page.jsx` holds the signed-in screens, and `app/login` is the sign-in page.
- `components/`: the app shell (sidebar, topbar, Ctrl/Cmd+K quick search), `Screen` (role check plus page transition), and the UI kit, tables, forms, charts and print templates.
- `features/`: the screens by area (academics, finance, people, comm, portal).
- `lib/`: the API client, auth context, menu and route→role table.
- `styles/`: Crimson Noir design tokens, base, layout, components, login, marketplace, effects (motion) and print. `lib/cn-motion.js` holds the reveal, scroll-words, typing-eyebrow and spotlight helpers. `lib/theme-boot.js` and `lib/theme.js` drive the light/dark mode and accent colour chosen from `components/ThemeMenu.jsx`.

## Run it on this computer

```bash
npm run setup      # first time: install both apps, build them, create the first superadmin (see LOGINS.md)
npm start          # runs the API (5050) and the web portal (3000)
```

Open **http://localhost:3000** and sign in with any login from [LOGINS.md](LOGINS.md).

### Use it from phones and other computers on the school Wi-Fi

```bash
npm run start:lan
```

The web portal is at `http://<this-computer-ip>:3000`, and the mobile apps use the API at `http://<this-computer-ip>:5050`.

### Developer mode (hot reload)

```bash
npm run dev        # both apps with watch / fast refresh
```

You can also run them separately with `npm run dev:api` and `npm run dev:web`.

## Desktop and mobile apps

`apps/flutter` is one Flutter app for **Windows, macOS, Linux and Android** that opens the full Taleem360 website in its own window (every dashboard, always the server's current version), with downloads, printing, file uploads, offline screen and update checks handled natively. iPhone and iPad users add the website to the home screen.

- Visitors get the apps from **`/download`** on the website (linked in the public nav, the footer and the sign-in page). `/download/<file>` redirects to the file in the latest **GitHub Release** of this public repository, or back to `/download` with a notice when it has not been published yet.
- To publish a release, push a tag such as `app-v1.0.0` (or run *Actions ▸ App release*). `.github/workflows/app-release.yml` builds every system, writes `version.json` and creates the release; installed apps read `/download/version.json` and offer the update.
- Build, signing and test details: [apps/flutter/README.md](apps/flutter/README.md).

The older Capacitor projects in `legacy/web` (previous Vite client) are kept for reference only.

## Data and backups

- All schools live in one PostgreSQL database, each isolated by `school_id`: Neon in production (`DATABASE_URL`), or the embedded PostgreSQL in `apps/api/data/pgdata` on a single computer.
- **Moving from the old SQLite version:** on the first start with an empty PostgreSQL database, `apps/api/data/ilmora.db` (or the last Vercel Blob copy) is copied across automatically, ids included. The SQLite file is left untouched.
- **Backups:** Neon keeps its own point-in-time history. The superadmin can also download every table as gzip-compressed JSON from *Overview & Analytics → Backup* (`GET /api/admin/backup`). A backup contains every school's data, so keep it private.
- There is no demo data. To try the system:
  1. register a school at `/signup`;
  2. approve it as the superadmin;
  3. sign in as that school's admin.

## Tests

```bash
npm test     # API end-to-end tests, then the web tests
```

The tests run against throwaway databases. The API has seven suites, 93 tests in all, and the web app 13 tests. CI repeats the API suites on PostgreSQL 17. Requirement IDs in test names (for example `FEE-013`) link to the [SRS](docs/01-requirements/SRS.md) and the [traceability matrix](docs/05-testing/test-cases-and-traceability.md).

- `platform`:
  - signup and approval;
  - marketplace privacy;
  - partial edits;
  - suspension and deletion;
  - superadmin permissions;
  - backup access.
- `workflows`:
  - fills every management module in two schools and checks that neither can read, list, edit or delete the other's rows;
  - runs admission, fees and payment, attendance, marks and results, payroll, library, certificates, and the parent portal and leave;
  - probes every endpoint that takes an ID with the other school's IDs.
- `security`:
  - 401 on all private routes, including forged and `alg=none` tokens;
  - role checks;
  - injection-style input;
  - malformed and oversized bodies;
  - security headers and CORS;
  - login lockout.
- `directory`: Abbottabad listings are imported once, public and unclaimed (no logins, no inquiry form); picture addresses are validated; deleted listings stay deleted; claiming gives the school its login and inbox.
- `cloud-backup`: the data archive round-trips, and unsafe or foreign archives are refused.
- `flows` (release 2.2): password policy and session revocation, section capacity, marks subjects, attendance SMS, retry-safe and concurrent payments, payment reversal, library fines on challans, staff leave, audit detail, readiness, request ids.
- `postgres`: the database driver on real PostgreSQL (placeholders, transactions, types, TLS, legacy import).
- `security` also checks that the OpenAPI file lists every route.

## Configuration (environment variables)

API (`apps/api/.env`, see `.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `5050` | API port |
| `HOST` | `127.0.0.1` | `0.0.0.0` allows other devices (what `start:lan` does) |
| `CORS_ORIGINS` | `http://localhost:3000` | Browser origins allowed to call the API directly |
| `TOKEN_TTL` | `12h` | How long a sign-in lasts |
| `DATABASE_URL` | embedded PGlite | PostgreSQL connection string (Neon: the pooled URL with `?sslmode=require`) |
| `DATABASE_POOL_SIZE` | `10` | Connections the API keeps open to PostgreSQL |
| `DATA_DIR` | `apps/api/data` | Embedded database (without `DATABASE_URL`) and the secret key |
| `JWT_SECRET` | generated in `DATA_DIR/.jwt-secret` | Token signing key. Set it explicitly in hosted deployments |
| `TRUST_PROXY` | `loopback` | Proxies whose `X-Forwarded-For` is trusted (used for rate limits and the audit IP). Use `2` behind Vercel → Render |
| `BLOB_READ_WRITE_TOKEN` / `CLOUD_BACKUP_PATH` | off / `ilmora/data.bin` | Where the one-time move from SQLite finds the last cloud copy of the old data. Not needed afterwards |
| `LEGACY_SQLITE_PATH` / `LEGACY_IMPORT` | `DATA_DIR/ilmora.db` / on | Old SQLite file to import into an empty PostgreSQL database; `off` skips it |
| `DIRECTORY_SEED` | — | Directory files to import as unclaimed marketplace listings, e.g. `abbottabad` (see docs/features/marketplace-and-superadmin.md) |
| `BOOTSTRAP_SUPERADMIN_USERNAME` / `_PASSWORD` / `_NAME` / `_EMAIL` | — | First superadmin, read by `npm run bootstrap`. Remove after first use |

Web (`apps/web/.env.example`): `API_URL` (default `http://127.0.0.1:5050`) is where Next.js proxies `/api` and reads public school profiles for `/schools/[slug]`. `DOWNLOAD_REPO` (default `talhaisrarkhan/school-managment-software`) or `DOWNLOAD_BASE` (any https folder) is where `/download/<file>` finds the app files.

## Name

The platform was renamed from *Ilmora* to **Taleem360**. Stored identifiers keep the old name so existing data and deployments keep working: the former SQLite file `ilmora.db` (imported once into PostgreSQL), the backup format magic `ILMORA-DATA-1`, the cloud backup path `ilmora/data.bin`, the Blob store `ilmora-data`, the Render service `ilmora-api-suuz` and the Vercel project `ilmora-schools` (both https://taleem360-schools.vercel.app and https://ilmora-schools.vercel.app serve the site).

## Project layout

```
apps/api/       NestJS API (see Architecture)
apps/web/       Next.js web portal (marketplace, dashboards, /download)
apps/flutter/   desktop & Android app (the website in its own window)
scripts/run.mjs runs both apps together
legacy/         previous Express + Vite version, including the Capacitor iOS/Android projects
brand/          logo, app icon and PNG exports
docs/           phase 0–7 documentation (see docs/README.md), runbooks, market survey and blueprint
```

## Security notes

- Passwords are stored as bcrypt hashes and need 8+ characters with a letter and a digit. Sign-in uses signed tokens that end when the password changes, the user is deactivated or their role changes; repeated wrong passwords lock that username for 10 minutes.
- Every role only sees its own data, and the server enforces this:
  - teachers see their own classes,
  - parents see their own children,
  - transport and hostel staff see their own students.
- Every school is a separate tenant:
  - the school is taken from the signed-in user on the server, never from the request;
  - another school's records answer 404;
  - suspending a school cuts its sessions at once.
- Public marketplace endpoints return approved schools only, with public fields only. They are rate-limited.
- Every change is written to the audit log, with old and new values and the client IP.
- Payments are never edited: an admin reverses them with a reason, and the reversal is logged.
- Threat model and privacy design: [docs/03-design/security.md](docs/03-design/security.md).
- There are no default passwords. Keep `apps/api/data/.jwt-secret` and backups private (both are git-ignored).
