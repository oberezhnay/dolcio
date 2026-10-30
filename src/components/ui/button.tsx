import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText, type TextColor } from './app-text';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'text';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  /** stretch to the parent's width */
  block?: boolean;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  block = false,
}: ButtonProps) {
  const { colors, radius, spacing } = useTheme();
  const inactive = disabled || loading;

  const looks: Record<ButtonVariant, { background: string; border: string; text: TextColor }> = {
    primary: { background: colors.primary, border: colors.primary, text: 'onPrimary' },
    secondary: { background: colors.surfaceMuted, border: colors.border, text: 'text' },
    danger: { background: 'transparent', border: colors.danger, text: 'danger' },
    text: { background: 'transparent', border: 'transparent', text: 'primary' },
  };
  const { background, border, text } = looks[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: background,
          borderColor: border,
          borderRadius: radius.md,
          paddingHorizontal: variant === 'text' ? spacing.md : block ? spacing.lg : 20,
          alignSelf: block ? 'stretch' : 'auto',
        },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.content, { gap: spacing.sm }]}>
        {loading && <ActivityIndicator size="small" color={colors[text]} />}
        <AppText variant="bodyStrong" color={text} numberOfLines={1}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.4,
  },
});
