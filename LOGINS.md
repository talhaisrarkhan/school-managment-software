# Taleem360 — Signing in

Open **http://localhost:3000** after `npm start` (see [README.md](README.md)).

| Page | Who it is for |
|---|---|
| `/` | Anyone: the city-wise marketplace of schools and academies |
| `/schools/<name-city>` | Anyone: one school's public profile, website and contact options |
| `/signup` | A school or academy applying to join the platform |
| `/login` | Superadmin, school staff, parents and students |

There is **no demo data and there are no default passwords.** Accounts are created like this:

## 1. Platform superadmin

Created once from the command line:

```bash
BOOTSTRAP_SUPERADMIN_USERNAME=superadmin BOOTSTRAP_SUPERADMIN_PASSWORD='choose-a-strong-one' npm run bootstrap
```

If you leave out the password, bootstrap generates one and prints it once. To change a forgotten superadmin password:

```bash
BOOTSTRAP_SUPERADMIN_PASSWORD='new-password' npm run bootstrap -- --reset-password
```

## 2. School administrator

- **Self-service:** the school fills in `/signup` and chooses its admin username and password. Until the superadmin approves the request, signing in with those details shows "awaiting approval". After approval the same login opens the school's portal.
- **Added by the superadmin:** *Schools & Approvals → Add School / Academy*. Set an admin username, and optionally a password. If you leave the password empty, one is generated and shown once.

## 3. Staff, students and parents of a school

The school's admin creates them in *Users & Logins*:

- **Generate logins** creates logins in bulk for students, parents or staff who don't have one yet. Each gets a random password, and the list can be printed or downloaded.
- **Reset password** gives a user a new password, shown once.
- **Add user** creates a single login linked to a staff, student or parent record.

| Person | Username pattern |
|---|---|
| Student | Admission number, lower case |
| Parent | Father's CNIC, digits only |
| Staff | Employee number, lower case |

Usernames are unique across the whole platform.
