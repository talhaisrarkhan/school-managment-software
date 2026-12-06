# Ilmora — School & Academy Marketplace + Campus Management

Ilmora (formerly Taleem360) does two jobs:

1. **Marketplace (public):** families find verified schools, colleges, academies and coaching centres city by city. They can open a school's official website, or call, WhatsApp, email or send an inquiry from the app.
2. **Management system (per school):** each approved school runs admissions, attendance, exams, fees, payroll, library, transport, hostel and a parent/student portal. Every school's data is isolated from every other school's.

A school joins by submitting a registration request at `/signup`. The platform **superadmin** approves or declines it, and can also add, edit, suspend or delete schools and see platform-wide analytics.

The system covers Pakistani institutions from Playgroup through Matric and Intermediate to BS.

- **Signing in / first superadmin:** [LOGINS.md](LOGINS.md)
- **How tenancy and the marketplace boundary work:** [docs/architecture/multi-tenancy.md](docs/architecture/multi-tenancy.md)
- **Platform API:** [docs/api/platform.md](docs/api/platform.md) · **Features:** [docs/features/marketplace-and-superadmin.md](docs/features/marketplace-and-superadmin.md) · **Operations:** [docs/runbooks/operations.md](docs/runbooks/operations.md)
- **Market survey:** [docs/01-Market-Survey.md](docs/01-Market-Survey.md)
- **Blueprint:** [docs/02-Blueprint.md](docs/02-Blueprint.md)

## What's inside

| Area | Modules |
|---|---|
| Front office | Admission enquiries, visitor book, complaints, admissions, certificates (SLC / character / bonafide) |
| Students | Records with B-Form/CNIC validation, parents, promotion, ID cards, profile with attendance / results / fees |
| Academics | Sessions, classes, sections, subjects, teacher allocation, timetable, homework diary |
| Attendance | Daily marking with SMS to parents, monthly register, staff attendance |
| Exams | Exams, date sheet, marks entry, results with positions, DMC result cards. Grading: IBCC 2026 (40% pass), legacy BISE (33%), HEC GPA for BS — all editable |
| Fees | Fee heads and structures, monthly challans with arrears, concessions, capped late fine, 3-part bank challan with Kuickpay/1Bill number, receipts, defaulters with SMS reminders, collection reports |
| Accounts & HR | Expenses, other income, inventory, staff, leave approvals, payroll with EOBI and income-tax slabs, payslips |
| Library / Transport / Hostel | Catalogue, issue/return and fines; routes and vehicles; hostels, rooms and residents |
| Communication | Notice board, events & holidays, SMS alerts (simulated and logged until a gateway is connected) |
| Parent & student portal | Child switcher, attendance calendar, timetable, homework, results, date sheet, fee challans, library |
| Admin | Users & logins (bulk generation, password reset), settings, database backup, audit log, reports |

## Requirements

- **Node.js 22.13 or newer** (Node 24 recommended). Ilmora uses Node's built-in SQLite, so there is no database server to install.
- **macOS, Windows or Linux.**
- **For the mobile apps only:**
  - iOS: Xcode 16 or newer on a Mac.
  - Android: Android Studio with JDK 21.

## Architecture

Ilmora is two apps that run side by side:

| App | Stack | Port | Role |
|---|---|---|---|
| `apps/api` | NestJS 12 · TypeScript · Node `node:sqlite` | 5050 | REST API under `/api`: auth, permissions, all business rules, database |
| `apps/web` | Next.js 16 App Router · React 19 | 3000 | Web portal. `/api/*` is proxied to the API, so the browser talks to one origin |

How the API is organised (`apps/api/src`):

- `config/`: typed configuration (`registerAs('app')`). It reads `.env`, and the JWT secret is auto-generated in `data/.jwt-secret`.
- `common/`: guards (JWT → roles), decorators (`@Public`, `@Roles`, `@CurrentUser`), a global exception filter (`{error, details}`), zod validation and utilities.
- `database/`: `DatabaseService` wrapping `node:sqlite`, with transactions, settings, audit and backup.
- `modules/`: one Nest module per area (auth, students, attendance, exams, fees, payroll, library, communication, portal, dashboard, reports, admin, plus generic `resources` CRUD).

Security defaults:
- helmet headers and a CORS allowlist;
- a global rate limit of 300/min (10/min on login), with a 10-minute lock after repeated failed sign-ins;
- a 2 MB body limit, bcrypt passwords and HS256 tokens;
- role checks on every route.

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

## iOS and Android apps

> The Capacitor projects are still in `legacy/web` and build the previous Vite client. Run the commands below from `legacy/web` (`npx cap sync`, `npx cap open ios|android`). Point the apps at the new API (port 5050): its endpoints are compatible.

The native projects are in `legacy/web/ios` (Xcode, Swift Package Manager) and `legacy/web/android` (Android Studio). App id: `pk.taleem360.app`.

