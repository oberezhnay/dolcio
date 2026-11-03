import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  PickerModal,
  Screen,
  SegmentedControl,
  SelectField,
  TextField,
} from '@/components/ui';
import { IncompatibleUnitsError } from '@/domain/assortment';
import type { RecipeData } from '@/features/recipes/use-recipe-data';
import { useNameSorter } from '@/features/recipes/use-recipe-data';
import type { Currency } from '@/i18n/format';
import type { Translation } from '@/i18n/locales/en';
import { useFormat } from '@/i18n/use-format';
import type { AssortmentItemInput } from '@/services/assortment-service';
import { useTheme } from '@/theme';

import {
  assortmentFormSchema,
  estimateItem,
  scalingPreview,
  toAssortmentInput,
  type AssortmentFormValues,
} from './form-values';

type ErrorKey = `assortment.errors.${keyof Translation['assortment']['errors']}`;

export interface AssortmentFormProps {
  initialValues: AssortmentFormValues;
  data: RecipeData;
  currency: Currency;
  onSubmit: (input: AssortmentItemInput) => Promise<void> | void;
  onCancel: () => void;
  /** extra content at the end, e.g. the archive button when editing */
  children?: ReactNode;
}

export function AssortmentForm({
  initialValues,
  data,
  currency,
  onSubmit,
  onCancel,
  children,
}: AssortmentFormProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const sortByName = useNameSorter();
  const [picking, setPicking] = useState(false);

  const schema = useMemo(
    () => assortmentFormSchema((id) => data.recipesById.get(id)?.yieldUnit),
    [data.recipesById],
  );
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<AssortmentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });
  const [recipeId, saleUnit] = useWatch({ control, name: ['recipeId', 'saleUnit'] });
  const recipe = data.recipesById.get(recipeId);

  // Zod messages are i18n keys (see form-values.ts).
  const errorText = (message?: string): string | undefined =>
    message ? t(message as ErrorKey) : undefined;

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(toAssortmentInput(values));
    } catch (error) {
      if (!(error instanceof IncompatibleUnitsError)) throw error;
      setError('saleUnit', { message: 'assortment.errors.incompatible' });
    }
  });

  const recipeItems = useMemo(
    () =>
      sortByName(data.recipes.filter((r) => !r.archivedAt)).map((r) => ({
        id: r.id,
        name: r.name,
        subtitle: format.quantity(r.yieldUnit, r.yieldQty),
      })),
    [data.recipes, sortByName, format],
  );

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
              label={t('assortment.name')}
              placeholder={t('assortment.namePlaceholder')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.name?.message)}
              autoCapitalize="sentences"
            />
          )}
        />
        <SelectField
          label={t('assortment.recipe')}
          value={recipe?.name}
          placeholder={t('assortment.chooseRecipe')}
          error={errorText(errors.recipeId?.message)}
          onPress={() => setPicking(true)}
        />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Controller
          control={control}
          name="saleUnit"
          render={({ field }) => (
            <>
              <SegmentedControl
                options={[
                  { value: 'kg', label: t('assortment.byKg') },
                  { value: 'pcs', label: t('assortment.byPiece') },
                ]}
                value={field.value}
                onChange={field.onChange}
              />
              {errors.saleUnit?.message && (
                <AppText variant="caption" color="danger">
                  {errorText(errors.saleUnit.message)}
                </AppText>
              )}
            </>
          )}
        />
        {saleUnit === 'pcs' && (
          <Controller
            control={control}
            name="unitWeight"
            render={({ field }) => (
              <TextField
                label={t('assortment.unitWeight')}
                unit={t('units.g')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors.unitWeight?.message)}
                keyboardType="decimal-pad"
              />
            )}
          />
        )}
        <Controller
          control={control}
          name="price"
          render={({ field }) => (
            <TextField
              label={saleUnit === 'kg' ? t('assortment.pricePerKg') : t('assortment.pricePerPiece')}
              unit={format.currencySymbol(currency)}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.price?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
      </Card>

      {recipe && <Estimate control={control} yieldUnit={recipe.yieldUnit} data={data} />}
      {recipe && <ScalingCheck control={control} yieldUnit={recipe.yieldUnit} data={data} />}

      {children}

      <PickerModal
        visible={picking}
        title={t('assortment.chooseRecipe')}
        items={recipeItems}
        onPick={(id) => {
          setValue('recipeId', id, { shouldValidate: isSubmitted });
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
        closeLabel={t('common.cancel')}
        searchLabel={t('recipes.search')}
        emptyText={recipeItems.length === 0 ? t('assortment.noRecipes') : t('recipes.nothingFound')}
      />
    </Screen>
  );
}

interface LiveProps {
  control: Control<AssortmentFormValues>;
  yieldUnit: 'g' | 'pcs';
  data: RecipeData;
}

/** Cost and profit of 1 kg / 1 piece at the typed price. */
function Estimate({ control, yieldUnit, data }: LiveProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const values = useWatch({ control }) as AssortmentFormValues;
  const estimate = estimateItem(values, yieldUnit, data.graph, data.prices);
  if (!estimate) return null;

  const perKg = values.saleUnit === 'kg';
  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={styles.line}>
        <AppText color="textMuted">{perKg ? t('assortment.costPerKg') : t('assortment.costPerPiece')}</AppText>
        <AppText variant="bodyStrong" style={styles.tabular}>
          {format.money(estimate.cost)}
        </AppText>
      </View>
      {estimate.profit !== null && (
        <View style={styles.line}>
          <AppText variant="bodyStrong">
            {perKg ? t('assortment.profitPerKg') : t('assortment.profitPerPiece')}
          </AppText>
          <AppText variant="money" color={estimate.profit < 0 ? 'danger' : 'success'}>
            {format.money(estimate.profit)}
          </AppText>
        </View>
      )}
      {estimate.marginPercent !== null && (
        <AppText variant="caption" color="textMuted" style={styles.right}>
          {t('assortment.margin', { percent: format.percent(estimate.marginPercent) })}
        </AppText>
      )}
      <AppText variant="caption" color="textMuted">
        {t('assortment.overheadNote')}
      </AppText>
    </Card>
  );
}

/** The recipe scaled to an amount the confectioner types, ingredient by ingredient. */
function ScalingCheck({ control, yieldUnit, data }: LiveProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const sortByName = useNameSorter();
  const values = useWatch({ control }) as AssortmentFormValues;
  const [amount, setAmount] = useState('1');
  const preview = scalingPreview(values, yieldUnit, amount, data.graph, data.prices);
  const unitLabel = values.saleUnit === 'kg' ? t('units.kg') : t('units.pcs');

  const lines = preview
    ? sortByName(
        preview.lines.map((line) => {
          const ingredient = data.ingredientsById.get(line.ingredientId);
          return { ...line, name: ingredient?.name ?? '?', unit: ingredient?.unit ?? 'g' };
        }),
      )
    : [];

  return (
    <Card style={{ gap: spacing.md }}>
      <AppText variant="bodyStrong">{t('assortment.check')}</AppText>
      <TextField
        label={t('assortment.checkAmount')}
        unit={unitLabel}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      {preview && (
        <View style={{ gap: spacing.sm }}>
          {lines.map((line) => (
            <View key={line.ingredientId} style={[styles.line, { gap: spacing.sm }]}>
              <AppText style={styles.grow} numberOfLines={1}>
                {line.name}
              </AppText>
              <AppText color="textMuted" style={styles.tabular}>
                {format.quantity(line.unit, line.qty)}
              </AppText>
              <AppText style={[styles.tabular, styles.cost]}>{format.money(line.cost)}</AppText>
            </View>
          ))}
          <View style={styles.line}>
            <AppText variant="bodyStrong">
              {t('assortment.checkTotal', { amount: `${amount.trim()} ${unitLabel}` })}
            </AppText>
            <AppText variant="money">{format.money(preview.total)}</AppText>
          </View>
        </View>
      )}
    </Card>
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
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  cost: {
    minWidth: 88,
    textAlign: 'right',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  right: {
    textAlign: 'right',
  },
});
