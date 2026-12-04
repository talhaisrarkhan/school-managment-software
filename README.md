# Taleem360 — School & College Management System

Complete management software for Pakistani schools and colleges, from Playgroup through Matric and Intermediate to BS. It includes:

- a web portal for every role (admin, principal, teachers, accounts, library, front office, transport, hostel, parents, students),
- an installable web app (PWA),
- iOS and Android apps built from the same code.

- **Logins:** see [LOGINS.md](LOGINS.md)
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

- **Node.js 22.13 or newer** (Node 24 recommended). Taleem360 uses Node's built-in SQLite, so there is no database server to install.
- **macOS, Windows or Linux.**
- **For the mobile apps only:**
  - iOS: Xcode 16 or newer on a Mac.
  - Android: Android Studio with JDK 21.

## Run it on this computer

```bash
cd "/Volumes/New Volume/School Management Software"
```

```bash
npm run setup
```

`npm run setup` installs the dependencies, builds the web app and loads the demo campus. You only need to run it the first time; it stops if demo data already exists.

```bash
npm start
```

Open **http://localhost:5050** and sign in with any login from [LOGINS.md](LOGINS.md).

### Use it from phones and other computers on the school Wi-Fi

```bash
npm run start:lan
```

The server prints a **Network** address such as `http://192.168.1.20:5050`. Open that address in any browser on the same Wi-Fi, or enter it in the mobile app (see below).

### Developer mode (hot reload)

Run each command in its own terminal:

```bash
npm run dev:server
```

```bash
npm run dev:web
```

Then open http://localhost:5173. Vite forwards `/api` to the server on port 5050.

## iOS and Android apps

The native projects are in `web/ios` (Xcode, Swift Package Manager) and `web/android` (Android Studio). App id: `pk.taleem360.app`.

1. Build the web app and copy it into both native projects:

   ```bash
   npm run mobile:sync
   ```

2. Open the project for the platform you want.

   **iOS:**

   ```bash
   npm run mobile:ios
   ```

   In Xcode, choose your Team under *Signing & Capabilities*, pick a simulator or your iPhone, and press Run.

   **Android:**

   ```bash
   npm run mobile:android
   ```

   In Android Studio, wait for Gradle sync, pick an emulator or a phone, and press Run.

3. Point the app at the server. Tap **Server** on the app's sign-in screen and enter the address from `npm run start:lan`, e.g. `http://192.168.1.20:5050`. If you don't enter one, the app uses these defaults:

   | Where the app runs | Default server address |
   |---|---|
   | Android emulator | `http://10.0.2.2:5050` |
   | iOS simulator | `http://localhost:5050` |

Printing (challans, DMCs, payslips, certificates) works in the web portal: use the browser's Print dialog or *Save as PDF*. The mobile apps show a message instead, because iOS and Android web views have no print dialog.

App icons and splash screens are already generated from `web/assets/`. To regenerate them after changing the logo:

```bash
npm run mobile:assets
```

> This computer has no Xcode or Android SDK installed, so the native projects were generated and configured here but not compiled. Compile them on a machine that has Xcode / Android Studio.
>
> For store releases, host the server on HTTPS and remove `NSAllowsArbitraryLoads` from `web/ios/App/App/Info.plist` and cleartext traffic from `web/android/app/src/main/res/xml/network_security_config.xml`.

## Data, backups and demo reset

The database is a single file: `server/data/taleem360.db`.

To back it up, sign in as **admin**, open *Settings*, and choose **Download database backup**. Copies are also kept in `server/data/backups/`.

To wipe everything and reload the demo campus:

```bash
npm run reset-demo
```

This deletes all data.

To start with your own school:

1. Run `npm run setup` to load the demo campus.
2. As admin, edit *Settings* (school name, address, bank, fee rules), *Classes*, *Sections*, *Subjects* and *Fee Structure*.
3. Delete the demo students and staff, or start from a clean database.
4. Turn off *Demo mode*.

## Configuration (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `5050` | API and web port |
| `HOST` | `127.0.0.1` | Set to `0.0.0.0` to allow other devices (what `start:lan` does) |
| `TOKEN_TTL` | `12h` | How long a sign-in lasts |
| `DATA_DIR` | `server/data` | Where the database, backups and secret key live |

## Project layout

```
server/            Node 24 + Express 5 API (node:sqlite)
  src/schema.sql   database tables
  src/resources.js declarative modules → generic CRUD with permissions
  src/routes/      admissions, attendance, exams, fees, payroll, library, portal, reports …
  src/seed.js      demo campus (304 students, 62 staff, 6 months of activity)
web/               React 19 + Vite app (web portal, PWA, Capacitor iOS/Android)
  src/pages/       screens per area (academics, finance, people, comm, portal)
  src/components/  design-system components, charts, print templates
  ios/ android/    native app projects
brand/             logo, app icon and PNG exports
docs/              market survey and blueprint
```

## Security notes

- Passwords are stored as bcrypt hashes. Sign-in uses signed tokens, and repeated wrong passwords lock that username for 10 minutes.
- Every role only sees its own data, and the server enforces this:
  - teachers see their own classes,
  - parents see their own children,
  - transport and hostel staff see their own students.
- Every change is written to the audit log (admin → *Audit Log*).
- Change all demo passwords and turn off demo mode before real use. Keep `server/data/.jwt-secret` private.
