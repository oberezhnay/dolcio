import { StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';

export interface SwitchRowProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

/** Label on the left, switch on the right ("Оплачено повністю"). */
export function SwitchRow({ label, value, onChange, disabled = false }: SwitchRowProps) {
  const { colors, spacing } = useTheme();

  return (
    <View style={[styles.row, { gap: spacing.md }, disabled && styles.disabled]}>
      <AppText style={styles.label}>{label}</AppText>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={colors.border}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    flex: 1,
  },
  disabled: {
    opacity: 0.4,
  },
});
