import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, EmptyState, IconButton, Screen } from '@/components/ui';
import { monthKey, monthStart, shiftMonth, type MonthKey } from '@/domain/month';
import { profitReport } from '@/domain/profit';
import { useFormat } from '@/i18n/use-format';
import { useTheme } from '@/theme';

import { useProfitData } from './use-profit-data';

export interface ProfitViewProps {
  onOpenOrder: (id: string) => void;
  onOpenOverhead: (month: MonthKey) => void;
}

const DASH = '–';
const MINUS = '−';

/** A negative figure is written with a real minus sign instead of a hyphen. */
function withMinus(text: string): string {
  return text.replace(/^-/, MINUS);
}

/** Profit of the done orders of one calendar month, and the orders it comes from. */
export function ProfitView({ onOpenOrder, onOpenOverhead }: ProfitViewProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const format = useFormat();
  const data = useProfitData();
  const [month, setMonth] = useState<MonthKey>(() => monthKey(new Date()));
  const report = useMemo(() => profitReport(month, data.orders), [month, data.orders]);

  if (!data.loaded) return <Screen scroll>{null}</Screen>;

  const money = (minor: number) => withMinus(format.money(minor));
  const percent = (value: number | null) => (value === null ? DASH : withMinus(`${value}%`));
  const tone = (value: number) => (value < 0 ? 'danger' : 'success');

  const stats: [label: string, value: string][] = [
    [t('profit.margin'), percent(report.margin)],
    [t('profit.revenue'), money(report.revenue)],
    [t('profit.cost'), money(report.cost)],
    [t('profit.overhead'), money(report.overhead)],
    [t('profit.done'), String(report.count)],
  ];

  return (
    <Screen scroll>
      <View style={styles.nav}>
        <IconButton icon="‹" label={t('common.prevMonth')} onPress={() => setMonth(shiftMonth(month, -1))} color="text" />
        <AppText variant="title" style={styles.navTitle}>
          {format.month(monthStart(month))}
        </AppText>
        <IconButton icon="›" label={t('common.nextMonth')} onPress={() => setMonth(shiftMonth(month, 1))} color="text" />
      </View>

      {!data.closedMonths.has(month) && (
        <Card style={{ gap: spacing.md, backgroundColor: colors.surfaceMuted }}>
          <AppText color="warning">{t('profit.notClosed')}</AppText>
          <Button label={t('profit.closeMonth')} variant="secondary" onPress={() => onOpenOverhead(month)} block />
        </Card>
      )}

      <Card testID="profit-card" style={{ gap: spacing.sm }}>
        <AppText variant="caption" color="textMuted">
          {t('profit.summary')}
        </AppText>
        <AppText testID="profit-total" variant="heading" color={tone(report.profit)} style={styles.tabular}>
          {money(report.profit)}
        </AppText>
        {stats.map(([label, value]) => (
          <View key={label} testID="profit-stat" style={styles.between}>
            <AppText color="textMuted">{label}</AppText>
            <AppText variant="bodyStrong" style={styles.tabular}>
              {value}
            </AppText>
          </View>
        ))}
      </Card>

      {report.count === 0 ? (
        <EmptyState title={t('profit.empty')} />
      ) : (
        <Card flush testID="profit-list">
          {report.rows.map((row, index) => (
            <Pressable
              key={row.id}
              testID={`profit-row-${row.id}`}
              accessibilityRole="button"
              onPress={() => onOpenOrder(row.id)}
              style={({ pressed }) => [
                styles.row,
                {
                  gap: spacing.md,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.md,
                  borderBottomColor: colors.border,
                  borderBottomWidth: index === report.rows.length - 1 ? 0 : StyleSheet.hairlineWidth,
                },
                pressed && { backgroundColor: colors.surfaceMuted },
              ]}>
              <View style={styles.grow}>
                <AppText variant="bodyStrong" numberOfLines={2}>
                  {row.clientName}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {format.dayMonth(row.dueAt)}
                </AppText>
              </View>
              <View style={styles.right}>
                <AppText variant="caption" color="textMuted" style={styles.tabular}>
                  {money(row.price)}
                </AppText>
                <AppText variant="bodyStrong" color={tone(row.profit)} style={styles.tabular}>
                  {money(row.profit)}
                </AppText>
                <AppText variant="caption" color={row.margin !== null && row.margin < 0 ? 'danger' : 'textMuted'}>
                  {percent(row.margin)}
                </AppText>
              </View>
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navTitle: {
    flex: 1,
    textAlign: 'center',
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  right: {
    alignItems: 'flex-end',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
