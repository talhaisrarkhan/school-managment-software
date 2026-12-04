# 01 — Market Survey: School & College Management Software

Survey of leading global and Pakistani school/college management products, done to set a feature benchmark for **Taleem360** (Playgroup → Matric → Intermediate → BS).
Research date: 4 December 2026. Vendor claims are marked as such. Regulatory figures change often, so Taleem360 should store them as configurable, versioned data, not hard-code them.

---

## 1. Product landscape

| Product | Market | Strengths | Notable modules |
|---|---|---|---|
| **Fedena** | Global, mostly India/ME; K-12 and colleges | Mature, very broad; multi-school edition; parent/teacher/student mobile apps | Core SIS, attendance, timetable, exams, fees, HR/payroll; premium add-ons: Tally sync, payment gateway, form builder, SMS/email reminders, enquiry & registration, data export, Google SSO, video-class integrations |
| **OpenEduCat** | Global; open source (LGPL v3, built on Odoo) | Free Community edition plus Odoo ERP underneath (accounting, inventory). Has a Pakistan-specific marketing page | Admissions, SIS, attendance, exams, fees, LMS; Pakistan page claims BISE-style results, Urdu RTL UI, PEIRA records, sibling discounts, defaulter lists, works on low bandwidth |
| **Gibbon** | Global international schools; open source (GPL v3) | Strong teaching-and-learning features; modules can be switched on per role. New-feature work is paused to focus on security | Planner, Markbook, Rubrics, Formal Assessment (value-added), Behaviour, Individual Needs, Activities, Library, Messenger (email/SMS), Finance, Application Form, parent Data Updater, Student Alerts |
| **PowerSchool SIS** | US/global K-12 districts | Leading enterprise SIS; configurable grade scales; plugin system and API | Enrollment (Enrollment Express), demographics, scheduling, attendance, discipline, PowerTeacher Pro gradebook, GPA/transcripts, report cards, fees, family management, graduation-progress tracking, parent/student portals |
| **Classe365** | Global; schools and higher ed | SIS, LMS and CRM in one product; priced per student band | Admissions CRM and forms, SIS with credits and degree audit, LMS (quizzes, blended learning), fees and invoicing, alumni, library, accounting, AI helpers |
| **Teachmint** | India; K-12 | Mobile-first "integrated school platform"; fee collection tied to its TeachPay payments product | Admissions, attendance, exam planner, fee setup/collection/reports with automatic dues, discounts and reminders; transport; teacher training |
| **Edunext** | India; K-12 | Finance linked to every module; assessment rules updated when exam boards change guidelines | Front office/enquiry, admission, fees, inventory, purchase, hostel, transport, HR, exams, homework, parent app, Tally integration, 40+ role-based dashboards |
| **QuickSchools** | US/global small private schools | Low cost; report cards and gradebook well regarded | Fully customisable report-card templates, per-teacher gradebook, attendance, billing and invoicing (reviewers rate billing the weakest part) |
| **Ellucian Banner** (+ Degree Works) | Universities worldwide | Benchmark for higher-ed records and registration | Course catalog, class schedule, self-service registration, academic history/transcripts, degree audit, financial aid, accounts receivable, parent proxy access, communication management |
| **eSkooly** | Pakistan/South Asia and global; freemium | Vendor says free for life with free SMS/WhatsApp alerts (some reviewers say features are locked behind premium plans) | Admissions, fee structures with scholarship discounts, bulk fee slips, character/leaving/merit certificates, barcode ID cards, card-scan attendance, question-paper generator, affective/psychomotor behaviour reports, uniform/book POS, live classes, AI tools |
| **Student Care** (studentcare.pk) | Pakistan; schools | Collection-first design: QR-coded challans that can be paid digitally | Fee vouchers with 1BILL consumer number and Raast QR, JazzCash/Easypaisa, automatic late fines, WhatsApp/SMS, certificates, digital ID cards, roll-number slips, biometric attendance, multi-branch/shift/session, payroll, P&L |
| **Schooli** | Pakistan (Karachi); private K-12 | Teachers record data through a WhatsApp bot, so they need no separate app | Attendance, behaviour notes and test marks entered via WhatsApp; parent app; digital challans; exams with auto-grading; AI-drafted announcements; "Early Intervention System"; from about USD 9/month flat |

