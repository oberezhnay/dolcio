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
import { useNameSorter, type RecipeData } from '@/features/recipes/use-recipe-data';
import type { Currency } from '@/i18n/format';
import type { Translation } from '@/i18n/locales/en';
import { useFormat } from '@/i18n/use-format';
import type { DecorInput } from '@/services/decor-service';
import { useTheme } from '@/theme';

import { decorFormSchema, estimateDecor, toDecorInput, type DecorFormValues } from './form-values';

type ErrorKey = `decor.errors.${keyof Translation['decor']['errors']}`;

export interface DecorFormProps {
  initialValues: DecorFormValues;
  data: RecipeData;
  currency: Currency;
  onSubmit: (input: DecorInput) => Promise<void> | void;
  onCancel: () => void;
  /** extra content at the end, e.g. the archive button when editing */
  children?: ReactNode;
}

export function DecorForm({ initialValues, data, currency, onSubmit, onCancel, children }: DecorFormProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const sortByName = useNameSorter();
  const [picking, setPicking] = useState(false);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<DecorFormValues>({
    resolver: zodResolver(decorFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });
  const [kind, recipeId] = useWatch({ control, name: ['kind', 'recipeId'] });
  const recipe = data.recipesById.get(recipeId);

  // Zod messages are i18n keys (see form-values.ts).
  const errorText = (message?: string): string | undefined =>
    message ? t(message as ErrorKey) : undefined;

  const submit = handleSubmit((values) => onSubmit(toDecorInput(values)));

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
              label={t('decor.name')}
              placeholder={t('decor.namePlaceholder')}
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
          name="kind"
          render={({ field }) => (
            <SegmentedControl
              options={[
                { value: 'recipe', label: t('decor.homemade') },
                { value: 'manual', label: t('decor.bought') },
              ]}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {kind === 'recipe' ? (
          <>
            <SelectField
              label={t('decor.recipe')}
              value={recipe?.name}
              placeholder={t('decor.chooseRecipe')}
              error={errorText(errors.recipeId?.message)}
              onPress={() => setPicking(true)}
            />
            <Controller
              control={control}
              name="recipeQty"
              render={({ field }) => (
                <TextField
                  label={t('decor.recipeQty')}
                  unit={t(`units.${recipe?.yieldUnit ?? 'g'}`)}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errorText(errors.recipeQty?.message)}
                  keyboardType="decimal-pad"
                />
              )}
            />
          </>
        ) : (
          <Controller
            control={control}
            name="manualCost"
            render={({ field }) => (
              <TextField
                label={t('decor.manualCost')}
                unit={format.currencySymbol(currency)}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors.manualCost?.message)}
                keyboardType="decimal-pad"
              />
            )}
          />
        )}
      </Card>

      <UnitCost control={control} data={data} />

      {children}

      <PickerModal
        visible={picking}
        title={t('decor.chooseRecipe')}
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

/** Live cost of one piece. */
function UnitCost({ control, data }: { control: Control<DecorFormValues>; data: RecipeData }) {
  const { t } = useTranslation();
  const format = useFormat();
  const values = useWatch({ control }) as DecorFormValues;
  const cost = estimateDecor(values, data.graph, data.prices);
  if (cost === null) return null;

  return (
    <Card style={styles.line}>
      <AppText variant="bodyStrong">{t('decor.unitCost')}</AppText>
      <AppText variant="money">{format.money(cost)}</AppText>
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
});
