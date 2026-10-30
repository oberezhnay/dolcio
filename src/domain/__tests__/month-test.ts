import { isMonthKey, monthKey, monthStart, shiftMonth } from '../month';

describe('monthKey', () => {
  test('uses the local calendar month, zero-padded', () => {
    expect(monthKey(new Date(2026, 0, 31, 23, 59))).toBe('2026-01');
    expect(monthKey(new Date(2026, 10, 1))).toBe('2026-11');
  });
});

describe('shiftMonth', () => {
  test('moves forward and back across years', () => {
    expect(shiftMonth('2026-11', 1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-03', -14)).toBe('2025-01');
  });
});

describe('monthStart', () => {
  test('is midnight of the first day, local time', () => {
    expect(monthStart('2026-11')).toEqual(new Date(2026, 10, 1));
  });
});

describe('isMonthKey', () => {
  test('accepts YYYY-MM only', () => {
    expect(isMonthKey('2026-11')).toBe(true);
    expect(isMonthKey('2026-13')).toBe(false);
    expect(isMonthKey('2026-1')).toBe(false);
    expect(isMonthKey('november')).toBe(false);
  });
});