**Other Pakistani vendors found:** eSchool.pk (Urdu/English, SMS, mobile-first, 30-day trial with setup, data import and training); SkoolPro (PKR 40–55 per student per month; bus live tracking; serves madrasas); Karobar (English/Urdu UI, from Rs 3,000/month, launched 2026); Ilmversity (Lahore, parent-focused app, paid parent tier); CloudCampusERP/Futuresol (merit-list automation, instalments); Skoo (WhatsApp fee reminders and absence alerts in Urdu or English).

**What Pakistani vendors emphasise compared with global ones:** collecting fees and getting them reconciled (challans, 1Bill/Kuickpay/Raast, defaulter lists, late fines), cheap or free messaging (SMS, then WhatsApp), printed documents (certificates, ID cards, roll-number slips, result cards), Urdu, multi-branch and multi-shift operation, per-student PKR pricing, and onboarding help. They put little into teaching-and-learning depth such as planners, rubrics or LMS.

---

## 2. Common core modules (present in nearly every product)

1. **Admissions & enquiry**: enquiry capture, application form, admission number, document checklist.
2. **Student information (SIS)**: profile, guardians and family links, siblings, medical notes, documents, photo, history.
3. **Academic setup**: sessions/terms, classes, sections, subjects, teacher assignment, promotion.
4. **Attendance**: daily or period-wise for students; staff attendance (manual, card/QR, biometric).
5. **Timetable**: class, teacher and room timetables; substitutions.
6. **Exams, gradebook & report cards**: exam schedule/date sheet, marks entry, grading scales, result cards, transcripts.
7. **Fees**: fee heads and structures, discounts and scholarships, invoices/vouchers, receipts, dues and defaulters, reminders, online payment.
8. **Accounts/finance**: income/expense, chart of accounts, ledgers, P&L; export to an external accounting tool (Tally in India).
9. **HR & payroll**: staff records, leave, salary structures, payslips.
10. **Communication**: SMS, email, push, notice board/circulars; more and more WhatsApp.
11. **Portals & mobile apps**: separate parent, student and teacher views.
12. **Homework/LMS-lite**: assignments, resources, online classes.
13. **Library, transport, hostel, inventory**: usually add-ons.
14. **Reports & dashboards**, **roles & permissions**, **multi-campus**, **data import/export/API**.

---

## 3. Pakistan-specific must-haves

Each item lists the requirement, then the reason it matters.

