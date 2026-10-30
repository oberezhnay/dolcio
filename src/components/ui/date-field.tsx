import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { monthKey } from '@/domain/month';
import { useFormat } from '@/i18n/use-format';
import { useTheme } from '@/theme';

import { CalendarMonth } from './calendar-month';
import { SelectField } from './select-field';

export interface DateFieldProps {
  label: string;
  value: Date | null;
  /** the chosen day at midnight; callers add the time */
  onChange: (day: Date) => void;
  error?: string;
}

/** A date chosen on a month grid (native pickers are not available on web). */
export function DateField({ label, value, onChange, error }: DateFieldProps) {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => monthKey(value ?? new Date()));

  const show = () => {
    setMonth(monthKey(value ?? new Date()));
    setOpen(true);
  };

  return (
    <>
      <SelectField
        label={label}
        value={value ? format.date(value) : undefined}
        placeholder={t('common.pickDate')}
        error={error}
        onPress={show}
      />
      {open && (
        <Modal transparent animationType="fade" visible onRequestClose={() => setOpen(false)}>
          <Pressable
            accessibilityLabel={t('common.cancel')}
            style={styles.backdrop}
            onPress={() => setOpen(false)}
          />
          <View style={styles.center} pointerEvents="box-none">
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                  padding: spacing.md,
                },
              ]}>
              <CalendarMonth
                month={month}
                selected={value}
                onMonthChange={setMonth}
                onSelect={(day) => {
                  setOpen(false);
                  onChange(day);
                }}
              />
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
  },
});
