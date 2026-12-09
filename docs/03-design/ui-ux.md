# UI/UX Design

| | |
|---|---|
| Phase | 3: Design |
| Version | 2.2 |
| Date | 2026-12-09 |

## 1. Personas

| Persona | Context | Goals | Pain points | Design response |
|---|---|---|---|---|
| **Saima, accountant** (34) | Office PC, busy fee days, queue at the window | Collect fast, print receipt, no mistakes | Double entries, finding a challan | Challan search by number/name, one payment dialog, receipt prints at once, retry-safe save |
| **Bilal, teacher** (27) | Android phone, weak signal in class | Mark attendance in under a minute, enter marks | Small screens, too many menus | Only own sections and subjects, large P/A toggles, phone-first layout |
| **Mrs. Khan, principal** (50) | Laptop and phone | See today's attendance and dues, approve leave, publish results | Chasing staff for figures | Dashboard cards, approvals list, one-click publish |
| **Imran, parent** (40) | Phone, Urdu-first, low data | Know if the child attended, see dues and results | Visiting the office to ask | Portal with child switcher, attendance calendar, challans, results |
| **Front desk, receptionist** (24) | Office PC | Enquiries, admissions, certificates | Retyping parent data | Parent found by CNIC, admission form in one page |
| **Platform superadmin** | Laptop | Approve schools, watch platform health | Fake signups | Approvals queue with reasons, analytics |
| **Family browsing** | Phone, search engine | Compare schools in their city | No trustworthy list | Marketplace filters by city and level, contact buttons |

## 2. Key user flows

```mermaid
flowchart LR
  subgraph Fee day
    a1[Search challan] --> a2[Open] --> a3[Record payment] --> a4[Print receipt]
    a3 -. retry .-> a3
  end
  subgraph Morning attendance
    b1[Sign in] --> b2[Mark Attendance: own section, today] --> b3[Toggle absentees] --> b4[Save → SMS to new absentees]
  end
  subgraph Parent
    c1[Sign in] --> c2[Choose child] --> c3[Attendance / Fees / Results]
  end
  subgraph Joining
    d1[/signup] --> d2[Pending] --> d3[Superadmin approves] --> d4[Admin signs in → setup classes, fees]
  end
```

First-run setup order for a new school (shown in the admin guide): sessions → classes → sections (capacity) → subjects → staff → allocations → fee heads and structures → students → logins.

## 3. Sitemap per role

Generated from `apps/web/src/lib/menu.js` (the menu and the route-role table are tested in `apps/web/test/menu.test.mjs`).

| Group | Page | Path | Roles |
|---|---|---|---|
| — | Overview & Analytics · Schools & Approvals · Platform Reports · Marketplace Inquiries · Audit Log | `/superadmin…`, `/m/audit_log` | superadmin |
| — | Dashboard | `/dashboard` | all staff roles |
| — | My Portal | `/portal` | student, parent |
| Marketplace | Browse Directory · School Inquiries | `/`, `/inquiries` | everyone · management, receptionist |
| Front Office | Admission Enquiries · Visitor Book · Complaints | `/m/enquiries`, `/m/visitors`, `/m/complaints` | management, receptionist |
| Students | All Students · New Admission · Parents · Promote · ID Cards · Certificates | `/students…`, `/admission`, `/m/parents`, `/certificates` | management, receptionist, accountant, teacher (by page) |
| Academics | Classes · Sections · Subjects · Subject Allocation · Timetable · Homework · Sessions | `/m/…`, `/timetable` | management (+ teacher for timetable, homework) |
| Attendance | Mark Attendance · Register · Staff Attendance | `/attendance…` | management, teacher (staff: management) |
| Examinations | Exams · Date Sheet · Marks Entry · Results & DMC · Grading Scales | `/m/exams`, `/exams/…` | management (+ teacher for marks, results) |
| Fees | Collect Fee · Generate Challans · Defaulters · Collection Report · Fee Structure · Fee Heads | `/fees/…`, `/m/fee_…` | management, accountant (+ receptionist for defaulters) |
| Accounts & HR | Staff · Payroll · Leave Requests · Expenses · Other Income · Inventory | `/m/staff`, `/payroll`, `/leaves/review`, `/m/…` | management, accountant |
| Library | Issue / Return · Books Catalogue | `/library`, `/m/books` | management, librarian |
| Transport | Routes · Vehicles · Students on Routes | `/m/routes`, `/m/vehicles`, `/students` | management, transport |
| Hostel | Hostels · Rooms · Residents | `/m/hostels`, `/m/hostel_rooms`, `/students` | management, warden |
| My Child | Attendance · Timetable · Homework · Results · Date Sheet · Fee Challans · Library | `/portal/…` | student, parent |
| Communication | Notice Board · Manage Notices · Events · SMS Alerts · Apply for Leave · Complaints | `/notices`, `/m/notices`, `/m/events`, `/sms`, `/leaves`, `/complaints` | by role |
| My Work | My Timetable · My Payslips | `/me/…` | teacher · staff |
| Reports & Admin | Reports · Users & Logins · Settings · Audit Log · SMS Log | `/reports`, `/users`, `/settings`, `/m/audit_log`, `/m/sms_log` | management, accountant, admin |
| Account (top bar) | My account: change password, sign out everywhere | `/account` | everyone signed in |

Public pages: `/` (marketplace), `/schools/[slug]`, `/signup`, `/login`, `/download`.

## 4. Design system

"Crimson Noir" layout (modelled on the nestjs.com look) with a grass-green default accent; details in the [blueprint §6](../02-Blueprint.md#6-architecture).

| Element | Rule |
|---|---|
| Tokens | One set of `--cn-*` CSS variables in `styles/tokens.css`; accents Grass (default), Crimson, Ocean, Violet, Amber |
| Modes | Dark (default), Light, System; chosen per device, applied before first paint |
| Colour meaning | Accent for brand and primary actions; red only for errors, deletes, absences; teal for status |
| Type | Manrope (public headings), Inter (dashboard UI, tabular numbers), Geist Mono (codes, eyebrows) |
| Tables | Compact, sticky headers, right-aligned amounts, totals in the footer |
| Forms | Labels above inputs, hints under them, errors in sentences next to the field |
| Motion | Reveal and spotlight effects only on public pages; off under `prefers-reduced-motion` |
| Print | Light ink-on-paper styles scoped to `.doc` for challans, receipts, DMCs, slips, certificates |

## 5. Accessibility checklist (target WCAG 2.1 AA)

- Every input has a label; errors are announced in text, not colour alone.
- Focus is visible; dialogs trap focus and close with Escape.
- Contrast of text on surfaces ≥ 4.5:1 in both modes.
- Tables have header cells; icons in buttons have `aria-label`/`title`.
- Pages work at 360 px wide and at 200% zoom.

## 6. Content guidelines

- Sentence case labels; plain words ("Record payment", not "Submit").
- Errors say what happened and what to do ("Class 5 – A is full (40 of 40 seats taken). Raise its capacity in Sections or choose another section.").
- Money as `Rs 12,500`; dates as `9 Dec 2026` on screen and `YYYY-MM-DD` in data.
- Confirm destructive actions (delete, reverse payment, sign out everywhere) in a dialog that names the thing.