- **Versioned board grading engine (per board, class level and exam year).** IBCC raised the pass mark from 33% to 40%. This applies to SSC-I/HSSC-I exams from 2026 and SSC-II/HSSC-II exams from 2027, and the "Fail" label becomes "U/Ungraded" (see 3a).
- **Legacy grading scale still supported.** The 33%/A+…E scale applies to older cohorts, supplementary exams and historical DMCs, and many schools still use it for internal exams.
- **HEC-style GPA/CGPA for BS**, with the scale set per affiliating university. Universities differ on grade points (3.66 vs 3.67 vs 3.70 for A-) and some use relative grading.
- **Credit-hour and semester engine for BS and Associate Degree programmes.** HEC UG Policy 2023 requires 120–144 credit hours, and all HEIs had to adopt it from Fall 2023.
- **Fee challan with three copies (bank / school / student)** that shows arrears, current dues, late-fee fine and due date, because banks and parents expect this physical format.
- **Payment-channel references printed on the challan**: 1Bill consumer number and Kuickpay ID (biller prefix + challan number), plus a Raast QR. This lets parents pay from any bank app, ATM, JazzCash or Easypaisa without the school integrating with each bank separately.
- **Automatic payment reconciliation** from 1Bill/Kuickpay/bank files or callbacks. The main promise of Pakistani competitors is that the clerk does not have to tick off challans by hand.
- **Late-fee rules: fixed amount, per-day with cap, or percentage cap.** Schools use all three styles (for example a flat Rs 750, or Rs 100/day up to a cap), and Islamabad's PEIRA caps late fines at 5% (30 days) and 10% (60 days).
- **Fee-regulation guardrails, configured per jurisdiction**: cap on annual fee increase, no increase mid-session, monthly billing only, a published fee schedule before admission, and vacation-fee rules. PEIRA caps increases at 5%/year. Lahore High Court rulings have repeatedly limited Punjab increases to 5% and restricted advance summer-vacation fees. Sindh lets schools collect June and July fees in April–May, but only on separate vouchers, and charges matric students only up to March.
- **Concessions with approval and audit**: sibling, staff-child, Hafiz-e-Quran, merit, need-based, orphan. These are institution policies, not law, so each needs a configurable rule, an approver and a reason code.
- **Hafiz-e-Quran merit marks in college/BS admissions**, configurable. Punjab University still lists +20 marks where applicable, while medical/dental admissions dropped them in 2023.
- **B-Form and CNIC fields with validation.** Format is 13 digits shown as `#####-#######-#`; the first digit is a province code, and the last digit is odd for male and even for female (a convention, so warn rather than block). Boards require the B-Form number and a parent's CNIC.
- **Names, father's name and date of birth stored exactly as on the B-Form, with an export for BISE registration (Class 9/11 enrolment).** Boards reject mismatches and restrict corrections after a deadline. Schools register students through an institutional board login.
- **Document generation**: School Leaving Certificate, Character Certificate, provisional/merit certificates, bonafide letter, internal roll-number slips, date sheets, and DMC-style result cards. Every Pakistani competitor prints these, and parents ask for them constantly.
- **SLC/NOC workflow tied to dues clearance.** Punjab's 2020 directive required an SLC and NOC for admission to stop fee defaulters moving schools, schools commonly hold the SLC until arrears are paid, and board-class transfers need a board migration certificate.
- **Academic calendar with an April–March school session.** Punjab and Sindh schools start on 1 April, run annual exams in March, sit Matric in March and Inter in May, and get Class 11 results around October. Intermediate (annual) and BS (semester) intakes need separate calendars.
- **Gazetted and provincial holiday calendar with editable Hijri-dependent dates.** The Cabinet Division publishes the list each January. Eid, Ashura and Milad dates depend on moon sighting and are confirmed by separate notifications. Minority staff get up to 3 optional holidays. Provinces announce summer and winter vacations separately.
- **Working-week and shift settings per campus.** Sindh restored a 6-day school week from 1 Aug 2026 while Punjab runs 5 days, and double-shift schools are common (competitors advertise multi-shift).
- **SMS and WhatsApp with cost controls (push notification first, then WhatsApp, then SMS).** From 1 Oct 2026, Meta charges about USD 0.015 per utility and USD 0.047 per marketing WhatsApp message in Pakistan, and utility templates are billable again. Unlimited WhatsApp is no longer free to offer.
- **Urdu UI and Urdu print templates (RTL, Nastaliq font)** for parent-facing messages, certificates and circulars. Several local competitors and OpenEduCat's Pakistan page offer Urdu/English.
- **Payroll statutory deductions as yearly tables**: income-tax slabs by tax year (July–June, changed by each Finance Act), EOBI, and provincial social security. Budget 2026-27 left the Rs 600k exemption unchanged and proposed cuts for incomes of Rs 2.2–7m. EOBI is 5% (employer) + 1% (employee) of the minimum wage, not of actual salary.
- **Multi-campus, multi-session and multi-shift tenancy with consolidated reports**, because school chains and college groups are the main paying segment.
- **Tolerance for low bandwidth and power cuts (offline-tolerant attendance and marks entry, light pages)**, because connectivity is a listed selection criterion and is claimed by competitors.

### 3a. Fact-check notes on the requested items

**BISE grading: the requested scale is the legacy one.** A+ 80–100, A 70–79, B 60–69, C 50–59, D 40–49, E 33–39, F <33, with a 33% pass mark, is confirmed as the pre-reform scheme. It has been replaced in stages:

| Item | Status (Dec 2026) |
|---|---|
| Pass mark | **40% per subject** under IBCC policy: 9th/11th from 2026 exams, 10th/12th from 2027. Punjab boards' 2026 Class 9 result used 40% per subject. |
| FBISE bands | A++ 96–100, A+ 91–95, A 86–90, B++ 81–85, B+ 76–80, B 71–75, C+ 61–70, C 51–60, D 40–50, below 40 = Ungraded (U). |
| Other boards | Sindh notified its own scale (U below 40%), starting with SSC-I/HSSC-I in 2026. Press reports give different band edges for different boards, and Punjab's exact band labels were not confirmed in the sources found. |
| GPA at board level | IBCC deferred GPA for Matric/Inter, so the final policy uses grades without GPA. |

