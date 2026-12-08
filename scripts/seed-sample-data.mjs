#!/usr/bin/env node
// Fills one school with realistic sample data through the public API, signed in as that school's admin,
// so every school boundary and permission check still applies.
//
//   SEED_API=https://ilmora-schools.vercel.app SEED_USERNAME=<admin username> SEED_PASSWORD=<password> \
//     node scripts/seed-sample-data.mjs
//   ... node scripts/seed-sample-data.mjs --remove     # deletes what the last run created
//
// Every created id is written to scripts/.sample-data-<host>-<username>.json (git-ignored) so --remove can
// undo the run. Requests are paced under the API rate limit, so a full run takes several minutes.
// Fee challans that were paid and students that still have them are kept by the API's delete
// checks; --remove cancels the challans first and reports anything it could not delete.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = (process.env.SEED_API || 'http://127.0.0.1:5050').replace(/\/+$/, '');
const USER = process.env.SEED_USERNAME;
const PASS = process.env.SEED_PASSWORD;
if (!USER || !PASS) {
  console.error('Set SEED_USERNAME and SEED_PASSWORD (a school admin login). SEED_API defaults to http://127.0.0.1:5050.');
  process.exit(1);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.join(here, `.sample-data-${new URL(API).host.replace(/[^\w.-]/g, '_')}-${USER.replace(/[^\w.-]/g, '_')}.json`);

let token;
// The API allows 300 requests a minute per client: stay under it, and wait and retry if it still says 429.
const GAP_MS = 230;
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(method, url, body, attempt = 0) {
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const res = await fetch(API + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 429 && attempt < 6) {
    await sleep((Number(res.headers.get('retry-after')) || 15) * 1000);
    return call(method, url, body, attempt + 1);
  }
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, body: json };
}
const rowsOf = (b) => b?.rows ?? b?.items ?? (Array.isArray(b) ? b : []);

// ── deterministic random so reruns look the same ──
let seed = 360;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (a) => a[Math.floor(rand() * a.length)];
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const digits = (n) => Array.from({ length: n }, () => int(0, 9)).join('');
const mobile = () => `${pick(['0300', '0301', '0302', '0306', '0312', '0315', '0321', '0322', '0333', '0336', '0345', '0346'])}-${digits(7)}`;
const CITY = process.env.SEED_CITY || 'Abbottabad';
const cnic = (lastOdd) => { const d = int(0, 4) * 2 + (lastOdd ? 1 : 0); return `${pick(['13101', '13101', '13101', '13102', '13503'])}-${digits(7)}-${d}`; };
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const TODAY = new Date();
const daysAgo = (n) => { const d = new Date(TODAY); d.setDate(d.getDate() - n); return d; };
const monthOf = (back) => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - back, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

