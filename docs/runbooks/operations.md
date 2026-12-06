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

- The database is `apps/api/data/ilmora.db`.
- Copy the `apps/api/data/` folder (it includes `.jwt-secret`) while the API is stopped, or download a consistent copy with `GET /api/admin/backup` as the superadmin. School admins cannot download backups, because the file holds every school's data.
- Keep backups private: they contain every school's data.

## Hosted deployment (Vercel + Railway)

The web app runs on Vercel; the API and its SQLite database run on Railway from `apps/api/Dockerfile`.

**API (Railway)**

1. New service from the repository, root directory `apps/api`, built with the Dockerfile.
2. Attach a volume mounted at `/data` (the image sets `DATA_DIR=/data`). Without a volume every redeploy erases all data.
3. Variables: `JWT_SECRET` (long random string), `TRUST_PROXY=2`, `CORS_ORIGINS=https://<your-vercel-domain>`, and for the first boot only `BOOTSTRAP_SUPERADMIN_USERNAME` / `BOOTSTRAP_SUPERADMIN_PASSWORD`. Railway provides `PORT`; the image listens on `0.0.0.0`.
4. Generate a public domain, check `https://<railway-domain>/api/health`, sign in as the superadmin, then delete the two bootstrap variables.

**Web (Vercel)**

1. Import the repository with root directory `apps/web`.
2. Set `API_URL=https://<railway-domain>` **before** the first build: the `/api` rewrite is fixed at build time, so redeploy after changing it.

Back up the volume regularly with `GET /api/admin/backup`; a single SQLite file suits one API instance only, so do not scale the service horizontally.
