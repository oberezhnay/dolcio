import { monthStart, shiftMonth, type MonthKey } from './month';

/** Days of the month as weeks of 7 cells, Monday first; null pads the first and last week. */
export function monthGrid(month: MonthKey): (Date | null)[][] {
  const first = monthStart(month);
  const daysInMonth = new Date(monthStart(shiftMonth(month, 1)).getTime() - 1).getDate();
  const leading = (first.getDay() + 6) % 7; // Monday = 0

  const cells: (Date | null)[] = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(first.getFullYear(), first.getMonth(), day));
  }
  while (cells.length % 7 !== 0) cells.push(null);

  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/** "YYYY-MM-DD" of the local calendar day. */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "14:00", "9:05" or "9.30" → hours and minutes; null for anything else. */
export function parseTime(text: string): { hours: number; minutes: number } | null {
  const match = /^(\d{1,2})[:.](\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? { hours, minutes } : null;
}

/** The same local day at the given time. */
export function withTime(date: Date, time: { hours: number; minutes: number }): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), time.hours, time.minutes);
}

/** The day at midnight, `days` calendar days later (safe across DST changes). */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Monday to Sunday of the week the day is in. */
export function weekDays(date: Date): Date[] {
  const monday = addDays(date, -((date.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** The same day of the month `months` later; the 31st becomes the last day of a shorter month. */
export function addMonthsClamped(date: Date, months: number): Date {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
  return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay));
}

/** "Олександра Коваленко" → "Олександра К." for compact lists. */
export function shortName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length > 0 ? `${first} ${rest[rest.length - 1][0]}.` : first;
}
