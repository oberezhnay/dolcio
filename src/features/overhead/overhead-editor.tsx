import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ConfirmSheet,
  IconButton,
  ListItem,
  RadioList,
  Screen,
  TextField,
} from '@/components/ui';
import { monthStart } from '@/domain/month';
import type { Currency } from '@/i18n/format';
import type { Translation } from '@/i18n/locales/en';
import { useFormat } from '@/i18n/use-format';
import type {
  Distribution,
  OverheadMonthData,
  OverheadMonthInput,
} from '@/services/overhead-service';
import { useSettings } from '@/providers/settings-context';
import { useTheme } from '@/theme';

import {
  formTotal,
  overheadFormSchema,
  toOverheadFormValues,
  toOverheadInput,
  type OverheadFormValues,
} from './form-values';

type ErrorKey = `overhead.errors.${keyof Translation['overhead']['errors']}`;

export interface OverheadEditorProps {
  data: OverheadMonthData;
  currency: Currency;
  onSave: (input: OverheadMonthInput) => Promise<void> | void;
  onCloseMonth: () => Promise<void> | void;
  onReopenMonth: () => Promise<void> | void;
}

function useDistributionOptions() {
  const { t } = useTranslation();
  return [
    { value: 'by_weight', label: t('overhead.byWeight') },
    { value: 'by_price', label: t('overhead.byPrice') },
    { value: 'percent', label: t('overhead.percent') },
    { value: 'fixed_per_order', label: t('overhead.fixed') },
  ] as const satisfies readonly { value: Distribution; label: string }[];
}

/** One month of overhead: costs, how they are split, closing. Read-only once closed. */
export function OverheadEditor(props: OverheadEditorProps) {
  return props.data.closedAt ? <ClosedMonth {...props} /> : <OpenMonth {...props} />;
}

