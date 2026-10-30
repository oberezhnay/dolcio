import { roundMinor } from '@/domain/money';

import type { Language } from './language';

const DECIMAL_SEPARATOR: Record<Language, string> = { uk: ',', ro: ',', en: '.' };

/**
 * Parses a number typed by the user. Accepts "," or "." as the decimal separator
 * and spaces as group separators. When both "," and "." appear, the last one is
 * the decimal separator ("1.250,50" and "1,250.50" are both 1250.5).
 */
export function parseDecimal(text: string): number | null {
  let normalized = text.replace(/[\s\u00a0\u202f]/g, '');
  const lastComma = normalized.lastIndexOf(',');
  const lastDot = normalized.lastIndexOf('.');

  if (lastComma !== -1 && lastDot !== -1) {
    const groupSeparator = lastComma > lastDot ? '.' : ',';
    normalized = normalized.split(groupSeparator).join('');
  }
  normalized = normalized.replace(',', '.');

  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null;
}

/** "12,99" → 1299 minor units. */
export function parseMoney(text: string): number | null {
  const value = parseDecimal(text);
  return value === null ? null : roundMinor(value * 100);
}

/** 1250.5 → "1250,5" (uk, ro) or "1250.5" (en), for an editable field. */
export function formatDecimalInput(value: number, language: Language): string {
  return String(value).replace('.', DECIMAL_SEPARATOR[language]);
}

/** 1299 → "12,99" (uk, ro) or "12.99" (en), for an editable field. */
export function formatMoneyInput(minor: number, language: Language): string {
  return (minor / 100).toFixed(2).replace('.', DECIMAL_SEPARATOR[language]);
}
