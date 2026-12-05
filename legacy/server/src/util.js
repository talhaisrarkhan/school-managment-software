export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const bad = (msg, details) => new HttpError(400, msg, details);
export const forbidden = (msg = 'You do not have access to this.') => new HttpError(403, msg);
export const notFound = (msg = 'Not found.') => new HttpError(404, msg);

/** Local date as YYYY-MM-DD (Pakistan schools work in local time, not UTC). */
export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const thisMonth = (d = new Date()) => today(d).slice(0, 7);

export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return today(d);
}

export function daysBetween(a, b) {
  return Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
}

export const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
export const isMonth = (s) => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export const PATTERNS = {
  cnic: { re: /^\d{5}-\d{7}-\d$/, hint: 'CNIC / B-Form must look like 35202-1234567-1' },
  phone: { re: /^(\+92|0)3\d{2}-?\d{7}$/, hint: 'Mobile must look like 0300-1234567' },
  email: { re: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, hint: 'Enter a valid email address' },
};

export function int(v, fallback = null) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
}

export function pkr(n) {
  return `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;
}
