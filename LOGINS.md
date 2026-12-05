# Taleem360 — Demo logins

Open **http://localhost:3000** after starting both apps with `npm run start` (see [README.md](README.md)).
On the sign-in page you can also tap a role under **Demo campus** to fill in its login.

> These are demo passwords for the sample campus "Crescent Model School & College, Lahore".
> Before real use, change them: sign in as **admin** → *Users & Logins* → reset each password, or run `npm run reset-demo` only on a test copy. Turn off the demo login buttons in *Settings → Demo mode*.

## Staff portals

| Portal | Username | Password | Person (demo) | What they can do |
|---|---|---|---|---|
| Administrator | `admin` | `Admin@123` | Usman Ghani, IT Administrator | Everything: setup, users & logins, settings, backups, audit log |
| Principal | `principal` | `Principal@123` | Prof. Dr. Nadia Rehman | Dashboards, approvals, results, reports, all records |
| Teacher | `teacher` | `Teacher@123` | Ahmed Raza, Senior Teacher (Physics) | Own classes: attendance, marks, homework, timetable, payslips, leave |
| Accountant | `accountant` | `Accounts@123` | Imran Haider | Fees, challans, collection, defaulters, expenses, payroll, reports |
| Librarian | `librarian` | `Library@123` | Shazia Parveen | Book catalogue, issue / return, fines |
| Front office | `reception` | `Reception@123` | Ayesha Siddiqui | Enquiries, visitors, admissions, certificates, SMS, complaints |
| Transport | `transport` | `Transport@123` | Ghulam Mustafa | Routes, vehicles, students on routes |
| Hostel warden | `warden` | `Warden@123` | Rashid Mehmood | Hostels, rooms, residents |

**All other teachers** (41 in total) sign in with their employee number in lower case, e.g. `emp-0022` (Sadia Noreen), `emp-0023`, `emp-0024`. The password is `Teacher@123`.

## Family portals (web + iOS / Android app)

| Portal | Username | Password | Demo person |
|---|---|---|---|
| Parent | `parent` | `Parent@123` | Ali Raza Khan, with two children: Zainab Ali Khan (Class 5 – A) and Hamza Ali Khan (Class 9 – Biology) |
| Student | `student` | `Student@123` | Hamza Ali Khan (Class 9 – Biology) |

- **Every other student** (304 in total) uses their admission number in lower case, e.g. `adm-2026-0001`, with the password `Student@123`.
- **Every other parent** (231 in total) uses the father's CNIC digits without dashes, e.g. `3520243282433`, with the password `Parent@123`.

## Logins for real staff, students and parents

As **admin**, open *Users & Logins*. From there you can:

- **Generate logins** for all students, parents or staff who don't have one yet. Each person gets a random password, and the list can be printed or downloaded to hand out.
- **Reset password** for any one user. The new password is shown once.
- **Add user** to create a single login and link it to a staff member, student or parent record.

Usernames follow the same pattern as the demo logins above:

| Person | Username |
|---|---|
| Student | Admission number |
| Parent | Father's CNIC (digits only) |
| Staff | Employee number |
