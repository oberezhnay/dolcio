import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { fonts, useTheme } from '@/theme';

import { AppText } from './app-text';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'editable'> {
  label: string;
  /** shown after the value: "г", "шт", "RON" */
  unit?: string;
  help?: string;
  error?: string;
  disabled?: boolean;
  /** keep the label for screen readers only, e.g. a quantity next to an ingredient name */
  hideLabel?: boolean;
}

export function TextField({
  label,
  unit,
  help,
  error,
  disabled = false,
  hideLabel = false,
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
      {!hideLabel && (
        <AppText variant="caption" color="textMuted" style={styles.label}>
          {label}
        </AppText>
      )}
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
          style={[styles.input, typography.body, { color: colors.text }, webNoFocusOutline]}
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

// The box border shows focus. Chrome draws its own ring with `outline-style: auto`,
// which ignores outline width; React Native's types do not list 'none'.
const webNoFocusOutline =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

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
    // a web <input> has an intrinsic width; without this it pushes the unit out of a narrow field
    minWidth: 0,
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
