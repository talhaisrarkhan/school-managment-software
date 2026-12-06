// Formatting helpers (Pakistani conventions: Rs, dd-Mon-yyyy, lakh-style digit grouping).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function pkr(n, { decimals = 0, sign = false } = {}) {
  if (n === null || n === undefined || n === '') return '—';
  const v = Number(n);
  const s = Math.abs(v).toLocaleString('en-PK', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return `${v < 0 ? "−" : sign && v > 0 ? "+" : ""}Rs\u00a0${s}`;
}
export const num = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-PK'));

export function date(d, { withDay = false } = {}) {
  if (!d) return '—';
  const x = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(x.getTime())) return d;
  const s = `${String(x.getDate()).padStart(2, '0')}-${MONTHS[x.getMonth()]}-${x.getFullYear()}`;
  return withDay ? `${x.toLocaleDateString('en-US', { weekday: 'short' })}, ${s}` : s;
}
export function monthLabel(m, long = true) {
  if (!m) return '—';
  const x = new Date(`${m}-01T00:00:00`);
  return x.toLocaleString('en-US', { month: long ? 'long' : 'short', year: 'numeric' });
}
export function time(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const thisMonth = () => today().slice(0, 7);
export function addMonths(m, k) {
  const d = new Date(`${m}-01T00:00:00`);
  d.setMonth(d.getMonth() + k);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const initials = (name = '') => name.replace(/^(Prof\.|Dr\.|Mr\.|Ms\.|Mrs\.|Hafiz|Hafiza|Qari)\s+/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export const ROLE_LABEL = {
  superadmin: 'Superadmin',
  admin: 'Administrator', principal: 'Principal', teacher: 'Teacher', accountant: 'Accountant', librarian: 'Librarian',
  receptionist: 'Front Office', transport: 'Transport Manager', warden: 'Hostel Warden', student: 'Student', parent: 'Parent',
};

/** Badge tone for a status word, used consistently on every page. */
export function tone(status) {
  const s = String(status ?? '');
  if (['Paid', 'Active', 'Approved', 'Resolved', 'Returned', 'Pass', 'P', 'Admitted', 'Sent (simulated)', 'Published', 'Yes'].includes(s)) return 'success';
  if (['Unpaid', 'Absent', 'A', 'Rejected', 'Suspended', 'Open', 'Lost', 'Terminated', 'Struck Off', 'Not Interested', 'Overdue'].includes(s) || s.startsWith('Fail')) return 'danger';
  if (['Partial', 'Pending', 'In Progress', 'Contacted', 'Lt', 'Follow-up', 'On Leave', 'In Workshop', 'Issued', 'Test Scheduled', 'Draft'].includes(s)) return 'warning';
  if (['L', 'New', 'Holiday'].includes(s)) return 'info';
  return 'neutral';
}
export const ATT_LABEL = { P: 'Present', A: 'Absent', L: 'Leave', Lt: 'Late' };
