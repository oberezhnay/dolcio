import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextStyle } from 'react-native';

import { formatDecimalInput, parseDecimal } from '@/i18n/number-input';
import { useSettings } from '@/providers/settings-context';
import { useTheme } from '@/theme';

import { AppText } from './app-text';

export interface StepperProps {
  /** what is counted, for screen readers */
  label: string;
  /** as typed, e.g. "2,5" */
  value: string;
  onChange: (value: string) => void;
  /** 0.5 for kg, 1 for pieces; also the smallest value the buttons give */
  step: number;
  unit: string;
}

// see TextField: the stepper's own frame shows focus
const webNoFocusOutline =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

/** − 2,5 кг + (design: .stepper). The middle can also be typed into. */
export function Stepper({ label, value, onChange, step, unit }: StepperProps) {
  const { t } = useTranslation();
  const { language } = useSettings();
  const { colors, radius, typography } = useTheme();

  const shift = (delta: number) => {
    const current = parseDecimal(value) ?? 0;
    // round to the step so 2,3 + 0,5 gives 2,8 without float noise
    const next = Math.max(step, Math.round((current + delta) / step) * step || step);
    onChange(formatDecimalInput(Number(next.toFixed(3)), language));
  };

  return (
    <View
      style={[
        styles.frame,
        { borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.decrease', { label })}
        onPress={() => shift(-step)}
        style={styles.button}>
        <AppText variant="title" color="primary">
          −
        </AppText>
      </Pressable>
      <View style={styles.middle}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          selectionColor={colors.primary}
          style={[styles.input, typography.bodyStrong, { color: colors.text }, webNoFocusOutline]}
        />
        <AppText variant="bodyStrong">{unit}</AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.increase', { label })}
        onPress={() => shift(step)}
        style={styles.button}>
        <AppText variant="title" color="primary">
          +
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  button: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 72,
    justifyContent: 'center',
  },
  input: {
    width: 48,
    minWidth: 0,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
});
