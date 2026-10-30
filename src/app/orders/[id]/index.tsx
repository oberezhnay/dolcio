import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OrderCard } from '@/features/orders/order-card';
import {
  getOrder,
  setOrderPaid,
  setOrderStatus,
  type OrderDetails,
} from '@/services/order-service';

export default function OrderScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetails>();

  // reload whenever the screen comes back into view, e.g. after editing
  useFocusEffect(
    useCallback(() => {
      let current = true;
      getOrder(id).then((result) => {
        if (current) setOrder(result);
      });
      return () => {
        current = false;
      };
    }, [id]),
  );

  const reload = async () => setOrder(await getOrder(id));

  return (
    <>
      <Stack.Screen options={{ title: t('orders.card') }} />
      {order && (
        <OrderCard
          order={order}
          onEdit={() => router.push({ pathname: '/orders/[id]/edit', params: { id } })}
          onStatus={async (status) => {
            await setOrderStatus(id, status);
            await reload();
          }}
          onPaid={async (paid) => {
            await setOrderPaid(id, paid);
            await reload();
          }}
        />
      )}
    </>
  );
}
