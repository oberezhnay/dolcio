import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Screen, TextField } from '@/components/ui';
import type { Currency } from '@/i18n/format';
import type { Translation } from '@/i18n/locales/en';
import { useFormat } from '@/i18n/use-format';
import type { PackagingInput } from '@/services/packaging-service';
import { useTheme } from '@/theme';

import { packagingFormSchema, toPackagingInput, type PackagingFormValues } from './form-values';

type ErrorKey = `packaging.errors.${keyof Translation['packaging']['errors']}`;

export interface PackagingFormProps {
  initialValues: PackagingFormValues;
  currency: Currency;
  onSubmit: (input: PackagingInput) => Promise<void> | void;
  onCancel: () => void;
  /** extra content at the end, e.g. the archive button when editing */
  children?: ReactNode;
}

export function PackagingForm({ initialValues, currency, onSubmit, onCancel, children }: PackagingFormProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PackagingFormValues>({
    resolver: zodResolver(packagingFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });

  // Zod messages are i18n keys (see form-values.ts).
  const errorText = (message?: string): string | undefined =>
    message ? t(message as ErrorKey) : undefined;

  const submit = handleSubmit((values) => onSubmit(toPackagingInput(values)));

  return (
    <Screen
      scroll
      footer={
        <View style={[styles.actions, { gap: spacing.md }]}>
          <View style={styles.cancel}>
            <Button label={t('common.cancel')} variant="secondary" onPress={onCancel} block />
          </View>
          <View style={styles.save}>
            <Button label={t('common.save')} onPress={submit} loading={isSubmitting} block />
          </View>
        </View>
      }>
      <Card style={{ gap: spacing.md }}>
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <TextField
              label={t('packaging.name')}
              placeholder={t('packaging.namePlaceholder')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.name?.message)}
              autoCapitalize="sentences"
            />
          )}
        />
        <Controller
          control={control}
          name="unitCost"
          render={({ field }) => (
            <TextField
              label={t('packaging.cost')}
              unit={format.currencySymbol(currency)}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.unitCost?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
        <Controller
          control={control}
          name="stock"
          render={({ field }) => (
            <TextField
              label={t('packaging.stock')}
              help={t('packaging.stockHint')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.stock?.message)}
              keyboardType="number-pad"
            />
          )}
        />
      </Card>

      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
  },
  cancel: {
    flex: 1,
  },
  // 1:2 from the design truncates "Скасувати" / "Anulează" on a 390px screen
  save: {
    flex: 1.5,
  },
});
