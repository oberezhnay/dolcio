import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';
import { Card } from './card';

export interface RadioOption<T extends string> {
  value: T;
  label: string;
}

export interface RadioListProps<T extends string> {
  /** group name for screen readers; shown as a section title */
  label: string;
  options: readonly RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const DOT = 22;

/** One choice from a list whose labels are too long for a segmented control. */
export function RadioList<T extends string>({ label, options, value, onChange }: RadioListProps<T>) {
  const { colors, spacing } = useTheme();

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: spacing.sm }}>
      <AppText variant="bodyStrong" color="textMuted" style={styles.title}>
        {label}
      </AppText>
      <Card flush>
        {options.map((option, index) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              aria-checked={checked}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.row,
                {
                  gap: spacing.md,
                  paddingHorizontal: spacing.lg,
                  borderBottomColor: colors.border,
                  borderBottomWidth: index === options.length - 1 ? 0 : StyleSheet.hairlineWidth,
                },
                pressed && { backgroundColor: colors.surfaceMuted },
              ]}>
              <AppText style={styles.label}>{option.label}</AppText>
              <View style={[styles.dot, { borderColor: checked ? colors.primary : colors.textMuted }]}>
                {checked && <View style={[styles.inner, { backgroundColor: colors.primary }]} />}
              </View>
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 14,
    lineHeight: 20,
    marginHorizontal: 4,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    flex: 1,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: DOT / 2,
    height: DOT / 2,
    borderRadius: DOT / 4,
  },
});
