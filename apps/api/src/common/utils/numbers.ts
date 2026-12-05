export const round = (n: unknown) => Math.round((Number(n) || 0) * 100) / 100;

/** Parse an integer from user input; returns `fallback` when it is not one. */
export function int(v: unknown, fallback: number | null = null): number | null {
  const n = Number.parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) ? n : fallback;
}

export const pkr = (n: unknown) => `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;
