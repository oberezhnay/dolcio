export type ThemeSetting = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

/** Explicit choice wins; `system` follows the device, light if unknown. */
export function resolveColorScheme(
  setting: ThemeSetting,
  system: string | null | undefined,
): ColorScheme {
  if (setting !== 'system') return setting;
  return system === 'dark' ? 'dark' : 'light';
}
