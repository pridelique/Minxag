// Date helpers. A "day key" is a local date string in the form YYYY-MM-DD.

const pad = (n: number) => String(n).padStart(2, '0');

// A new day starts at 4 a.m., not midnight: at 1 a.m. it is still "yesterday" (staying up late
// still counts for the day you were in). This applies to "today", "this month", and to the day a
// moment (a focus session, a letter) belongs to.
export const DAY_START_HOUR = 4;
const shifted = (d: Date) => new Date(d.getTime() - DAY_START_HOUR * 3_600_000);

/** The date of a calendar day as YYYY-MM-DD. With no date: today (which starts at 4 a.m.). */
export function dayKey(d?: Date): string {
  const x = d ?? shifted(new Date());
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

/** The day a moment belongs to: before 4 a.m. counts for the day before. */
export const dayOf = (moment: Date | string) => dayKey(shifted(new Date(moment)));

export function monthKey(d?: Date): string {
  const x = d ?? shifted(new Date());
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function parseMonth(key: string): Date {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

export function addDays(key: string, n: number): string {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function addMonths(key: string, n: number): string {
  const d = parseMonth(key);
  d.setMonth(d.getMonth() + n);
  return monthKey(d);
}

export function daysInMonth(month: string): string[] {
  const start = parseMonth(month);
  const out: string[] = [];
  const d = new Date(start);
  while (d.getMonth() === start.getMonth()) {
    out.push(dayKey(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/** Calendar grid for a month, weeks starting on Monday. Null = padding cell. */
export function monthGrid(month: string): (string | null)[] {
  const days = daysInMonth(month);
  const first = parseDay(days[0]).getDay(); // 0 = Sunday
  const lead = (first + 6) % 7;
  const cells: (string | null)[] = Array(lead).fill(null).concat(days);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function formatDay(key: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) {
  return parseDay(key).toLocaleDateString('en-GB', opts);
}

export function formatMonth(month: string) {
  return parseMonth(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** 5400 -> "1h 30m" */
export function formatDuration(sec: number): string {
  const total = Math.round(sec / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** 3725 -> "01:02:05" */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** Value for <input type="datetime-local"> */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
