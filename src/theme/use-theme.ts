import { useColorScheme } from 'react-native';

import { useSettings } from '@/providers/settings-provider';

import { resolveColorScheme } from './scheme';
import { colors, radius, spacing, typography } from './tokens';

export function useTheme() {
  const { settings } = useSettings();
  const scheme = resolveColorScheme(settings.theme, useColorScheme());

  return { scheme, colors: colors[scheme], spacing, radius, typography };
}