function OpenMonth({ data, currency, onSave, onCloseMonth }: OverheadEditorProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { language } = useSettings();
  const format = useFormat();
  const distributionOptions = useDistributionOptions();
  const [confirmClose, setConfirmClose] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OverheadFormValues>({
    resolver: zodResolver(overheadFormSchema),
    defaultValues: toOverheadFormValues(data, language),
    mode: 'onTouched',
  });
  const lines = useFieldArray({ control, name: 'lines' });
  const distribution = useWatch({ control, name: 'distribution' });
  const monthLabel = format.month(monthStart(data.month));

  // Zod messages are i18n keys (see form-values.ts).
  const errorText = (message?: string): string | undefined =>
    message ? t(message as ErrorKey) : undefined;

  const save = handleSubmit((values) => onSave(toOverheadInput(values)));
  const linesUsed = distribution === 'by_weight' || distribution === 'by_price';

  return (
    <Screen
      scroll
      footer={<Button label={t('common.save')} onPress={save} loading={isSubmitting} block />}>
      {data.copiedFrom ? (
        <AppText color="textMuted">
          {t('overhead.copiedFrom', { month: format.month(monthStart(data.copiedFrom)) })}
        </AppText>
      ) : (
        !data.saved && <AppText color="textMuted">{t('overhead.notSaved')}</AppText>
      )}

      <AppText variant="bodyStrong" color="textMuted" style={styles.section}>
        {t('overhead.lines')}
      </AppText>
      <Card style={{ gap: spacing.md }}>
        {lines.fields.map((line, index) => (
          <LineRow
            key={line.id}
            control={control}
            index={index}
            currency={currency}
            nameError={errorText(errors.lines?.[index]?.name?.message)}
            amountError={errorText(errors.lines?.[index]?.amount?.message)}
            onRemove={() => lines.remove(index)}
          />
        ))}
        <Button
          label={t('overhead.addLine')}
          variant="text"
          onPress={() => lines.append({ name: '', amount: '' }, { shouldFocus: true })}
        />
        <Total control={control} />
      </Card>

      <Controller
        control={control}
        name="distribution"
        render={({ field }) => (
          <RadioList
            label={t('overhead.distribution')}
            options={distributionOptions}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      {distribution === 'percent' && (
        <Controller
          control={control}
          name="percent"
          render={({ field }) => (
            <TextField
              label={t('overhead.percentLabel')}
              unit="%"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.percent?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
      )}
      {distribution === 'fixed_per_order' && (
        <Controller
          control={control}
          name="fixedAmount"
          render={({ field }) => (
            <TextField
              label={t('overhead.fixedLabel')}
              unit={format.currencySymbol(currency)}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.fixedAmount?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
      )}
      {!linesUsed && <AppText color="textMuted">{t('overhead.linesUnused')}</AppText>}

      {data.saved && (
        <Button label={t('overhead.close')} variant="secondary" onPress={() => setConfirmClose(true)} block />
      )}
      <ConfirmSheet
        visible={confirmClose}
        title={t('overhead.closeTitle', { month: monthLabel })}
        message={t('overhead.closeMessage')}
        confirmLabel={t('overhead.close')}
        cancelLabel={t('common.cancel')}
        tone="primary"
        onConfirm={async () => {
          setConfirmClose(false);
          await onCloseMonth();
        }}
        onCancel={() => setConfirmClose(false)}
      />
    </Screen>
  );
}

interface LineRowProps {
  control: Control<OverheadFormValues>;
  index: number;
  currency: Currency;
  nameError?: string;
  amountError?: string;
  onRemove: () => void;
}

function LineRow({ control, index, currency, nameError, amountError, onRemove }: LineRowProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const { spacing } = useTheme();
  const name = useWatch({ control, name: `lines.${index}.name` });

  // Two rows, so a long name ("Пальне на закупівлі") stays readable on a narrow screen.
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.grow}>
          <Controller
            control={control}
            name={`lines.${index}.name`}
            render={({ field }) => (
              <TextField
                label={`${t('overhead.lineName')} ${index + 1}`}
                hideLabel
                placeholder={t('overhead.lineNamePlaceholder')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={nameError}
                autoCapitalize="sentences"
              />
            )}
          />
        </View>
        <IconButton
          icon="✕"
          label={t('overhead.remove', { name: name || `${index + 1}` })}
          onPress={onRemove}
        />
      </View>
      <View style={styles.amount}>
        <Controller
          control={control}
          name={`lines.${index}.amount`}
          render={({ field }) => (
            <TextField
              label={`${t('overhead.amount')} ${index + 1}`}
              hideLabel
              unit={format.currencySymbol(currency)}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={amountError}
              keyboardType="decimal-pad"
            />
          )}
        />
      </View>
    </View>
  );
}

function Total({ control }: { control: Control<OverheadFormValues> }) {
  const { t } = useTranslation();
  const format = useFormat();
  const values = useWatch({ control }) as OverheadFormValues;

  return (
    <View style={styles.totalLine}>
      <AppText variant="bodyStrong">{t('overhead.total')}</AppText>
      <AppText variant="money">{format.money(formTotal(values))}</AppText>
    </View>
  );
}

function ClosedMonth({ data, onReopenMonth }: OverheadEditorProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const distributionOptions = useDistributionOptions();
  const total = data.lines.reduce((sum, line) => sum + line.amount, 0);
  const distributionLabel = distributionOptions.find((o) => o.value === data.distribution)?.label;
  const detail =
    data.distribution === 'percent'
      ? `${(data.percentBp ?? 0) / 100} %`
      : data.distribution === 'fixed_per_order'
        ? format.money(data.fixedAmount ?? 0)
        : undefined;

  return (
    <Screen scroll>
      <AppText color="textMuted">{t('overhead.closedNote')}</AppText>
      <Card flush>
        {data.lines.map((line, index) => (
          <ListItem key={`${line.name}-${index}`} title={line.name} value={format.money(line.amount)} />
        ))}
        <ListItem title={t('overhead.total')} value={format.money(total)} last />
      </Card>
      <Card style={{ gap: spacing.xs }}>
        <AppText variant="caption" color="textMuted">
          {t('overhead.distribution')}
        </AppText>
        <AppText variant="bodyStrong">{distributionLabel}</AppText>
        {detail && <AppText>{detail}</AppText>}
      </Card>
      <Button label={t('overhead.reopen')} variant="secondary" onPress={onReopenMonth} block />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    fontSize: 14,
    lineHeight: 20,
    marginHorizontal: 4,
    marginBottom: -8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  amount: {
    width: 168,
  },
  totalLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
