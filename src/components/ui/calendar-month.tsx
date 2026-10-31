import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { dayKey, monthGrid } from '@/domain/calendar';
import { monthStart, shiftMonth, type MonthKey } from '@/domain/month';
import { useFormat } from '@/i18n/use-format';
import { useTheme } from '@/theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

export interface CalendarMonthProps {
  month: MonthKey;
  selected: Date | null;
  onSelect: (day: Date) => void;
  onMonthChange: (month: MonthKey) => void;
  /** dot colors under a day, by dayKey (orders on that day) */
  marks?: Record<string, string[]>;
  /** when the screen shows the month and the arrows itself */
  hideHeader?: boolean;
}

const DOT = 7;

/** Month grid from the design (.cal): weeks from Monday, selected day in primary. */
export function CalendarMonth({
  month,
  selected,
  onSelect,
  onMonthChange,
  marks = {},
  hideHeader = false,
}: CalendarMonthProps) {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const format = useFormat();
  const weeks = monthGrid(month);
  const selectedKey = selected ? dayKey(selected) : null;
  const todayKey = dayKey(new Date());
  // any full week gives the weekday names in order
  const firstFullWeek = weeks.find((week) => week.every(Boolean)) as Date[];

  return (
    <View style={{ gap: spacing.sm }}>
      {!hideHeader && (
        <View style={styles.header}>
          <IconButton
            icon="‹"
            label={t('common.prevMonth')}
            onPress={() => onMonthChange(shiftMonth(month, -1))}
            color="text"
          />
          <AppText variant="title" style={styles.title}>
            {format.month(monthStart(month))}
          </AppText>
          <IconButton
            icon="›"
            label={t('common.nextMonth')}
            onPress={() => onMonthChange(shiftMonth(month, 1))}
            color="text"
          />
        </View>
      )}

      <View style={[styles.week, { gap: spacing.xs }]}>
        {firstFullWeek.map((day) => (
          <AppText key={day.getDay()} variant="caption" color="textMuted" style={styles.weekday}>
            {format.weekdayShort(day)}
          </AppText>
        ))}
      </View>

      {weeks.map((week, index) => (
        <View key={index} style={[styles.week, { gap: spacing.xs }]}>
          {week.map((day, cell) => {
            if (!day) return <View key={cell} style={styles.cell} />;
            const key = dayKey(day);
            const isSelected = key === selectedKey;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={format.date(day)}
                aria-selected={isSelected}
                onPress={() => onSelect(day)}
                style={({ pressed }) => [
                  styles.cell,
                  styles.day,
                  { borderRadius: radius.md },
                  isSelected && { backgroundColor: colors.primary },
                  !isSelected && key === todayKey && { borderWidth: 1.5, borderColor: colors.primary },
                  pressed && !isSelected && { backgroundColor: colors.surfaceMuted },
                ]}>
                <AppText color={isSelected ? 'onPrimary' : 'text'} style={styles.number}>
                  {day.getDate()}
                </AppText>
                <View style={styles.dots}>
                  {(marks[key] ?? []).slice(0, 3).map((color, i) => (
                    <View
                      key={i}
                      style={[styles.dot, { backgroundColor: isSelected ? colors.onPrimary : color }]}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
  },
  cell: {
    flex: 1,
    minHeight: 48,
  },
  day: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  number: {
    fontSize: 14,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  dots: {
    flexDirection: 'row',
    gap: 3,
    height: DOT,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
});
