import { currencySymbol, formatDate, formatMoney, formatMonth, formatWeekdayShort } from '../format';

// Intl separates groups and currency with (narrow) no-break spaces.
function plain(text: string) {
  return text.replace(/[\u00a0\u202f]/g, ' ');
}

describe('formatMoney', () => {
  test('formats minor units as RON in Romanian', () => {
    expect(plain(formatMoney(125050, 'RON', 'ro'))).toBe('1.250,50 RON');
  });

  test('formats minor units as UAH in Ukrainian', () => {
    expect(plain(formatMoney(125050, 'UAH', 'uk'))).toBe('1 250,50 ₴');
  });

  test('formats negative amounts (a loss)', () => {
    expect(plain(formatMoney(-1000, 'RON', 'en'))).toBe('-RON 10.00');
  });
});

describe('formatDate', () => {
  const date = new Date(2026, 10, 3); // 3 November 2026

  test('uses the language for month names (genitive in Ukrainian)', () => {
    expect(formatDate(date, 'uk')).toBe('3 листопада 2026');
    expect(formatDate(date, 'ro')).toBe('3 noiembrie 2026');
    expect(formatDate(date, 'en')).toBe('3 November 2026');
  });
});

describe('formatMonth', () => {
  test('gives a calendar header in the nominative case', () => {
    expect(formatMonth(new Date(2026, 10, 1), 'uk')).toBe('листопад 2026');
    expect(formatMonth(new Date(2026, 10, 1), 'ro')).toBe('noiembrie 2026');
    expect(formatMonth(new Date(2026, 10, 1), 'en')).toBe('November 2026');
  });
});

describe('currencySymbol', () => {
  test('is the same label formatMoney puts next to amounts', () => {
    for (const [currency, language] of [
      ['RON', 'ro'],
      ['RON', 'uk'],
      ['UAH', 'uk'],
      ['UAH', 'en'],
    ] as const) {
      const symbol = currencySymbol(currency, language);
      expect(symbol.length).toBeGreaterThan(0);
      expect(plain(formatMoney(100, currency, language))).toContain(symbol);
    }
  });

  test('RON is shown as RON', () => {
    expect(currencySymbol('RON', 'ro')).toBe('RON');
  });
});

describe('formatWeekdayShort', () => {
  test('two-letter weekday names in the language', () => {
    const monday = new Date(2026, 10, 2);
    expect(formatWeekdayShort(monday, 'uk')).toBe('пн');
    expect(formatWeekdayShort(monday, 'ro')).toBe('lu');
    expect(formatWeekdayShort(monday, 'en')).toBe('Mo');
  });
});