**HEC/BS grading (common HEC-style absolute scale)**

| % | 85+ | 80–84 | 75–79 | 71–74 | 68–70 | 64–67 | 61–63 | 58–60 | 54–57 | 50–53 | <50 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Grade | A | A- | B+ | B | B- | C+ | C | C- | D+ | D | F |
| GP | 4.00 | 3.66 | 3.33 | 3.00 | 2.66 | 2.33 | 2.00 | 1.66 | 1.33 | 1.00 | 0 |

SGPA/CGPA = Σ(credit hours × grade points) ÷ Σ credit hours. The usual minimum CGPA is 2.00 for undergraduate and 2.50 for Master's degrees. Affiliated colleges must follow their university's own table.

**Other checks**
- **CNIC/B-Form:** 13 digits in a 5-7-1 layout. The B-Form (CRC) number becomes the person's CNIC number later.
- **EOBI:** With the Rs 40,000 minimum wage (Punjab/Sindh/KP from July 2025), contributions are Rs 2,000 employer + Rs 400 employee per month. Sindh and Balochistan courts have held 6%, and the matter is before the Supreme Court. Punjab social security notified a Rs 40,000 wage ceiling in March 2026.
- **Advance tax on school fees (s.236I)** was removed by the Finance Act 2022, so there is no need to build fee-side withholding (keep a generic tax line just in case).
- **1Bill/Kuickpay:** each institution gets a static prefix, and the consumer number is that prefix plus the numeric challan number (e.g. QAU uses Kuickpay prefix 71090). Kuickpay may add a per-challan charge.
- **Raast P2M** supports static or dynamic QR codes and "request to pay" for bills such as school fees. P2M payments are free for the payer.

---

## 4. Differentiators worth copying

- **Teacher data entry over WhatsApp (Schooli):** teachers mark attendance, behaviour notes and marks from WhatsApp in under a minute, with no app install. This removes the biggest adoption problem with teachers. Copy it as a WhatsApp or Telegram bot, plus a PWA that works offline.
- **Challan as a payment instrument (Student Care):** one voucher carries the 1Bill number, the Raast QR and the JazzCash/Easypaisa route, with automatic late fines and automatic reconciliation.
- **Early-warning dashboard (Schooli EIS, Gibbon Student Alerts):** flags students whose attendance drops, marks fall, behaviour incidents pile up or fee default persists, and alerts the class teacher or principal.
- **Parent data-update queue (Gibbon):** parents propose changes to phone numbers, addresses or guardian details, and the office approves them. This keeps SMS/WhatsApp contact lists accurate.
- **Configurable report cards and grade scales (QuickSchools, PowerSchool), plus fast rule updates when boards change (Edunext):** essential given the BISE changes in 2025–27.
- **Degree audit and progress tracking (Ellucian Degree Works, Classe365, PowerSchool):** use it for BS credit and CGPA progress and for checking Inter subject combinations and eligibility. Add parent proxy access for college students (Banner).
- **Question bank and paper generator, plus affective/psychomotor reports (eSkooly):** both are highly valued by Pakistani private schools.
- **Pricing and onboarding as a feature:** competitors offer a free tier (eSkooly), per-student PKR pricing (SkoolPro, PKR 40–55/month) and bundled data import and training (eSchool.pk). Taleem360 needs an equally simple price and a guided migration from Excel.

---

## 5. Sources

Global products
- https://fedena.com/
- https://fedena.com/feature-tour/premium-modules
- https://github.com/openeducat/openeducat_erp
- https://openeducat.org/open-source-education-erp/
- https://openeducat.org/k12-school-management-software-in-pakistan/
- https://gibbonedu.org/features
- https://gibbonedu.org/download/
- https://www1.powerschool.com/global/middle-east-africa/powerschool-sis/
- https://www.seattleschools.org/departments/dots/software-information/powerschool-product/
- https://www.capterra.com/p/154883/PowerSchool-Student-Information-System/
- https://classe365.com/
- https://www.classe365.com/pricing
- https://capterra.com/p/135075/Classe365/
- https://www.teachmint.com/features/fee-management-software
- https://blog.teachmint.com/important-modules-in-school-erp-software
- https://edunexttechnologies.com/finance.php
- https://slashdot.org/software/p/Edunext/
- https://www.quickschools.com/quickschools/features
- https://www.capterra.com/p/84950/QuickSchools-com/reviews/
- https://www.ellucian.com/assets/emea-ap/solution-sheet/banner-student.pdf
- https://olemiss.edu/encompass/banner/