1. Build the web app and copy it into both native projects:

   ```bash
   npm run cap:sync --prefix legacy/web
   ```

2. Open the project for the platform you want.

   **iOS:**

   ```bash
   cd legacy/web && npx cap open ios
   ```

   In Xcode, choose your Team under *Signing & Capabilities*, pick a simulator or your iPhone, and press Run.

   **Android:**

   ```bash
   cd legacy/web && npx cap open android
   ```

   In Android Studio, wait for Gradle sync, pick an emulator or a phone, and press Run.

3. Point the app at the server. Tap **Server** on the app's sign-in screen and enter the address from `npm run start:lan`, e.g. `http://192.168.1.20:5050`. If you don't enter one, the app uses these defaults:

   | Where the app runs | Default server address |
   |---|---|
   | Android emulator | `http://10.0.2.2:5050` |
   | iOS simulator | `http://localhost:5050` |

Printing (challans, DMCs, payslips, certificates) works in the web portal: use the browser's Print dialog or *Save as PDF*. The mobile apps show a message instead, because iOS and Android web views have no print dialog.

App icons and splash screens are already generated from `legacy/web/assets/`. To regenerate them after changing the logo:

```bash
npm run native-assets --prefix legacy/web
```

> This computer has no Xcode or Android SDK installed, so the native projects were generated and configured here but not compiled. Compile them on a machine that has Xcode / Android Studio.
>
> For store releases, host the server on HTTPS and remove `NSAllowsArbitraryLoads` from `legacy/web/ios/App/App/Info.plist` and cleartext traffic from `legacy/web/android/app/src/main/res/xml/network_security_config.xml`.

## Data and backups

- The database is a single file, `apps/api/data/ilmora.db`. It holds all schools, each isolated by `school_id`.
- **Backups:** the superadmin can download a consistent copy from *Overview & Analytics → Backup*. Copies are also kept in `apps/api/data/backups/`. A backup contains every school's data, so keep it private.
- There is no demo data. To try the system:
  1. register a school at `/signup`;
  2. approve it as the superadmin;
  3. sign in as that school's admin.

## Tests

```bash
npm test     # API end-to-end tests
```

The tests run against throwaway databases. There are five suites, 64 tests in all:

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

## Configuration (environment variables)

API (`apps/api/.env`, see `.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `5050` | API port |
| `HOST` | `127.0.0.1` | `0.0.0.0` allows other devices (what `start:lan` does) |
| `CORS_ORIGINS` | `http://localhost:3000` | Browser origins allowed to call the API directly |
| `TOKEN_TTL` | `12h` | How long a sign-in lasts |
| `DATA_DIR` | `apps/api/data` | Database, backups and secret key |
| `JWT_SECRET` | generated in `DATA_DIR/.jwt-secret` | Token signing key. Set it explicitly in hosted deployments |
| `TRUST_PROXY` | `loopback` | Proxies whose `X-Forwarded-For` is trusted (used for rate limits). Use `2` behind Vercel → Railway |
| `BLOB_READ_WRITE_TOKEN` / `CLOUD_BACKUP_PATH` / `CLOUD_BACKUP_INTERVAL_SECONDS` | off / `ilmora/data.bin` / `120` | Keeps a copy of `DATA_DIR` in a private Vercel Blob store and restores it on an empty disk (Render free plan) |
| `DIRECTORY_SEED` | — | Directory files to import as unclaimed marketplace listings, e.g. `abbottabad` (see docs/features/marketplace-and-superadmin.md) |
| `BOOTSTRAP_SUPERADMIN_USERNAME` / `_PASSWORD` / `_NAME` / `_EMAIL` | — | First superadmin, read by `npm run bootstrap`. Remove after first use |

Web: `API_URL` (default `http://127.0.0.1:5050`) is where Next.js proxies `/api` and reads public school profiles for `/schools/[slug]`.

## Project layout

```
apps/api/       NestJS API (see Architecture)
apps/web/       Next.js web portal
scripts/run.mjs runs both apps together
legacy/         previous Express + Vite version, including the Capacitor iOS/Android projects
brand/          logo, app icon and PNG exports
docs/           architecture, API, features, runbooks, market survey and blueprint
```

## Security notes

- Passwords are stored as bcrypt hashes. Sign-in uses signed tokens, and repeated wrong passwords lock that username for 10 minutes.
- Every role only sees its own data, and the server enforces this:
  - teachers see their own classes,
  - parents see their own children,
  - transport and hostel staff see their own students.
- Every school is a separate tenant:
  - the school is taken from the signed-in user on the server, never from the request;
  - another school's records answer 404;
  - suspending a school cuts its sessions at once.
- Public marketplace endpoints return approved schools only, with public fields only. They are rate-limited.
- Every change is written to the audit log.
- There are no default passwords. Keep `apps/api/data/.jwt-secret` and backups private (both are git-ignored).
