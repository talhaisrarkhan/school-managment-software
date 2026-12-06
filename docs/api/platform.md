# Platform API (marketplace, signup, superadmin)

All paths are under `/api`. Errors have the shape `{ "error": string, "details"?: { field: message } }`.

## Public (no sign-in)

| Method | Path | Body / query | Notes |
|---|---|---|---|
| GET | `/public/marketplace` | `city`, `type`, `q`, `featured=1` | Approved schools (public columns only), city and type counts, network totals |
| GET | `/public/marketplace/:slugOrId` | | One approved school, or 404 |
| POST | `/public/marketplace/:id/contact` | `sender_name`, `sender_phone`, `sender_email?`, `program_sought?`, `message` | Creates an inquiry for that school. 400 for an unclaimed directory listing (`is_claimed: 0`). Limited to 15/min per IP |
| POST | `/public/schools/register` | School profile + `admin_name`, `admin_username`, `password` (see `registerSchoolSchema`) | Creates a `Pending` school. Returns 409 if the username is taken. Limited to 8/min per IP |

Signing in (`POST /auth/login`) as the admin of a registration that is not approved yet:
- **Pending:** 403, "awaiting approval".
- **Rejected:** 403, with the reason.
- **Wrong password:** 401, which reveals nothing about the registration.

## Superadmin (role `superadmin`)

| Method | Path | Body / query | Notes |
|---|---|---|---|
| GET | `/superadmin/dashboard` | | Totals, approval queue, growth, type/city mix, recent inquiries and activity |
| GET | `/superadmin/reports` | | Per-school and per-city reporting |
| GET | `/superadmin/schools` | `status`, `city`, `type`, `q` | `{ rows, cities }` |
| GET | `/superadmin/schools/:id` | | `{ school, inquiries, users }` |
| POST | `/superadmin/schools` | `createSchoolSchema` | Adds a school, normally `Approved`. Returns generated admin credentials once, if any |
| PUT | `/superadmin/schools/:id` | Any subset of `updateSchoolSchema` | Partial: fields not sent are unchanged. `status` can approve, suspend or reject. Giving a directory listing an admin login claims it |
| POST | `/superadmin/schools/:id/approve` | | Creates the admin login from the signup details and seeds default settings, grading and fee heads |
| POST | `/superadmin/schools/:id/reject` | `reason?` | |
| DELETE | `/superadmin/schools/:id` | | Deletes the school, its users and all its data (cascade) |
| GET | `/superadmin/inquiries` | `status`, `school_id`, `q` | All marketplace inquiries |
| PUT | `/superadmin/inquiries/:id` | `status` (`New`, `Contacted`, `Resolved`) | |

## School staff (roles `admin`, `principal`, `receptionist`)

| Method | Path | Notes |
|---|---|---|
| GET | `/school-inquiries` | Only the caller's school |
| PUT | `/school-inquiries/:id` | 404 for another school's inquiry |
| PUT | `/settings` | Profile fields (name, tagline, address, city, phone, email, website…) also update the marketplace listing |

## Listing fields

Public school objects also carry:

| Field | Meaning |
|---|---|
| `logo_url`, `cover_image_url` | `https://` picture addresses (or `null`), normally on the school's own website |
| `gallery` | Array of up to 12 `https://` picture addresses |
| `source_url` | The official page a directory listing was made from |
| `is_claimed` | `1` for schools on Taleem360; `0` for directory listings, which have no logins and accept no inquiries |

Superadmins set them in `createSchoolSchema` / `updateSchoolSchema`. Addresses must be `https://` without spaces, quotes or angle brackets.
