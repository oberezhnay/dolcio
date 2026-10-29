import { resolveLanguage } from '../language';

describe('resolveLanguage', () => {
  test('uses the language chosen in settings', () => {
    expect(resolveLanguage('ro', ['uk'])).toBe('ro');
  });

  test('follows the device when settings say null', () => {
    expect(resolveLanguage(null, ['uk'])).toBe('uk');
  });

  test('takes the first supported device language', () => {
    expect(resolveLanguage(null, ['de', 'ro', 'uk'])).toBe('ro');
  });

  test('falls back to English when no device language is supported', () => {
    expect(resolveLanguage(null, ['de', null])).toBe('en');
  });
});
