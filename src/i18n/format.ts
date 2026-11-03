import { format, type Locale } from 'date-fns';
import { enUS, ro, uk } from 'date-fns/locale';

import type { Language } from './language';

export const CURRENCIES = ['RON', 'UAH'] as const;
export type Currency = (typeof CURRENCIES)[number];

const DATE_LOCALES: Record<Language, Locale> = { uk, en: enUS, ro };

/** Both supported currencies have 100 minor units. */
const MINOR_PER_MAJOR = 100;

/** A negative figure is written with a real minus sign (U+2212) instead of a hyphen. */
export function withMinus(text: string): string {
  return text.replace(/^-/, '−');
}

/** 125050 (minor units) → "1.250,50 RON" / "1 250,50 ₴" depending on language. */
export function formatMoney(minor: number, currency: Currency, language: Language): string {
  return new Intl.NumberFormat(language, { style: 'currency', currency }).format(
    minor / MINOR_PER_MAJOR,
  );
}

/** A whole percent: 38 -> "38%", -25 -> "−25%". */
export function formatPercent(value: number): string {
  return withMinus(`${value}%`);
}

/** "3 листопада 2026" / "3 noiembrie 2026" / "3 November 2026" */
export function formatDate(date: Date, language: Language): string {
  return format(date, 'd MMMM yyyy', { locale: DATE_LOCALES[language] });
}

/** Calendar header, standalone month name: "листопад 2026". */
export function formatMonth(date: Date, language: Language): string {
  return format(date, 'LLLL yyyy', { locale: DATE_LOCALES[language] });
}

/**
 * The currency label exactly as formatMoney writes it ("RON", "₴" or "грн" — the
 * last two differ between JS engines), for the unit next to a money field.
 */
export function currencySymbol(currency: Currency, language: Language): string {
  return (
    new Intl.NumberFormat(language, { style: 'currency', currency })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value ?? currency
  );
}

/** Two-letter weekday for calendar headers: "пн", "lu", "Mo". */
export function formatWeekdayShort(date: Date, language: Language): string {
  return format(date, 'EEEEEE', { locale: DATE_LOCALES[language] });
}

/** "8 листопада" — a day of the current year in headings. */
export function formatDayMonth(date: Date, language: Language): string {
  return format(date, 'd MMMM', { locale: DATE_LOCALES[language] });
}

/** "8 листопада, 14:00" — a due date with time, without the year. */
export function formatDayTime(date: Date, language: Language): string {
  return format(date, 'd MMMM, HH:mm', { locale: DATE_LOCALES[language] });
}
