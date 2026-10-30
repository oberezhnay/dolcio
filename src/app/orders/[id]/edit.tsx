import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { toOrderFormValues } from '@/features/orders/form-values';
import { OrderForm } from '@/features/orders/order-form';
import { useOrderData } from '@/features/orders/use-order-data';
import { useSettings } from '@/providers/settings-context';
import { getOrder, updateOrder, type OrderDetails } from '@/services/order-service';

export default function EditOrderScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { settings, language } = useSettings();
  const data = useOrderData();
  const [order, setOrder] = useState<OrderDetails>();

  useEffect(() => {
    let current = true;
    getOrder(id).then((result) => {
      if (current) setOrder(result);
    });
    return () => {
      current = false;
    };
  }, [id]);

  return (
    <>
      <Stack.Screen options={{ title: t('orders.edit') }} />
      {order && data.loaded && (
        <OrderForm
          key={order.id}
          initialValues={toOrderFormValues(order, language)}
          data={data}
          currency={settings.currency}
          overheadShare={order.overheadShare}
          onSubmit={async (input) => {
            await updateOrder(id, input);
            router.back();
          }}
          onCancel={() => router.back()}
        />
      )}
    </>
  );
}
