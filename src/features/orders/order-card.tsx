import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ConfirmSheet,
  ListItem,
  Screen,
  StatusBadge,
} from '@/components/ui';
import { isEditable, nextStep } from '@/domain/order-status';
import { balanceDue, orderTotals } from '@/domain/profit';
import type { OrderStatus } from '@/domain/types';
import { formatDecimalInput } from '@/i18n/number-input';
import { useFormat } from '@/i18n/use-format';
import { useSettings } from '@/providers/settings-context';
import type { OrderDetails } from '@/services/order-service';
import { useTheme } from '@/theme';

export interface OrderCardProps {
  order: OrderDetails;
  onEdit: () => void;
  onStatus: (status: OrderStatus) => void;
  onPaid: (paid: boolean) => void;
}

const NEXT_LABEL = {
  confirmed: 'orders.toConfirmed',
  in_progress: 'orders.toInProgress',
  done: 'orders.toDone',
} as const;

/** A phone number can be called or texted; a messenger handle is only shown. */
function phoneOf(contact: string): string | null {
  return /^\+?[\d\s()-]{6,}$/.test(contact.trim()) ? contact.replace(/[^\d+]/g, '') : null;
}

/** The order at a glance (design 3.2): pickup, client, payment, contents, profit, next step. */
export function OrderCard({ order, onEdit, onStatus, onPaid }: OrderCardProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { language } = useSettings();
  const format = useFormat();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const totals = orderTotals({
    price: order.price,
    directCost: order.directCost,
    overheadShare: order.overheadShare,
  });
  const margin = order.price > 0 ? Math.round((totals.profit / order.price) * 100) : null;
  const balance = balanceDue(order);
  const phone = phoneOf(order.clientContact);
  const next = nextStep(order.status);
  const editable = isEditable(order.status);

  const footer =
    order.status === 'done' ? (
      <Button label={t('orders.backToWork')} variant="secondary" onPress={() => onStatus('in_progress')} block />
    ) : order.status === 'cancelled' ? (
      <Button label={t('orders.restore')} variant="secondary" onPress={() => onStatus('confirmed')} block />
    ) : (
      <View style={[styles.row, { gap: spacing.md }]}>
        <View style={styles.grow}>
          <Button label={t('orders.editAction')} variant="secondary" onPress={onEdit} block />
        </View>
        {next && (
          <View style={styles.grow}>
            <Button label={t(NEXT_LABEL[next as keyof typeof NEXT_LABEL])} onPress={() => onStatus(next)} block />
          </View>
        )}
      </View>
    );

  return (
    <Screen scroll footer={footer}>
      <Card style={{ gap: spacing.sm }}>
        <View style={[styles.row, styles.between]}>
          <StatusBadge status={order.status} />
          <AppText variant="caption" color="textMuted">
            {t('orders.due')}
          </AppText>
        </View>
        <AppText variant="title">{format.dayTime(order.dueAt)}</AppText>
        <AppText variant="bodyStrong">{order.clientName}</AppText>
        {order.clientContact !== '' && (
          <AppText variant="caption" color="textMuted" style={styles.tabular}>
            {order.clientContact}
          </AppText>
        )}
        {phone && (
          <View style={[styles.row, { gap: spacing.md }]}>
            <View style={styles.grow}>
              <Button
                label={t('orders.call')}
                variant="secondary"
                onPress={() => Linking.openURL(`tel:${phone}`)}
                block
              />
            </View>
            <View style={styles.grow}>
              <Button
                label={t('orders.message')}
                variant="secondary"
                onPress={() => Linking.openURL(`sms:${phone}`)}
                block
              />
            </View>
          </View>
        )}
      </Card>

      <Card style={{ gap: spacing.sm }}>
        {order.paid ? (
          <>
            <AppText variant="bodyStrong" color="success">
              {t('orders.paidInFull')}
            </AppText>
            <Button label={t('orders.markUnpaid')} variant="text" onPress={() => onPaid(false)} />
          </>
        ) : (
          <>
            <View style={[styles.row, styles.between]}>
              <AppText variant="caption" color="warning">
                {t('orders.balance')}
              </AppText>
              <AppText variant="money" color="warning">
                {format.money(balance)}
              </AppText>
            </View>
            <Button label={t('orders.markPaid')} variant="secondary" onPress={() => onPaid(true)} block />
          </>
        )}
        <AppText variant="caption" color="textMuted" style={styles.tabular}>
          {t('orders.priceLine', {
            price: format.money(order.price),
            prepayment: format.money(order.prepayment),
          })}
        </AppText>
      </Card>

      <AppText variant="bodyStrong" color="textMuted" style={styles.section}>
        {t('orders.composition')}
      </AppText>
      <Card flush>
        {order.lines.map((line, index) => (
          <ListItem
            key={`line-${index}`}
            title={line.name}
            subtitle={`${formatDecimalInput(line.amount, language)} ${t(line.saleUnit === 'kg' ? 'units.kg' : 'units.pcs')}`}
            value={format.money(line.price)}
          />
        ))}
        {order.decor.map((item, index) => (
          <ListItem
            key={`decor-${index}`}
            title={`${item.name} ×${formatDecimalInput(item.qty, language)}`}
            value={format.money(item.qty * item.unitCost)}
          />
        ))}
        {order.packaging.map((item, index) => (
          <ListItem
            key={`box-${index}`}
            title={`${item.name} ×${formatDecimalInput(item.qty, language)}`}
            value={format.money(item.qty * item.unitCost)}
          />
        ))}
        {order.packagingCost > 0 && (
          <ListItem title={t('orders.packaging')} value={format.money(order.packagingCost)} />
        )}
      </Card>
      {order.notes !== '' && (
        <Card>
          <AppText variant="caption" color="textMuted">
            {t('orders.notes')}
          </AppText>
          <AppText>{order.notes}</AppText>
        </Card>
      )}

      <Card style={{ gap: spacing.sm }}>
        <View style={[styles.row, styles.between]}>
          <AppText color="textMuted">{t('orders.direct')}</AppText>
          <AppText style={styles.tabular}>{format.money(order.directCost)}</AppText>
        </View>
        <View style={[styles.row, styles.between]}>
          <AppText color="textMuted">{t('orders.overhead')}</AppText>
          <AppText style={styles.tabular}>{format.money(order.overheadShare)}</AppText>
        </View>
        <View style={[styles.row, styles.between]}>
          <AppText variant="bodyStrong">{t('orders.cost')}</AppText>
          <AppText variant="bodyStrong" style={styles.tabular}>
            {format.money(totals.cost)}
          </AppText>
        </View>
        <View style={[styles.row, styles.between]}>
          <AppText variant="bodyStrong">
            {t('orders.profit')}
            {margin !== null && (
              <AppText variant="caption" color="textMuted">
                {` · ${t('orders.margin', { percent: margin })}`}
              </AppText>
            )}
          </AppText>
          <AppText variant="money" color={totals.profit < 0 ? 'danger' : 'success'}>
            {format.money(totals.profit)}
          </AppText>
        </View>
      </Card>

      {!editable && order.status === 'done' && (
        <AppText variant="caption" color="textMuted">
          {t('orders.lockedNote')}
        </AppText>
      )}
      {editable && (
        <Button
          label={t('orders.cancelOrder')}
          variant="danger"
          onPress={() => setConfirmCancel(true)}
          block
        />
      )}
      <ConfirmSheet
        visible={confirmCancel}
        title={t('orders.cancelTitle')}
        message={t('orders.cancelMessage')}
        confirmLabel={t('orders.cancelOrder')}
        cancelLabel={t('orders.keepOrder')}
        onConfirm={() => {
          setConfirmCancel(false);
          onStatus('cancelled');
        }}
        onCancel={() => setConfirmCancel(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  between: {
    justifyContent: 'space-between',
  },
  grow: {
    flex: 1,
  },
  section: {
    fontSize: 14,
    lineHeight: 20,
    marginHorizontal: 4,
    marginBottom: -8,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
