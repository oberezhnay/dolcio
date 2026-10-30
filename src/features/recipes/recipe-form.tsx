import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  IconButton,
  Screen,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { recipeCost } from '@/domain/recipe-graph';
import type { Id } from '@/domain/types';
import type { Translation } from '@/i18n/locales/en';
import { useFormat } from '@/i18n/use-format';
import {
  RecipeCycleError,
  RecipeYieldUnitInUseError,
  type RecipeInput,
} from '@/services/recipe-service';
import { fonts, useTheme } from '@/theme';

import { ComponentPicker } from './component-picker';
import {
  estimateCost,
  recipeFormSchema,
  toRecipeInput,
  YIELD_UNITS,
  type RecipeFormValues,
} from './form-values';
import type { RecipeData } from './use-recipe-data';

type ErrorKey = `recipes.errors.${keyof Translation['recipes']['errors']}`;

export interface RecipeFormProps {
  /** null for a new recipe */
  editedId: Id | null;
  initialValues: RecipeFormValues;
  data: RecipeData;
  onSubmit: (input: RecipeInput) => Promise<void>;
  /** extra content under the lines, e.g. the archive button when editing */
  children?: ReactNode;
}

export function RecipeForm({ editedId, initialValues, data, onSubmit, children }: RecipeFormProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [picking, setPicking] = useState(false);
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RecipeFormValues>({
    resolver: zodResolver(recipeFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });
  const lines = useFieldArray({ control, name: 'lines' });

  // Zod messages are i18n keys (see form-values.ts).
  const errorText = (message?: string): string | undefined =>
    message ? t(message as ErrorKey) : undefined;

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(toRecipeInput(values));
    } catch (error) {
      if (error instanceof RecipeCycleError) {
        setError('root', { message: 'recipes.errors.cycle' });
      } else if (error instanceof RecipeYieldUnitInUseError) {
        setError('yieldUnit', { message: 'recipes.errors.yieldUnitInUse' });
      } else {
        throw error;
      }
    }
  });

  return (
    <Screen
      scroll
      footer={
        <>
          <CostSummary control={control} editedId={editedId} data={data} />
          <Button label={t('common.save')} onPress={submit} loading={isSubmitting} block />
        </>
      }>
      <Card style={{ gap: spacing.md }}>
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <TextField
              label={t('recipes.name')}
              placeholder={t('recipes.namePlaceholder')}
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
          name="yieldAmount"
          render={({ field }) => (
            <TextField
              label={t('recipes.yield')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.yieldAmount?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
        <Controller
          control={control}
          name="yieldUnit"
          render={({ field }) => (
            <>
              <SegmentedControl
                options={YIELD_UNITS.map((unit) => ({ value: unit, label: t(`units.${unit}`) }))}
                value={field.value}
                onChange={field.onChange}
              />
              {errors.yieldUnit?.message && (
                <AppText variant="caption" color="danger">
                  {errorText(errors.yieldUnit.message)}
                </AppText>
              )}
            </>
          )}
        />
      </Card>

      <AppText variant="bodyStrong" color="textMuted" style={styles.section}>
        {t('recipes.lines')}
      </AppText>
      <Card style={{ gap: spacing.md }}>
        {lines.fields.map((line, index) => (
          <LineRow
            key={line.id}
            control={control}
            index={index}
            kind={line.kind}
            refId={line.refId}
            data={data}
            error={errorText(errors.lines?.[index]?.qty?.message)}
            onRemove={() => lines.remove(index)}
          />
        ))}
        <Button label={t('recipes.addLine')} variant="text" onPress={() => setPicking(true)} />
      </Card>
      {(errors.lines?.root?.message ?? errors.lines?.message) && (
        <AppText variant="caption" color="danger">
          {errorText(errors.lines?.root?.message ?? errors.lines?.message)}
        </AppText>
      )}
      {errors.root?.message && (
        <AppText variant="caption" color="danger">
          {errorText(errors.root.message)}
        </AppText>
      )}

      {children}

      <ComponentPicker
        visible={picking}
        editedId={editedId}
        data={data}
        onClose={() => setPicking(false)}
        onPick={(kind, refId) => {
          lines.append({ kind, refId, qty: '' }, { shouldFocus: true });
          setPicking(false);
        }}
      />
    </Screen>
  );
}

interface LineRowProps {
  control: Control<RecipeFormValues>;
  index: number;
  kind: 'ingredient' | 'recipe';
  refId: Id;
  data: RecipeData;
  error?: string;
  onRemove: () => void;
}

/** Ingredient: name + quantity. Semi-finished: dashed card with its yield and cost. */
function LineRow({ control, index, kind, refId, data, error, onRemove }: LineRowProps) {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const format = useFormat();

  const ingredient = kind === 'ingredient' ? data.ingredientsById.get(refId) : undefined;
  const recipe = kind === 'recipe' ? data.recipesById.get(refId) : undefined;
  const name = ingredient?.name ?? recipe?.name ?? '?';
  const unit = ingredient?.unit ?? recipe?.yieldUnit ?? 'g';

  const qtyField = (
    <Controller
      control={control}
      name={`lines.${index}.qty`}
      render={({ field }) => (
        <View style={styles.qty}>
          <TextField
            label={name}
            hideLabel
            unit={t(`units.${unit}`)}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={error}
            keyboardType="decimal-pad"
          />
        </View>
      )}
    />
  );
  const remove = (
    <IconButton icon="✕" label={t('recipes.remove', { name })} onPress={onRemove} />
  );

  if (kind === 'ingredient') {
    return (
      <View style={[styles.row, { gap: spacing.sm }]}>
        <AppText style={styles.name} numberOfLines={2}>
          {name}
        </AppText>
        {qtyField}
        {remove}
      </View>
    );
  }

  let cost: string | undefined;
  try {
    cost = format.money(recipeCost(refId, data.graph, data.prices));
  } catch {
    cost = undefined;
  }

  return (
    <View
      style={[
        styles.semi,
        { borderColor: colors.primary, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
      ]}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View
          style={[
            styles.chip,
            { borderColor: colors.primary, borderRadius: radius.full, paddingHorizontal: 10 },
          ]}>
          <AppText variant="caption" color="primary" style={styles.chipText}>
            {t('recipes.semiFinished')}
          </AppText>
        </View>
        <View style={styles.name} />
        {qtyField}
        {remove}
      </View>
      <View>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {name}
        </AppText>
        {recipe && cost && (
          <AppText variant="caption" color="textMuted">
            {t('recipes.subRecipeInfo', {
              yield: format.quantity(recipe.yieldUnit, recipe.yieldQty),
              cost,
            })}
          </AppText>
        )}
      </View>
    </View>
  );
}

/** Pinned summary: live cost of the whole yield and per 100 g / per piece. */
function CostSummary({
  control,
  editedId,
  data,
}: {
  control: Control<RecipeFormValues>;
  editedId: Id | null;
  data: RecipeData;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const values = useWatch({ control }) as RecipeFormValues;
  const estimate = estimateCost(values, editedId, data.graph, data.prices);

  return (
    <View style={styles.summary}>
      <View style={styles.summaryLine}>
        <AppText variant="bodyStrong">{t('recipes.cost')}</AppText>
        <AppText variant="money">
          {estimate ? format.money(estimate.total) : '—'}
        </AppText>
      </View>
      <View style={styles.summaryLine}>
        <AppText color="textMuted">
          {estimate && !estimate.per100g ? t('recipes.perPiece') : t('recipes.per100g')}
        </AppText>
        <AppText style={styles.tabular}>{estimate ? format.money(estimate.per) : '—'}</AppText>
      </View>
    </View>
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
    alignItems: 'center',
  },
  name: {
    flex: 1,
    minWidth: 0,
  },
  qty: {
    width: 112,
  },
  semi: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  chip: {
    borderWidth: 1,
    paddingVertical: 4,
  },
  chipText: {
    fontFamily: fonts.semiBold,
  },
  summary: {
    gap: 4,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
