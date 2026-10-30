import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, IconButton } from '@/components/ui';
import { isMonthKey, monthKey, monthStart, shiftMonth, type MonthKey } from '@/domain/month';
import { OverheadEditor } from '@/features/overhead/overhead-editor';
import { useFormat } from '@/i18n/use-format';
import { useSettings } from '@/providers/settings-context';
import {
  closeOverheadMonth,
  getOverheadMonth,
  reopenOverheadMonth,
  saveOverheadMonth,
  type OverheadMonthData,
} from '@/services/overhead-service';
import { useTheme } from '@/theme';

/** Overhead of one month; ?month=YYYY-MM, the current month by default. */
export default function OverheadScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const format = useFormat();
  const { settings } = useSettings();
  const params = useLocalSearchParams<{ month?: string }>();
  const month: MonthKey = params.month && isMonthKey(params.month) ? params.month : monthKey(new Date());
  // Loaded data remembers its month, so another month's data is never shown.
  const [loaded, setLoaded] = useState<OverheadMonthData>();
  const data = loaded?.month === month ? loaded : undefined;

  useEffect(() => {
    // ignore a late answer for a month the user has already left
    let current = true;
    getOverheadMonth(month).then((result) => {
      if (current) setLoaded(result);
    });
    return () => {
      current = false;
    };
  }, [month]);

  /** Reads the month again after a save, close or reopen. */
  const reload = useCallback(async () => {
    setLoaded(await getOverheadMonth(month));
  }, [month]);

  const goTo = (delta: number) => router.setParams({ month: shiftMonth(month, delta) });

  return (
    <>
      <Stack.Screen options={{ title: t('overhead.title') }} />
      <View
        style={[
          styles.nav,
          { backgroundColor: colors.surface, borderBottomColor: colors.border, paddingHorizontal: spacing.sm },
        ]}>
        <IconButton icon="‹" label={t('overhead.prevMonth')} onPress={() => goTo(-1)} color="text" />
        <View style={styles.title}>
          <AppText variant="title">{format.month(monthStart(month))}</AppText>
          {data && (
            <AppText variant="caption" color={data.closedAt ? 'warning' : 'textMuted'}>
              {data.closedAt ? t('overhead.closed') : t('overhead.open')}
            </AppText>
          )}
        </View>
        <IconButton icon="›" label={t('overhead.nextMonth')} onPress={() => goTo(1)} color="text" />
      </View>
      {data && (
        <OverheadEditor
          // a fresh form after every reload, so it shows what was saved
          key={`${month}-${data.saved}-${data.closedAt?.getTime() ?? 'open'}`}
          data={data}
          currency={settings.currency}
          onSave={async (input) => {
            await saveOverheadMonth(month, input);
            await reload();
          }}
          onCloseMonth={async () => {
            await closeOverheadMonth(month);
            await reload();
          }}
          onReopenMonth={async () => {
            await reopenOverheadMonth(month);
            await reload();
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  nav: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    flex: 1,
    alignItems: 'center',
  },
});
