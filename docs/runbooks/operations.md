# Operations runbook

## First run

```bash
npm run setup     # install, build both apps, then: npm run bootstrap
npm start         # web on :3000, API on :5050
```

`npm run bootstrap` creates the first superadmin. Set `BOOTSTRAP_SUPERADMIN_USERNAME` and `BOOTSTRAP_SUPERADMIN_PASSWORD` in the environment, or let it generate and print a password once. Bootstrap does nothing if a superadmin already exists.

Forgotten superadmin password:

```bash
BOOTSTRAP_SUPERADMIN_PASSWORD='new-password' npm run bootstrap -- --reset-password
```

## Tests

```bash
npm test          # builds the API, then runs the platform, workflows and security e2e suites (52 tests)
```

## Suspending or removing a school

- **Suspend:** *Schools & Approvals → Suspend*. The school's users are signed out at their next request, and the school disappears from the marketplace. **Activate** restores access; users the school had disabled stay disabled.
- **Delete:** removes the school, its logins and all its records permanently. Take a backup first (see below).

## Backups

- Production data is in **Neon** PostgreSQL. Neon keeps a point-in-time history (restore or branch from any moment inside the plan's history window: Neon console ▸ project ▸ *Backup & Restore*).
- For an extra copy, download every table as gzip-compressed JSON with `GET /api/admin/backup` as the superadmin (*Overview & Analytics → Backup*). School admins cannot download backups, because the file holds every school's data. A plain `pg_dump "$DATABASE_URL"` works too.
- Without `DATABASE_URL` (one computer) the data is in `apps/api/data/pgdata`: copy the `apps/api/data/` folder (it includes `.jwt-secret`) while the API is stopped.
- Keep backups private: they contain every school's data.

## Hosted deployment (Vercel + Render)

Live: website https://taleem360-schools.vercel.app (also https://ilmora-schools.vercel.app; Vercel project `ilmora-schools`, root `apps/web`), API https://ilmora-api-suuz.onrender.com (Render service `ilmora-api-suuz` from the Blueprint `render.yaml`).

**API (Render)**

1. Render ▸ New ▸ Blueprint ▸ this repository. `render.yaml` creates the Docker web service `ilmora-api` from `apps/api/Dockerfile` (free plan).
2. When prompted, enter `DATABASE_URL` (the Neon **pooled** connection string), `BOOTSTRAP_SUPERADMIN_PASSWORD` (first superadmin, username `superadmin`) and, only while moving off SQLite, `BLOB_READ_WRITE_TOKEN`.
3. All data is in PostgreSQL, so the free plan's temporary disk holds nothing that matters. On the first start against an empty database the API copies the former SQLite data across once (from `DATA_DIR/ilmora.db`, or the last copy in the private Vercel Blob store `ilmora-data`) and logs `Imported N rows…`. If that copy cannot be read the API refuses to start rather than start empty. Afterwards `BLOB_READ_WRITE_TOKEN` can be deleted. Without `DATABASE_URL` the API refuses to start on Render (its disk is temporary), so a deploy made before the variable is set fails and Render keeps the previous version running.
4. Check `https://ilmora-api-suuz.onrender.com/api/health`, sign in, change the superadmin password, then delete `BOOTSTRAP_SUPERADMIN_PASSWORD`.
5. For real schools use a paid Render plan (no sleeping) and a Neon plan with enough history for your recovery needs.

**Web (Vercel)**

`API_URL=https://ilmora-api-suuz.onrender.com` is set on the project. The `/api` rewrite is fixed at build time: redeploy after changing it (`vercel deploy --prod` in `apps/web`).

The first request after the free API has slept takes up to a minute while Render starts it. Neon also suspends an idle database; the first query after that takes a few seconds. Several API instances can share the database (the login lock-out counter is per instance).

## App releases (desktop & Android)

1. Push a tag `app-vX.Y.Z` (or *Actions ▸ App release ▸ Run workflow*). `.github/workflows/app-release.yml` builds Windows, macOS, Linux and Android from `apps/flutter`, writes `version.json` and publishes a GitHub Release with all files.
2. Check https://taleem360-schools.vercel.app/download/version.json shows the new version, and that each *Download* button on `/download` starts the file.
3. Android releases must be signed with the same key every time (secrets `ANDROID_KEYSTORE_*`, see apps/flutter/README.md); without them the APK uses a debug key.
4. A missing file sends visitors back to `/download` with a notice; nothing else breaks.
