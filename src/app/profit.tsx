import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ProfitView } from '@/features/profit/profit-view';

/** Profit of the done orders, month by month. */
export default function ProfitScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('profit.title') }} />
      <ProfitView
        onOpenOrder={(id) => router.push({ pathname: '/orders/[id]', params: { id } })}
        onOpenOverhead={(month) => router.push({ pathname: '/overhead', params: { month } })}
      />
    </>
  );
}
