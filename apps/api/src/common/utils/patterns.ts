/** Pakistani identity and contact formats, shared by every validator. */
export const PATTERNS = {
  cnic: { re: /^\d{5}-\d{7}-\d$/, hint: 'CNIC / B-Form must look like 35202-1234567-1' },
  phone: { re: /^(\+92|0)3\d{2}-?\d{7}$/, hint: 'Mobile must look like 0300-1234567' },
  email: { re: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, hint: 'Enter a valid email address' },
} as const;

export function normaliseCnic(v: unknown): string {
  const d = String(v).replace(/\D/g, '');
  return d.length === 13 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : String(v).trim();
}

/** Normalise a Pakistani mobile number to 03XX-XXXXXXX, or null when it is not one. */
export function pkMobile(v: unknown): string | null {
  let d = String(v).replace(/[^\d+]/g, '');
  if (d.startsWith('+92')) d = `0${d.slice(3)}`;
  else if (d.startsWith('0092')) d = `0${d.slice(4)}`;
  else if (d.startsWith('92') && d.length === 12) d = `0${d.slice(2)}`;
  else if (/^3\d{9}$/.test(d)) d = `0${d}`;
  return /^03\d{9}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4)}` : null;
}

export const normalisePhone = (v: unknown) => pkMobile(v) ?? String(v).trim();
