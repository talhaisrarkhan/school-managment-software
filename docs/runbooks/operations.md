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
