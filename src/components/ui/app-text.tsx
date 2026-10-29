import { Text, type TextProps } from 'react-native';

import { useTheme, type ColorTokens, type typography } from '@/theme';

export type TextColor = Exclude<keyof ColorTokens, 'status'>;

export interface AppTextProps extends TextProps {
  variant?: keyof typeof typography;
  color?: TextColor;
}

/** Text with a typography role and a semantic color token. */
export function AppText({ variant = 'body', color = 'text', style, ...props }: AppTextProps) {
  const theme = useTheme();

  return (
    <Text style={[theme.typography[variant], { color: theme.colors[color] }, style]} {...props} />
  );
}
