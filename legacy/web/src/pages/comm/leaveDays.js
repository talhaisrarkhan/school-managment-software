/** School days in a date range (Sundays excluded). */
export function schoolDays(from, to) {
  if (!from || !to || to < from) return 0;
  let n = 0;
  for (let d = new Date(`${from}T00:00:00`); d <= new Date(`${to}T00:00:00`); d.setDate(d.getDate() + 1)) if (d.getDay() !== 0) n++;
  return n;
}
