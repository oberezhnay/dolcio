import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fonts, useTheme } from '@/theme';

import { AppText } from './app-text';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'editable'> {
  label: string;
  /** shown after the value: "г", "шт", "RON" */
  unit?: string;
  help?: string;
  error?: string;
  disabled?: boolean;
}

export function TextField({
  label,
  unit,
  help,
  error,
  disabled = false,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const [focused, setFocused] = useState(false);

  // Focus and error use a 2px border; padding shrinks by 1px so the text does not jump.
  const emphasized = focused || Boolean(error);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;

  return (
    <View style={[{ gap: spacing.xs }, disabled && styles.disabled]}>
      <AppText variant="caption" color="textMuted" style={styles.label}>
        {label}
      </AppText>
      <View
        style={[
          styles.box,
          {
            backgroundColor: focused ? colors.surface : colors.surfaceMuted,
            borderColor,
            borderWidth: emphasized ? 2 : 1,
            paddingHorizontal: emphasized ? spacing.md - 1 : spacing.md,
            borderRadius: radius.md,
            gap: spacing.sm,
          },
        ]}>
        <TextInput
          accessibilityLabel={label}
          editable={!disabled}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          style={[styles.input, typography.body, { color: colors.text }]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...inputProps}
        />
        {unit && (
          <AppText color="textMuted" style={styles.unit}>
            {unit}
          </AppText>
        )}
      </View>
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : help ? (
        <AppText variant="caption" color="textMuted">
          {help}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: fonts.semiBold,
  },
  box: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: 14,
  },
  disabled: {
    opacity: 0.5,
  },
});