const BOYS = ['Muhammad Ahmed', 'Ali Hassan', 'Hamza Tariq', 'Usman Ali', 'Abdullah Khan', 'Bilal Ahmad', 'Zain ul Abideen', 'Muhammad Hassan', 'Talha Saeed', 'Saad Rehman', 'Ibrahim Malik', 'Haider Abbas', 'Faizan Akram', 'Muhammad Umar', 'Arham Shahid', 'Rayyan Javed', 'Ahmad Raza', 'Huzaifa Nadeem', 'Muhammad Ayaan', 'Daniyal Asif', 'Shayan Iqbal', 'Muhammad Taha', 'Moiz Farooq', 'Abdul Rehman', 'Muhammad Faris'];
const GIRLS = ['Ayesha Noor', 'Fatima Zahra', 'Maryam Ali', 'Zainab Fatima', 'Hira Khan', 'Eman Fatima', 'Aleena Ahmed', 'Hafsa Tariq', 'Khadija Bibi', 'Areeba Shahid', 'Anaya Malik', 'Mahnoor Iqbal', 'Inaya Rehman', 'Aiza Javed', 'Laiba Asif', 'Iqra Nadeem', 'Manahil Saeed', 'Noor ul Ain', 'Abeeha Raza', 'Hoorain Farooq', 'Dua Zahid', 'Amna Bashir', 'Rida Akram', 'Sana Mushtaq', 'Wajiha Anwar'];
const FATHERS = ['Tariq Mehmood Abbasi', 'Shahid Khan Jadoon', 'Asif Iqbal Awan', 'Khalid Javed Qureshi', 'Nadeem Akhtar Abbasi', 'Zahid Hussain Shah', 'Imran Khan Tanoli', 'Rashid Mehmood Awan', 'Farooq Ahmed Jadoon', 'Saeed Anwar Swati', 'Akram Shah', 'Javed Iqbal Abbasi', 'Bashir Ahmed Qureshi', 'Mushtaq Ahmed Awan', 'Waseem Abbas', 'Naveed Khan Jadoon', 'Tahir Mehmood Tanoli', 'Arshad Mahmood Abbasi', 'Ghulam Mustafa Swati', 'Abdul Ghafoor Khan', 'Sajid Hameed Awan', 'Amjad Pervaiz Qureshi', 'Zulfiqar Ali Shah', 'Qaiser Abbas Jadoon', 'Riaz Ahmed Abbasi', 'Kashif Nawaz Tanoli', 'Mudassar Hussain Awan', 'Shoaib Akhtar Jadoon', 'Atif Rasheed Abbasi', 'Yasir Mehmood Swati'];
const MOTHERS = ['Shazia Bibi', 'Nasreen Akhtar', 'Rubina Kausar', 'Samina Yasmeen', 'Farzana Bibi', 'Nighat Parveen', 'Saima Noreen', 'Kiran Shahzadi', 'Asma Batool', 'Uzma Naz', 'Bushra Bibi', 'Rehana Kousar', 'Sadia Rani', 'Tahira Begum', 'Nazia Perveen'];
const JOBS = ['Shopkeeper', 'Government servant', 'Teacher', 'Businessman', 'Bank officer', 'Engineer', 'Doctor', 'Driver', 'Farmer', 'Army (retired)', 'Electrician', 'Accountant', 'Property dealer', 'Overseas (Saudi Arabia)', 'Army (serving)', 'Hotel business, Nathia Gali', 'Factory supervisor'];
const STREETS = ['Jinnahabad', 'Mandian', 'Supply Bazar', 'Kehal', 'Nawanshehr', 'Habibullah Colony', 'PMA Kakul Road', 'Mirpur', 'Banda Ghazan', 'Fawara Chowk', 'Sheikh-ul-Bandi', 'Link Road, Sarban', 'Kaghan Colony', 'Mansehra Road, Salhad'].map((a) => `${pick(['House', 'Street'])} ${1 + Math.floor(Math.random() * 40)}, ${a}`);
const STAFF = [
  ['Mrs. Saima Riaz Abbasi', 'Female', 'Principal', 'Administration', 'Teaching', 'M.A. Education', 95000],
  ['Mr. Kamran Khan Jadoon', 'Male', 'Vice Principal', 'Administration', 'Teaching', 'M.Sc. Physics, B.Ed', 72000],
  ['Ms. Hina Jabeen', 'Female', 'Coordinator', 'Primary', 'Teaching', 'M.A. English', 52000],
  ['Ms. Rabia Basri', 'Female', 'Senior Teacher', 'Secondary', 'Teaching', 'M.Sc. Mathematics', 48000],
  ['Mr. Adeel Anwar Awan', 'Male', 'Senior Teacher', 'Science', 'Teaching', 'M.Sc. Chemistry', 47000],
  ['Ms. Sobia Naz', 'Female', 'Teacher', 'Middle', 'Teaching', 'M.A. Urdu', 38000],
  ['Ms. Mehwish Aslam', 'Female', 'Teacher', 'Primary', 'Teaching', 'B.Ed', 34000],
  ['Ms. Amna Shafiq', 'Female', 'Teacher', 'Pre-Primary', 'Teaching', 'B.A., Montessori diploma', 30000],
  ['Mr. Waqas Ahmed Tanoli', 'Male', 'Teacher', 'Middle', 'Teaching', 'BS Computer Science', 40000],
  ['Ms. Uzma Rafiq', 'Female', 'Teacher', 'Primary', 'Teaching', 'M.A. Islamiat', 33000],
  ['Hafiz Abdul Qadeer', 'Male', 'Teacher', 'Middle', 'Teaching', 'Shahadat-ul-Alamia, B.A.', 32000],
  ['Ms. Nimra Ijaz', 'Female', 'Teacher', 'Pre-Primary', 'Teaching', 'F.A., Montessori diploma', 27000],
  ['Mr. Shahbaz Hussain Swati', 'Male', 'Teacher', 'Administration', 'Non-Teaching', 'B.Com', 36000],
  ['Muhammad Riaz', 'Male', 'Teacher', 'Administration', 'Non-Teaching', 'Matric', 22000],
];
const CLASSES = [
  ['Playgroup', 'Pre-Primary', ['A'], 2500], ['Nursery', 'Pre-Primary', ['A'], 2800], ['Prep', 'Pre-Primary', ['A'], 3000],
  ['Class 1', 'Primary', ['A', 'B'], 3300], ['Class 2', 'Primary', ['A', 'B'], 3300], ['Class 3', 'Primary', ['A'], 3600],
  ['Class 4', 'Primary', ['A'], 3600], ['Class 5', 'Primary', ['A'], 3800], ['Class 6', 'Middle', ['A'], 4200],
  ['Class 7', 'Middle', ['A'], 4200], ['Class 8', 'Middle', ['A'], 4500],
];
const SUBJECTS = [['English', 'ENG'], ['Urdu', 'URD'], ['Mathematics', 'MATH'], ['General Science', 'SCI'], ['Islamiat', 'ISL'], ['Social Studies', 'SST'], ['Computer Science', 'CS'], ['Nazra Quran', 'NQ']];

