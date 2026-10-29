export const LANGUAGES = ['uk', 'en', 'ro'] as const;
export type Language = (typeof LANGUAGES)[number];

export const FALLBACK_LANGUAGE: Language = 'en';

function isLanguage(code: string | null): code is Language {
  return (LANGUAGES as readonly (string | null)[]).includes(code);
}

/**
 * The language from settings, or the first supported device language,
 * or English (PLAN.md §2, Languages).
 */
export function resolveLanguage(
  setting: Language | null,
  deviceLanguageCodes: readonly (string | null)[],
): Language {
  return setting ?? deviceLanguageCodes.find(isLanguage) ?? FALLBACK_LANGUAGE;
}
