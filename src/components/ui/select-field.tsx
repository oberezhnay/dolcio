import { Pressable, StyleSheet, View } from 'react-native';

import { fonts, useTheme } from '@/theme';

import { AppText } from './app-text';

export interface SelectFieldProps {
  label: string;
  /** the chosen option's text; the placeholder is shown when empty */
  value?: string;
  placeholder: string;
  error?: string;
  onPress: () => void;
}

/** Looks like a TextField; pressing it opens a chooser (e.g. PickerModal). */
export function SelectField({ label, value, placeholder, error, onPress }: SelectFieldProps) {
  const { colors, radius, spacing } = useTheme();

  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="caption" color="textMuted" style={styles.label}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.box,
          {
            backgroundColor: pressed ? colors.surface : colors.surfaceMuted,
            borderColor: error ? colors.danger : colors.border,
            borderWidth: error ? 2 : 1,
            paddingHorizontal: error ? spacing.md - 1 : spacing.md,
            borderRadius: radius.md,
            gap: spacing.sm,
          },
        ]}>
        <AppText color={value ? 'text' : 'textMuted'} numberOfLines={1} style={styles.value}>
          {value || placeholder}
        </AppText>
        <AppText color="textMuted" style={styles.chevron}>
          ›
        </AppText>
      </Pressable>
      {error && (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      )}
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
  value: {
    flex: 1,
  },
  chevron: {
    fontSize: 20,
  },
});
