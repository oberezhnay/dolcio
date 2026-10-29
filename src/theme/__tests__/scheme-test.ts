import { resolveColorScheme } from '../scheme';

describe('resolveColorScheme', () => {
  test('uses an explicit choice regardless of the system', () => {
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
    expect(resolveColorScheme('light', 'dark')).toBe('light');
  });

  test('follows the system when set to system', () => {
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
  });

  test('defaults to light when the system gives no answer', () => {
    expect(resolveColorScheme('system', null)).toBe('light');
  });
});
