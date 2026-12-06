# Marketplace and superadmin

## For families (public)

- `/`: search schools and academies by name, board or program, and filter by city and institution type. Results are grouped city-wise, with featured schools first.
- `/schools/<name-city>`: a shareable profile with:
  - about, programs, fee range, board, established year, students and staff;
  - buttons to open the official website, call, chat on WhatsApp or email;
  - campus photos and the school's logo;
  - an inquiry form. Inquiries go straight to that school's *School Inquiries* screen.

## For schools and academies

1. **Apply:** `/signup` with the school's profile, contact details and the admin login it wants.
2. **Wait for approval:** signing in shows "awaiting approval" until the superadmin decides. A declined request shows the reason.
3. **After approval:**
   - the school appears on the marketplace;
   - its admin signs in to the full management system: admissions, attendance, exams, fees, payroll, library, transport, hostel and the parent/student portal;
   - the profile can be edited in *Settings*, and changes show on the marketplace;
   - marketplace messages arrive in *School Inquiries*.

## For the platform superadmin

- **Overview & Analytics:**
  - totals for schools, pending requests, cities, inquiries, students, staff and portal accounts;
  - the approval rate;
  - registrations and inquiries over 6 months;
  - the mix by institution type and by city;
  - the approval queue and recent activity.
- **Schools & Approvals:**
  - filter by status, city and type;
  - approve, decline, suspend or reactivate a school;
  - add a school directly; edit any field (partial edits only change what you touch);
  - feature a school on the marketplace;
  - delete a school with all its data.
- **Platform Reports:** city-wise and per-school reporting.
- **Marketplace Inquiries:** every inquiry across schools.
- **Audit Log:** who did what on the platform.

A superadmin does not see a school's students, fees or other records, only counts.

## Directory listings (schools not on Taleem360 yet)

The marketplace can list institutions before they join, from public facts on their official websites: name, address, phone, email, levels, history and the addresses of pictures on their site. The files are in `apps/api/src/modules/platform/directory/` (now: `abbottabad.json`, 7 institutions, collected 2026-12-06).

- **Loading:** `DIRECTORY_SEED=abbottabad` imports the file when the API starts. Each listing is imported once (`directory_imports`), so later edits and deletions by the superadmin stay.
- **What visitors see:** the profile with a "Listed from official website" badge and a photo credit. There is no Taleem360 inquiry form; visitors call or open the school's website instead.
- **Pictures:** shown from the school's own server (not copied), `https://` only. If a picture stops loading, the card falls back to the school's colour and initials.
- **Claiming:** when a school asks, the superadmin opens it in *Schools & Approvals* and sets an admin username and password. The listing becomes the school's: it can sign in, edit its profile and receive inquiries.
- **Corrections and removal:** edit or delete the listing in *Schools & Approvals*. Respond promptly to any school that asks to be corrected or removed, and ask permission before featuring a school's photos in promotion.

## App downloads (`/download`)

Public page listing the Taleem360 apps: Windows, macOS, Linux and Android files (built by `apps/flutter`, published as GitHub Release assets by `.github/workflows/app-release.yml`), iPhone/iPad (add the website to the home screen) and the web app. The visitor's own system is highlighted.

- `GET /download/<file>`: only the six known file names (`apps/web/src/lib/app-files.js`) are accepted; the route checks the file exists in the latest release and redirects (307) to it, otherwise back to `/download?missing=<os>&reason=not-built|unreachable|unknown`. The notice text is built from a fixed list, never from the query string.
- `GET /download/version.json`: the release manifest (`version`, `build`, `files`) the installed apps read to offer updates; 404 JSON when no release exists.
- No tenant data is involved; the page and routes are public and read nothing from the API.
