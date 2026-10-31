import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { toOrderFormValues } from '@/features/orders/form-values';
import { OrderForm } from '@/features/orders/order-form';
import { useOrderData } from '@/features/orders/use-order-data';
import { useSettings } from '@/providers/settings-context';
import { createOrder } from '@/services/order-service';

export default function NewOrderScreen() {
  const { t } = useTranslation();
  const { settings, language } = useSettings();
  const data = useOrderData();
  // opened from the calendar: ?date=YYYY-MM-DD
  const { date } = useLocalSearchParams<{ date?: string }>();
  const initialValues = toOrderFormValues(undefined, language);
  const match = date && /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (match) {
    initialValues.dueDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  return (
    <>
      <Stack.Screen options={{ title: t('orders.new') }} />
      {data.loaded && (
        <OrderForm
          initialValues={initialValues}
          data={data}
          currency={settings.currency}
          overheadShare={null}
          onSubmit={async (input) => {
            const id = await createOrder(input);
            router.replace({ pathname: '/orders/[id]', params: { id } });
          }}
          onCancel={() => router.back()}
        />
      )}
    </>
  );
}