const manifest = { api: API, created: [], invoices: [] };
const save = () => fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });
const failures = [];

async function create(res, body) {
  const r = await call('POST', `/api/r/${res}`, body);
  if (r.status !== 201) { failures.push(`${res}: ${r.status} ${JSON.stringify(r.body).slice(0, 140)}`); return null; }
  manifest.created.push([res, r.body.id]);
  return r.body.id;
}
async function existing(res) { return rowsOf((await call('GET', `/api/r/${res}?limit=1000`)).body); }
async function findOrCreate(res, match, body) {
  const hit = (await existing(res)).find(match);
  return hit ? hit.id : create(res, body);
}

async function seedAll() {
  if (fs.existsSync(manifestPath)) {
    console.error(`A previous run is recorded in ${path.basename(manifestPath)}. Run with --remove first, or delete that file to add another set.`);
    process.exit(1);
  }
  const year = TODAY.getMonth() >= 3 ? TODAY.getFullYear() : TODAY.getFullYear() - 1;
  await findOrCreate('academic_sessions', (r) => r.name === `${year}-${String(year + 1).slice(2)}`,
    { name: `${year}-${String(year + 1).slice(2)}`, start_date: `${year}-04-01`, end_date: `${year + 1}-03-31`, is_current: true });

  console.log('Staff…');
  const staffIds = [];
  for (const [i, [name, gender, designation, department, staff_type, qualification, salary]] of STAFF.entries()) {
    const id = await create('staff', {
      employee_no: `FPS-${String(101 + i)}`, name, gender, designation, department, staff_type, qualification,
      father_name: pick(FATHERS), cnic: cnic(gender === 'Male'), phone: mobile(), address: `${pick(STREETS)}, ${CITY}`,
      joining_date: iso(daysAgo(int(200, 2400))), basic_salary: salary, house_rent: Math.round(salary * 0.15), medical: 2500, conveyance: 3000,
      bank_name: pick(['Meezan Bank', 'HBL', 'UBL', 'Bank Alfalah', 'Allied Bank']), account_no: digits(14), status: 'Active',
    });
    if (id) staffIds.push(id);
  }
  const teachers = staffIds.slice(2, 12);

  console.log('Classes, sections, subjects…');
  const subjectIds = [];
  for (const [name, code] of SUBJECTS) {
    subjectIds.push(await findOrCreate('subjects', (r) => r.name === name, { name, code, kind: name === 'Computer Science' ? 'Theory + Practical' : 'Theory' }));
  }
  const sections = []; // { id, classId, className, fee }
  for (const [ci, [name, level, secs, fee]] of CLASSES.entries()) {
    const classId = await findOrCreate('classes', (r) => r.name === name, { name, level, sort_order: ci + 1 });
    if (!classId) continue;
    const have = (await existing('sections')).filter((s) => s.class_id === classId);
    for (const [si, sec] of secs.entries()) {
      const id = have.find((s) => s.name === sec)?.id ?? await create('sections', {
        class_id: classId, name: sec, class_teacher_id: teachers[(ci + si) % teachers.length], room: `Room ${ci + 1}${sec}`, capacity: 35,
      });
      if (id) sections.push({ id, classId, className: name, level, fee });
    }
  }
  for (const s of sections) {
    for (const [k, subjectId] of subjectIds.entries()) {
      if (!subjectId || (s.level === 'Pre-Primary' && k > 2 && k !== 7)) continue;
      await create('allocations', { section_id: s.id, subject_id: subjectId, teacher_id: teachers[(k + s.id) % teachers.length], periods_per_week: k < 3 ? 6 : 4 });
    }
  }

  console.log('Fee setup…');
  const tuition = await findOrCreate('fee_heads', (r) => r.name === 'Tuition Fee', { name: 'Tuition Fee', frequency: 'Monthly', concession_applies: true, description: 'Monthly tuition' });
  const computer = await findOrCreate('fee_heads', (r) => r.name === 'Computer Lab Fee', { name: 'Computer Lab Fee', frequency: 'Monthly', concession_applies: false, description: 'Class 3 and above' });
  const classSeen = new Set();
  for (const s of sections) {
    if (classSeen.has(s.classId)) continue;
    classSeen.add(s.classId);
    if (tuition) await create('fee_structures', { class_id: s.classId, fee_head_id: tuition, amount: s.fee });
    if (computer && /Class [3-8]/.test(s.className)) await create('fee_structures', { class_id: s.classId, fee_head_id: computer, amount: 500 });
  }

  console.log('Students and parents…');
  const students = []; // { id, sectionId }
  let adm = 1;
  for (const s of sections) {
    const count = s.level === 'Pre-Primary' ? int(9, 13) : int(13, 18);
    for (let n = 0; n < count; n++) {
      const girl = rand() < 0.48;
      const first = (girl ? pick(GIRLS) : pick(BOYS)).split(' ')[0] === 'Muhammad' && girl ? pick(GIRLS) : (girl ? pick(GIRLS) : pick(BOYS));
      const father = pick(FATHERS);
      const phone = mobile();
      const parentId = await create('parents', {
        father_name: father, father_cnic: cnic(true), father_phone: phone, father_occupation: pick(JOBS),
        mother_name: pick(MOTHERS), mother_phone: rand() < 0.6 ? mobile() : undefined, address: `${pick(STREETS)}, ${CITY}`, city: CITY,
      });
      const age = 3 + CLASSES.findIndex((c) => c[0] === s.className);
      const dob = new Date(TODAY.getFullYear() - age, int(0, 11), int(1, 28));
      const concession = rand() < 0.12 ? pick([['Sibling', 10], ['Hafiz-e-Quran', 25], ['Staff Child', 50], ['Merit Scholarship', 20]]) : null;
      const id = await create('students', {
        admission_no: `FPS-${TODAY.getFullYear()}-${String(adm).padStart(4, '0')}`, roll_no: String(n + 1), name: first,
        father_name: father, gender: girl ? 'Female' : 'Male', dob: iso(dob), b_form: cnic(!girl), religion: rand() < 0.96 ? 'Islam' : 'Christianity',
        blood_group: pick(['A+', 'B+', 'B+', 'O+', 'O+', 'AB+', 'A-']), phone, address: `${pick(STREETS)}, ${CITY}`, city: CITY,
        section_id: s.id, parent_id: parentId || undefined, admission_date: iso(daysAgo(int(60, 900))), status: 'Active',
        previous_school: rand() < 0.3 ? pick(['The Educators', 'Army Public School', 'Govt. Primary School No. 2', 'Abbottabad Public School', 'Beaconhouse Abbottabad']) : undefined,
        concession_percent: concession?.[1], concession_reason: concession?.[0],
      });
      adm++;
      if (id) students.push({ id, sectionId: s.id });
    }
  }
  save();

  console.log('Attendance (today and the 15 school days before)…');
  const studentsBySection = new Map();
  for (const st of students) studentsBySection.set(st.sectionId, [...(studentsBySection.get(st.sectionId) || []), st.id]);
  for (let back = 0, marked = 0; marked < 16 && back < 40; back++) {
    const d = daysAgo(back);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    marked++;
    for (const [sectionId, ids] of studentsBySection) {
      const records = ids.map((student_id) => { const r = rand(); return { student_id, status: r < 0.06 ? 'A' : r < 0.09 ? 'L' : r < 0.13 ? 'Lt' : 'P' }; });
      await call('POST', '/api/attendance/sheet', { section_id: sectionId, date: iso(d), records });
    }
    await call('POST', '/api/attendance/staff', {
      date: iso(d), records: staffIds.map((staff_id) => ({ staff_id, status: rand() < 0.05 ? 'L' : 'P', check_in: `07:${pad(int(35, 59))}`, check_out: `14:${pad(int(0, 30))}` })),
    });
  }

  console.log('Fee challans and payments (last 3 months)…');
  for (const back of [2, 1, 0]) {
    const month = monthOf(back);
    const due = `${month}-10`;
    const before = new Set(rowsOf((await call('GET', `/api/fees/invoices?month=${month}&pageSize=2000`)).body).map((i) => i.id));
    const g = await call('POST', '/api/fees/generate', { month, due_date: due });
    if (g.status !== 200) { failures.push(`generate ${month}: ${g.status} ${JSON.stringify(g.body).slice(0, 140)}`); continue; }
    const mine = new Set(students.map((s) => s.id));
    const invoices = rowsOf((await call('GET', `/api/fees/invoices?month=${month}&pageSize=2000`)).body).filter((i) => !before.has(i.id) && mine.has(i.student_id));
    manifest.invoices.push(...invoices.map((i) => i.id));
    save();
    const payShare = back === 2 ? 0.94 : back === 1 ? 0.85 : 0.55;
    for (const inv of invoices) {
      if (rand() > payShare) continue;
      const partial = rand() < 0.08;
      const amount = partial ? Math.round(inv.net / 2 / 100) * 100 : inv.net;
      const paidOn = back === 0 ? iso(daysAgo(int(0, Math.min(6, TODAY.getDate() - 1)))) : `${month}-${pad(int(1, 14))}`;
      await call('POST', `/api/fees/invoices/${inv.id}/pay`, { amount, method: pick(['Cash', 'Cash', 'Cash', 'Bank Deposit', 'JazzCash', 'Easypaisa']), paid_on: paidOn });
    }
  }

  console.log('Expenses, income, front office, library, transport, notices…');
  for (const back of [2, 1, 0]) {
    const m = monthOf(back);
    const day = (n) => (back === 0 ? iso(daysAgo(Math.min(n, TODAY.getDate() - 1))) : `${m}-${pad(n)}`);
    await create('expenses', { date: day(5), category: 'Electricity Bill', description: 'PESCO electricity bill', amount: int(38, 62) * 1000, paid_to: 'PESCO', method: 'Bank Deposit' });
    await create('expenses', { date: day(6), category: 'Gas Bill', description: 'SNGPL gas bill', amount: int(4, 9) * 1000, paid_to: 'SNGPL', method: 'Bank Deposit' });
    await create('expenses', { date: day(3), category: 'Internet & Phone', description: 'PTCL Flash Fiber', amount: 6500, paid_to: 'PTCL', method: 'Bank Deposit' });
    await create('expenses', { date: day(1), category: 'Building Rent', description: 'Campus building rent', amount: 180000, paid_to: 'Haji Abdul Majeed', method: 'Cheque' });
    await create('income', { date: day(8), category: 'Canteen Rent', description: 'Canteen monthly rent', amount: 25000, received_from: 'Bismillah Canteen' });
    if (back < 2) await create('income', { date: day(12), category: 'Uniform Sale', description: 'Winter uniform (sweaters)', amount: int(18, 40) * 1000, received_from: 'Parents' });
  }
  const purposes = [['Admission inquiry', 'Front desk'], ['Fee deposit', 'Accounts office'], ['Parent-teacher meeting', 'Class teacher'], ['Meeting with principal', 'Principal'], ['Collect child early', 'Front desk'], ['Book supplier', 'Admin office']];
  for (let i = 0; i < 18; i++) {
    const [purpose, to_meet] = pick(purposes);
    const h = int(8, 12);
    await create('visitors', { date: iso(daysAgo(int(0, 12))), name: rand() < 0.7 ? pick(FATHERS) : pick(MOTHERS), cnic: cnic(true), phone: mobile(), purpose, to_meet, persons: int(1, 3), in_time: `${pad(h)}:${pad(int(0, 59))}`, out_time: `${pad(h + 1)}:${pad(int(0, 59))}` });
  }
  const sources = ['Walk-in', 'Phone', 'Facebook', 'Referral', 'Banner / Flex', 'Website'];
  const statuses = ['New', 'New', 'Follow-up', 'Follow-up', 'Test Scheduled', 'Admitted', 'Not Interested'];
  for (let i = 0; i < 12; i++) {
    await create('enquiries', {
      date: iso(daysAgo(int(0, 25))), student_name: rand() < 0.5 ? pick(BOYS) : pick(GIRLS), father_name: pick(FATHERS), phone: mobile(),
      class_sought: pick(CLASSES)[0], source: pick(sources), status: pick(statuses), follow_up_date: iso(daysAgo(-int(1, 7))), notes: pick(['Asked about fee structure and transport', 'Sibling already studying here', 'Wants admission after winter vacation', 'Will visit with mother on Saturday', 'Requested prospectus on WhatsApp']),
    });
  }
  const complaints = [['Parent', 'Transport', 'Van arrives late in the morning on the Mandian route.', 'In Progress'], ['Parent', 'Fee', 'Sibling discount not applied on November challan.', 'Resolved'], ['Parent', 'Academic', 'Requested extra help in Mathematics for Class 6.', 'Open'], ['Staff', 'Facility', 'Two ceiling fans not working in Room 4A.', 'Resolved'], ['Parent', 'Discipline', 'Concern about bullying during the break.', 'Open']];
  for (const [complainant_type, category, description, status] of complaints) {
    await create('complaints', { date: iso(daysAgo(int(1, 20))), complainant: pick(FATHERS), complainant_type, phone: mobile(), category, description, status, action_taken: status === 'Resolved' ? 'Issue addressed and parent informed by phone.' : undefined });
  }
  const books = [['Oxford Modern English 5', 'Oxford University Press', 'Textbook', 'English'], ['New Countdown Mathematics 6', 'Oxford University Press', 'Textbook', 'English'], ['Qasas-ul-Anbiya', 'Maktaba Rehmania', 'Islamic Studies', 'Urdu'], ['Ilm ki Roshni (Urdu reader)', 'Gaba Educational', 'Urdu Literature', 'Urdu'], ['Oxford Children\'s Dictionary', 'Oxford University Press', 'Reference', 'English'], ['The Secret Garden', 'Penguin Classics', 'English Literature', 'English'], ['Allama Iqbal: Bachon ki Nazmein', 'Sang-e-Meel', 'Urdu Literature', 'Urdu'], ['Science Encyclopedia for Kids', 'DK', 'Reference', 'English']];
  for (const [i, [title, publisher, category, language]] of books.entries()) {
    await create('books', { accession_no: `LIB-${1001 + i}`, title, publisher, category, language, rack: `R-${int(1, 6)}`, copies: int(2, 8) });
  }
  const van = await create('vehicles', { reg_no: `ATD-${int(1000, 9999)}`, model: 'Toyota Hiace 2016', type: 'Hiace', capacity: 16, driver_name: 'Muhammad Akram', driver_phone: mobile(), status: 'Active' });
  await create('routes', { name: 'Mandian – Supply – Kakul', vehicle_id: van || undefined, stops: 'Mandian Chowk\nSupply Bazar\nFawara Chowk\nPMA Kakul Road', pickup_time: '07:00', drop_time: '14:15', monthly_fare: 4500 });
  await create('notices', { title: 'Winter vacation schedule', body: 'Due to the cold weather in Abbottabad, winter vacation will run from 20 December to 31 January. Classes resume on 1 February.', audience: 'All', publish_date: iso(daysAgo(2)), is_pinned: true });
  await create('notices', { title: 'Parent-teacher meeting', body: 'PTM for all classes will be held on Saturday from 9:00 am to 12:00 pm. Report cards of the first term will be shared.', audience: 'Parents', publish_date: iso(daysAgo(5)) });
  await create('notices', { title: 'Staff meeting', body: 'All teaching staff are requested to attend a short meeting in the staff room after school on Thursday.', audience: 'Staff', publish_date: iso(daysAgo(1)) });
  await create('events', { title: 'Quaid-e-Azam Day', type: 'Holiday', start_date: `${TODAY.getFullYear()}-12-25`, description: 'Public holiday' });
  await create('events', { title: 'Annual Sports Day', type: 'Sports', start_date: iso(daysAgo(-18)), description: 'Races, tug of war and prize distribution' });
  save();
}

