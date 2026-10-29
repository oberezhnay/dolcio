import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  ListItem,
  Screen,
  SegmentedControl,
  StatusBadge,
  SwitchRow,
  TextField,
} from '@/components/ui';
import type { OrderStatus } from '@/domain';
import { useFormat } from '@/i18n/use-format';
import { useSettings } from '@/providers/settings-context';
import { updateSettings } from '@/services/settings-service';
import { useTheme } from '@/theme';

// TODO: temporary component showcase for checking the design on a device.
// Remove once real screens exist.

const STATUSES: OrderStatus[] = ['pending', 'confirmed', 'in_progress', 'done', 'cancelled'];

export default function Preview() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { spacing } = useTheme();
  const format = useFormat();
  const [name, setName] = useState('Олександра Коваленко');
  const [paid, setPaid] = useState(false);
  const [sheet, setSheet] = useState(false);

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Preview' }} />

      <AppText variant="heading">Dolcio</AppText>

      <SegmentedControl
        options={[
          { value: 'light', label: t('settings.themeLight') },
          { value: 'dark', label: t('settings.themeDark') },
          { value: 'system', label: t('settings.themeSystem') },
        ]}
        value={settings.theme}
        onChange={(theme) => updateSettings({ theme })}
      />
      <SegmentedControl
        options={[
          { value: 'uk', label: 'UK' },
          { value: 'en', label: 'EN' },
          { value: 'ro', label: 'RO' },
        ]}
        value={settings.language ?? 'en'}
        onChange={(language) => updateSettings({ language })}
      />

      <AppText variant="title">{t('common.save')}</AppText>
      <Button label={t('common.save')} onPress={() => {}} block />
      <Button label={t('common.save')} onPress={() => {}} block disabled />
      <Button label={t('common.save')} onPress={() => {}} block loading />
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Button label={t('common.cancel')} variant="secondary" onPress={() => {}} block />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={t('common.delete')} variant="danger" onPress={() => setSheet(true)} block />
        </View>
      </View>
      <Button label={`+ ${t('common.add')}`} variant="text" onPress={() => {}} />

      <TextField label="Клієнт" value={name} onChangeText={setName} placeholder="Ім’я клієнта" />
      <TextField
        label="Ціна"
        value="0,00"
        unit={settings.currency}
        keyboardType="decimal-pad"
        error="Введіть суму більшу за 0"
        onChangeText={() => {}}
      />
      <TextField label="Передоплата" value="200,00" unit={settings.currency} disabled onChangeText={() => {}} />
      <TextField label="Кількість" value="625" unit="г" keyboardType="numeric" onChangeText={() => {}} />

      <SwitchRow label="Оплачено повністю" value={paid} onChange={setPaid} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {STATUSES.map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </View>

      <Card>
        <AppText variant="bodyStrong">Торт «Медовик»</AppText>
        <AppText variant="money">{format.money(65000)}</AppText>
        <AppText variant="caption" color="textMuted">
          2,5 кг · {format.date(new Date(2026, 10, 8))}
        </AppText>
      </Card>

      <Card flush>
        <ListItem title="Борошно" subtitle="1 кг" value={format.money(450)} onPress={() => {}} />
        <ListItem title="Вершки 33%" subtitle="1 л" value={format.money(6150)} onPress={() => {}} last />
      </Card>

      <AppText variant="money" color="success">
        {format.money(30555)}
      </AppText>
      <AppText variant="money" color="danger">
        {format.money(-3520)}
      </AppText>

      <EmptyState title="Ще немає інгредієнтів" actionLabel={t('common.add')} onAction={() => {}} />

      <ConfirmSheet
        visible={sheet}
        title="Архівувати інгредієнт?"
        message="Історію замовлень буде збережено."
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => setSheet(false)}
        onCancel={() => setSheet(false)}
      />
    </Screen>
  );
}
