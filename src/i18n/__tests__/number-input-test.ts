import { formatDecimalInput, formatMoneyInput, parseDecimal, parseMoney } from '../number-input';

describe('parseDecimal', () => {
  test('accepts a comma or a dot as the decimal separator', () => {
    expect(parseDecimal('1,5')).toBe(1.5);
    expect(parseDecimal('1.5')).toBe(1.5);
  });

  test('ignores spaces used as group separators', () => {
    expect(parseDecimal(' 1 250,50 ')).toBe(1250.5);
  });

  test('treats the last of comma and dot as decimal when both appear', () => {
    expect(parseDecimal('1.250,50')).toBe(1250.5);
    expect(parseDecimal('1,250.50')).toBe(1250.5);
  });

  test('accepts whole numbers', () => {
    expect(parseDecimal('625')).toBe(625);
  });

  test('rejects text that is not a number', () => {
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('1,2,3')).toBeNull();
    expect(parseDecimal('12a')).toBeNull();
  });

  test('accepts a leading minus', () => {
    expect(parseDecimal('-3,5')).toBe(-3.5);
  });
});

describe('parseMoney', () => {
  test('returns minor units', () => {
    expect(parseMoney('12,99')).toBe(1299);
    expect(parseMoney('650')).toBe(65000);
  });

  test('rounds a third decimal to the minor unit', () => {
    expect(parseMoney('1,005')).toBe(101);
  });

  test('returns null for invalid input', () => {
    expect(parseMoney('')).toBeNull();
  });
});

describe('formatDecimalInput', () => {
  test('uses the decimal separator of the language, no grouping', () => {
    expect(formatDecimalInput(1250.5, 'uk')).toBe('1250,5');
    expect(formatDecimalInput(1250.5, 'ro')).toBe('1250,5');
    expect(formatDecimalInput(1250.5, 'en')).toBe('1250.5');
  });
});

describe('formatMoneyInput', () => {
  test('shows minor units with two decimals', () => {
    expect(formatMoneyInput(1299, 'uk')).toBe('12,99');
    expect(formatMoneyInput(65000, 'en')).toBe('650.00');
  });
});