Pakistani products
- https://eskooly.com/features.php
- https://www.capterra.com/p/183101/eSkooly/
- https://studentcare.pk
- https://www.capterra.com/p/10042411/Schooli/
- https://www.getapp.com/all-software/a/schooli/
- https://www.eschool.pk/blog/eschooling/school-management-software-pakistan-for-schools-colleges-academies-a-practical-guide-2026.html
- https://slashdot.org/software/p/SkoolPro/
- https://www.goodfirms.co/software/karobar
- https://www.dawn.com/news/1488521
- https://www.futuresol.net/blog/best-erp-software-for-schools-in-pakistan

Grading, HEC, boards
- https://www.dawn.com/news/1947346/passing-marks-raised-as-federal-board-revises-grading-system
- https://tribune.com.pk/story/2571144/matric-intermediate-students-will-now-need-40-marks-to-pass-exams
- https://en.wikipedia.org/wiki/Academic_grading_in_Pakistan
- https://www.techjuice.pk/punjab-board-grading-system-revamped-with-10-point-scale
- https://dailytimes.com.pk/1439044/sindh-switches-to-new-grading-system/
- https://propakistani.pk/2026/07/29/federal-board-issues-detailed-class-9th-results-2026/
- https://propakistani.pk/2026/09/03/punjab-9th-class-result-2026-most-intelligent-board-revealed/
- https://gaus.edu.pk/grading-mechanism/
- https://www.hec.gov.pk/english/policies/Pages/UGEP.aspx
- https://www.slideshare.net/mga_pk/hec-undergraduate-education-policy-2023-pdf
- https://pu.edu.pk/regulations/contents/admission-criteria.html
- https://propakistani.pk/2023/10/02/punjab-changes-admission-policy-for-medical-and-dental-institutes/
- https://web.bisemalakand.edu.pk/services/online-enrollment-registration-system
- https://tribune.com.pk/story/2562995/class-ix-registration-fees-hiked

Identity, fees, payments, regulation
- https://en.wikipedia.org/wiki/CNIC_(Pakistan)
- https://arthurdejong.org/python-stdnum/doc/stdnum.pk.cnic
- https://www.geo.tv/latest/250118-mystery-behind-13-digit-cnic-number
- https://ugadmissions.qau.edu.pk/feeweb/Instructions.html
- https://1link.net.pk/products-services/bill-payment-service
- https://sis.biseatd.edu.pk/private_admission/ssc/payment_instructions.php
- https://www.sbp.org.pk/dfs/Raast-P2M.html
- https://www.scribd.com/document/897031669/Class-3
- https://www.dawn.com/news/1640522
- https://www.brecorder.com/news/572490
- https://arynews.tv/school-fee-rules-for-2026-27-set-in-sindh-23-april-2026
- https://tribune.com.pk/story/2267308/no-admissions-for-fee-defaulters
- https://www.brecorder.com/news/40184093

Calendar, messaging, payroll
- https://tribune.com.pk/story/2578631/punjab-revises-school-admissions-policy-updates-syllabus-and-textbooks-for-2026
- https://tribune.com.pk/story/2624285/punjab-approves-new-primary-curriculum
- https://www.dawn.com/news/1999934
- https://tribune.com.pk/story/2621200/sindh-restores-six-day-school-week
- https://propakistani.pk/2026/10/21/all-punjab-boards-confirm-class-11-result-date-and-time/
- https://tribune.com.pk/story/2587924/govt-announces-public-and-optional-holidays-for-2026
- https://propakistani.pk/2026/06/22/govt-notifies-25-and-26-june-holidays/
- https://propakistani.pk/2026/09/15/meta-charges-pakistan-11x-more-than-india-for-whatsapp-business-messages/
- https://vialtopartners.com/regional-alerts/pakistan-social-security-update-minimum-wages-eobi-and-social-security
- https://www.dawn.com/news/1926471
- https://www.dawn.com/news/1979914
- https://tribune.com.pk/story/2612818/budget-2026-27-govt-cuts-taxes-ends-surcharge-for-four-salaried-class-income-slabs
