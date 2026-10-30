/** A calendar month as "YYYY-MM", the key of an overhead month. */
export type MonthKey = string;

const MONTH_KEY = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonthKey(value: string): boolean {
  return MONTH_KEY.test(value);
}

function parts(month: MonthKey): [year: number, monthIndex: number] {
  const match = MONTH_KEY.exec(month);
  if (!match) {
    throw new Error(`Not a month key: ${month}`);
  }
  return [Number(match[1]), Number(match[2]) - 1];
}

/** The local calendar month of a date. */
export function monthKey(date: Date): MonthKey {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Midnight of the first day of the month, local time. */
export function monthStart(month: MonthKey): Date {
  const [year, monthIndex] = parts(month);
  return new Date(year, monthIndex, 1);
}

export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  const [year, monthIndex] = parts(month);
  return monthKey(new Date(year, monthIndex + delta, 1));
}
