// Month calendar for History. Weeks start on Monday; month is 0-based like Date.

// Day numbers laid out in whole weeks, null for the blanks before the 1st and after the last day.
export function monthGrid(year, month) {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return cells;
}

const pad = (n) => String(n).padStart(2, '0');
// 'YYYY-MM-DD' of the local calendar day (a workout at 11pm belongs to that day, not UTC's).
export function dayKey(d) {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

export function addMonths({ year, month }, n) {
  const m = year * 12 + month + n;
  return { year: Math.floor(m / 12), month: ((m % 12) + 12) % 12 };
}