async function removeAll() {
  if (!fs.existsSync(manifestPath)) { console.log('Nothing recorded to remove.'); return; }
  const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  let cancelled = 0; let deleted = 0;
  for (const id of m.invoices || []) {
    const r = await call('POST', `/api/fees/invoices/${id}/cancel`, { reason: 'Sample data removed' });
    if (r.status === 200) cancelled++;
  }
  const left = [];
  for (const [res, id] of [...m.created].reverse()) {
    const r = await call('DELETE', `/api/r/${res}/${id}`);
    if (r.status === 200 || r.status === 204 || r.status === 404) deleted++;
    else left.push([res, id, r.body?.message || r.status]);
  }
  console.log(`Removed ${deleted} records; cancelled ${cancelled} challans.`);
  if (left.length) {
    console.log(`${left.length} records are still linked to other data and were kept (for example students with fee history):`);
    for (const [res, id, why] of left.slice(0, 10)) console.log(`  ${res} #${id}: ${why}`);
    fs.writeFileSync(manifestPath, JSON.stringify({ ...m, created: left.map(([res, id]) => [res, id]), invoices: [] }, null, 2), { mode: 0o600 });
  } else fs.unlinkSync(manifestPath);
}

const login = await call('POST', '/api/auth/login', { username: USER, password: PASS });
if (login.status !== 200) { console.error(`Sign-in failed (${login.status}): ${login.body?.message || 'check the username and password'}`); process.exit(1); }
token = login.body.token;
if (!['admin', 'principal'].includes(login.body.user?.role)) { console.error('Sign in with a school admin or principal account.'); process.exit(1); }

if (process.argv.includes('--remove')) await removeAll();
else {
  await seedAll();
  const counts = manifest.created.reduce((a, [res]) => ({ ...a, [res]: (a[res] || 0) + 1 }), {});
  console.log('\nCreated:', Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log(`Fee challans: ${manifest.invoices.length}`);
  if (failures.length) console.log(`\n${failures.length} records were refused:\n  ${failures.slice(0, 15).join('\n  ')}`);
}
