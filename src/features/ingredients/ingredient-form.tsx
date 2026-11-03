import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen, SegmentedControl, TextField } from '@/components/ui';
import type { Currency } from '@/i18n/format';
import type { Translation } from '@/i18n/locales/en';
import { useFormat } from '@/i18n/use-format';
import { IngredientUnitInUseError, type IngredientInput } from '@/services/ingredient-service';
import { useTheme } from '@/theme';

import {
  ingredientFormSchema,
  PACK_UNITS,
  toIngredientInput,
  type IngredientFormValues,
} from './form-values';

type ErrorKey = `ingredients.errors.${keyof Translation['ingredients']['errors']}`;

export interface IngredientFormProps {
  initialValues: IngredientFormValues;
  currency: Currency;
  onSubmit: (input: IngredientInput) => void | Promise<void>;
  onCancel: () => void;
  /** extra content under the fields, e.g. the archive button when editing */
  children?: ReactNode;
}

export function IngredientForm({
  initialValues,
  currency,
  onSubmit,
  onCancel,
  children,
}: IngredientFormProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<IngredientFormValues>({
    resolver: zodResolver(ingredientFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });

  const packUnit = useWatch({ control, name: 'packUnit' });

  // Zod messages are i18n keys (see form-values.ts).
  const errorText = (message?: string): string | undefined =>
    message ? t(message as ErrorKey) : undefined;

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(toIngredientInput(values));
    } catch (error) {
      if (!(error instanceof IngredientUnitInUseError)) throw error;
      setError('packUnit', { message: 'ingredients.errors.unitInUse' });
    }
  });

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
              label={t('ingredients.name')}
              placeholder={t('ingredients.namePlaceholder')}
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
          name="packageAmount"
          render={({ field }) => (
            <TextField
              label={t('ingredients.package')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.packageAmount?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
        <Controller
          control={control}
          name="packUnit"
          render={({ field }) => (
            <>
              <SegmentedControl
                options={PACK_UNITS.map((unit) => ({ value: unit, label: t(`units.${unit}`) }))}
                value={field.value}
                onChange={field.onChange}
              />
              {errors.packUnit?.message && (
                <AppText variant="caption" color="danger">
                  {errorText(errors.packUnit.message)}
                </AppText>
              )}
            </>
          )}
        />
        <Controller
          control={control}
          name="price"
          render={({ field }) => (
            <TextField
              label={t('ingredients.price')}
              unit={format.currencySymbol(currency)}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.price?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
        <Controller
          control={control}
          name="stock"
          render={({ field }) => (
            <TextField
              label={t('ingredients.stock')}
              help={t('ingredients.stockHint')}
              unit={t(`units.${packUnit}`)}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.stock?.message)}
              keyboardType="decimal-pad"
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
