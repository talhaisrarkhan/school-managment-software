# Administrator Guide

| | |
|---|---|
| Phase | 7: Maintenance |
| Version | 2.2 |
| Date | 2026-12-09 |

For the **school admin** (one per school) and the **platform superadmin**.

## Part A: School admin

### First-time setup (in this order)
1. *Settings*: school name, Urdu name, letterhead details, logo, fee due day, late fine and cap, Kuickpay/1Bill prefix, SMS switches and signature, EOBI share, tax slabs, library fines (per day, lost book, where collected).
2. *Academics → Academic Sessions*: create and mark the current one.
3. *Classes* → *Sections* (set **capacity**; default 40) → *Subjects* → *Subject Allocation* (teacher per subject per section; class teacher on the section).
4. *Accounts & HR → Staff*: every staff member.
5. *Fees → Fee Heads* (defaults are created) and *Fee Structure* per class.
6. *Examinations → Grading Scales*: check the scale per level (IBCC 2026 40% by default).
7. Admit students (*New Admission*) or ask the platform team to import a spreadsheet.
8. *Users & Logins*: *Generate logins* for staff, students and parents; hand out the printed slips.

### Users and roles
- One role per user: admin, principal, teacher, accountant, librarian, receptionist, transport, warden, student, parent. See the [RBAC matrix](../01-requirements/rbac-matrix.md).
- Reset a password: *Users & Logins* → user → *Reset password* (a strong password is generated). The user is signed out everywhere.
- Someone leaves: set the user inactive. They are signed out at once.
- Changing a role also signs the user out.

### Money controls
- Only you can **reverse** a payment: open the challan → *Reverse* on the receipt → reason. Check the *Collection Report* daily: reversals are listed under "Reversed payments".
- SLC with dues: tick the override when issuing; it is recorded in the audit log.
- Review the *Audit Log* weekly: filter by action (`reverse-payment`, `update`, `delete`) and user.

### Year end
1. Create the next academic session.
2. *Promote Students* section by section (capacity is checked).
3. Mark leavers as Left (or issue SLCs).
4. Update fee structures and tax slabs if they changed.

## Part B: Platform superadmin

### Schools
- *Schools & Approvals*: approve (creates the admin login and default fee heads), reject with a reason, suspend (signs everyone out and hides the listing) or delete (removes everything, take a backup first).
- Directory listings imported from `DIRECTORY_SEED` are unclaimed; giving one an admin login claims it.

### Backups
*Overview & Analytics → Backup* downloads every school as compressed JSON. Store it encrypted; it contains all schools' personal data. Neon's point-in-time restore is the main recovery method ([runbook](../runbooks/operations.md)).

### Support
- Ask users for the request id shown with errors; search Render logs for it.
- Never change money in the database directly; ask the school admin to reverse and re-enter.
- Forgotten superadmin password: `BOOTSTRAP_SUPERADMIN_PASSWORD='…' npm run bootstrap -- --reset-password` on a machine with the production `DATABASE_URL` (this also signs the superadmin out everywhere).
