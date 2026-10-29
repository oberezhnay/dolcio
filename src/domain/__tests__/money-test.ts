import { roundMinor } from '../money';

describe('roundMinor', () => {
  test('keeps whole amounts unchanged', () => {
    expect(roundMinor(1250)).toBe(1250);
  });

  test('rounds below half down', () => {
    expect(roundMinor(10.49)).toBe(10);
  });

  test('rounds half up', () => {
    expect(roundMinor(10.5)).toBe(11);
  });

  test('rounds negative half away from zero (loss-making order)', () => {
    expect(roundMinor(-10.5)).toBe(-11);
  });

  test('is not fooled by binary float error', () => {
    // 1.005 * 100 === 100.49999999999999 in IEEE 754
    expect(roundMinor(1.005 * 100)).toBe(101);
  });

  test('returns 0 for negative zero', () => {
    expect(Object.is(roundMinor(-0.2), 0)).toBe(true);
  });
});
