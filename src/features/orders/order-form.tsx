import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormSetValue,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  DateField,
  IconButton,
  PickerModal,
  Screen,
  Stepper,
  SwitchRow,
  TextField,
} from '@/components/ui';
import { ingredientsCost } from '@/domain/cost';
import { decorUnitCost } from '@/domain/decor';
import type { Id } from '@/domain/types';
import { useNameSorter } from '@/features/recipes/use-recipe-data';
import type { Currency } from '@/i18n/format';
import type { Translation } from '@/i18n/locales/en';
import { formatMoneyInput, parseDecimal } from '@/i18n/number-input';
import { useFormat } from '@/i18n/use-format';
import { useSettings } from '@/providers/settings-context';
import { toDecorSpec } from '@/services/decor-service';
import type { OrderInput } from '@/services/order-service';
import { useTheme } from '@/theme';

import {
  estimateOrder,
  newLine,
  orderFormSchema,
  rescaleLine,
  resetLineRecipe,
  suggestedPrice,
  toOrderInput,
  type OrderFormValues,
} from './form-values';
import type { OrderData } from './use-order-data';

type ErrorKey = `orders.errors.${keyof Translation['orders']['errors']}`;
const MANUAL_DECOR = '__manual__';

export interface OrderFormProps {
  initialValues: OrderFormValues;
  data: OrderData;
  currency: Currency;
  /** the saved order's overhead share; null for a new order */
  overheadShare: number | null;
  onSubmit: (input: OrderInput) => Promise<void> | void;
  onCancel: () => void;
}

export function OrderForm({ initialValues, data, currency, overheadShare, onSubmit, onCancel }: OrderFormProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { language } = useSettings();
  const format = useFormat();
  const sortByName = useNameSorter();
  const [picking, setPicking] = useState<'line' | 'decor' | 'box' | null>(null);
  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });
  const lines = useFieldArray({ control, name: 'lines' });
  const decor = useFieldArray({ control, name: 'decor' });
  const boxes = useFieldArray({ control, name: 'packaging' });

  // Zod messages are i18n keys (see form-values.ts).
  const errorText = (message?: string): string | undefined => (message ? t(message as ErrorKey) : undefined);
  const submit = handleSubmit((values) => onSubmit(toOrderInput(values)));
  const currencyLabel = format.currencySymbol(currency);

  const itemChoices = useMemo(
    () =>
      sortByName(data.assortment.filter((item) => !item.archivedAt)).map((item) => ({
        id: item.id,
        name: item.name,
        subtitle: `${format.money(item.defaultPrice)} / ${t(item.saleUnit === 'kg' ? 'units.kg' : 'units.pcs')}`,
      })),
    [data.assortment, sortByName, format, t],
  );
  const decorCosts = useMemo(() => {
    const costs = new Map<string, number>();
    for (const item of data.decor) {
      try {
        costs.set(item.id, decorUnitCost(toDecorSpec(item), data.graph, data.prices));
      } catch {
        costs.set(item.id, 0);
      }
    }
    return costs;
  }, [data.decor, data.graph, data.prices]);
  const decorChoices = useMemo(
    () => [
      { id: MANUAL_DECOR, name: t('orders.decorByHand') },
      ...sortByName(data.decor.filter((item) => !item.archivedAt)).map((item) => ({
        id: item.id,
        name: item.name,
        subtitle: format.money(decorCosts.get(item.id) ?? 0),
      })),
    ],
    [data.decor, decorCosts, sortByName, format, t],
  );

  const boxChoices = useMemo(
    () =>
      sortByName(data.packaging.filter((item) => !item.archivedAt)).map((item) => ({
        id: item.id,
        name: item.name,
        subtitle: format.money(item.unitCost),
      })),
    [data.packaging, sortByName, format],
  );

  const addLine = (itemId: Id) => {
    const item = data.assortmentById.get(itemId);
    const recipe = item && data.recipesById.get(item.recipeId);
    if (item && recipe) {
      lines.append(newLine(item, recipe, 1, data.graph, language), {
        shouldFocus: false,
      });
    }
  };
  const addDecor = (decorId: Id) => {
    const item = data.decor.find((d) => d.id === decorId);
    decor.append(
      item
        ? {
            decorId: item.id,
            name: item.name,
            qty: '1',
            unitCost: formatMoneyInput(Math.round(decorCosts.get(item.id) ?? 0), language),
          }
        : { decorId: null, name: '', qty: '1', unitCost: '' },
      { shouldFocus: !item },
    );
  };

  const addBox = (packagingId: Id) => {
    const item = data.packaging.find((p) => p.id === packagingId);
    if (item) {
      boxes.append(
        {
          packagingId: item.id,
          name: item.name,
          qty: '1',
          unitCost: formatMoneyInput(item.unitCost, language),
        },
        { shouldFocus: false },
      );
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          <FooterSummary control={control} data={data} overheadShare={overheadShare} />
          <View style={[styles.actions, { gap: spacing.md }]}>
            <View style={styles.cancel}>
              <Button label={t('common.cancel')} variant="secondary" onPress={onCancel} block />
            </View>
            <View style={styles.save}>
              <Button label={t('common.save')} onPress={submit} loading={isSubmitting} block />
            </View>
          </View>
        </>
      }>
      <Section title={t('orders.client')} />
      <Card style={{ gap: spacing.md }}>
        <Controller
          control={control}
          name="clientName"
          render={({ field }) => (
            <TextField
              label={t('orders.clientName')}
              placeholder={t('orders.clientNamePlaceholder')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.clientName?.message)}
              autoCapitalize="words"
            />
          )}
        />
        <Controller
          control={control}
          name="clientContact"
          render={({ field }) => (
            <TextField
              label={t('orders.contact')}
              placeholder={t('orders.contactPlaceholder')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="phone-pad"
            />
          )}
        />
      </Card>

      <Section title={t('orders.due')} />
      <Card style={[styles.row, { gap: spacing.md, alignItems: 'flex-start' }]}>
        <View style={styles.grow}>
          <Controller
            control={control}
            name="dueDate"
            render={({ field }) => (
              <DateField
                label={t('orders.dueDate')}
                value={field.value}
                onChange={field.onChange}
                error={errorText(errors.dueDate?.message)}
              />
            )}
          />
        </View>
        <View style={styles.time}>
          <Controller
            control={control}
            name="dueTime"
            render={({ field }) => (
              <TextField
                label={t('orders.dueTime')}
                placeholder="14:00"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors.dueTime?.message)}
                keyboardType="numbers-and-punctuation"
              />
            )}
          />
        </View>
      </Card>

      <Section
        title={t('orders.lines')}
        action={<Button label={t('orders.add')} variant="text" onPress={() => setPicking('line')} />}
      />
      {lines.fields.map((line, index) => (
        <LineCard
          key={line.id}
          control={control}
          index={index}
          data={data}
          currencyLabel={currencyLabel}
          getValues={getValues}
          setValue={setValue}
          errorText={errorText}
          errors={errors.lines?.[index]}
          onRemove={() => lines.remove(index)}
        />
      ))}
      {(errors.lines?.root?.message ?? errors.lines?.message) && (
        <AppText variant="caption" color="danger">
          {errorText(errors.lines?.root?.message ?? errors.lines?.message)}
        </AppText>
      )}

      <Section
        title={t('orders.decor')}
        action={<Button label={t('orders.add')} variant="text" onPress={() => setPicking('decor')} />}
      />
      {decor.fields.length > 0 && (
        <Card style={{ gap: spacing.md }}>
          {decor.fields.map((item, index) => (
            <DecorRow
              key={item.id}
              control={control}
              index={index}
              currencyLabel={currencyLabel}
              errorText={errorText}
              errors={errors.decor?.[index]}
              onRemove={() => decor.remove(index)}
            />
          ))}
        </Card>
      )}

      <Section
        title={t('orders.boxes')}
        action={<Button label={t('orders.add')} variant="text" onPress={() => setPicking('box')} />}
      />
      <Card style={{ gap: spacing.md }}>
        {boxes.fields.map((item, index) => (
          <BoxRow
            key={item.id}
            control={control}
            index={index}
            currencyLabel={currencyLabel}
            errorText={errorText}
            errors={errors.packaging?.[index]}
            onRemove={() => boxes.remove(index)}
          />
        ))}
        <Controller
          control={control}
          name="packagingCost"
          render={({ field }) => (
            <TextField
              label={t('orders.packaging')}
              unit={currencyLabel}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.packagingCost?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
      </Card>

      <Section title={t('orders.payment')} />
      <Card style={{ gap: spacing.md }}>
        <PriceField
          control={control}
          setValue={setValue}
          currencyLabel={currencyLabel}
          error={errorText(errors.price?.message)}
        />
        <Controller
          control={control}
          name="prepayment"
          render={({ field }) => (
            <TextField
              label={t('orders.prepayment')}
              unit={currencyLabel}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(errors.prepayment?.message)}
              keyboardType="decimal-pad"
            />
          )}
        />
        <Controller
          control={control}
          name="paid"
          render={({ field }) => (
            <SwitchRow label={t('orders.paidFull')} value={field.value} onChange={field.onChange} />
          )}
        />
      </Card>

      <Card>
        <Controller
          control={control}
          name="notes"
          render={({ field }) => (
            <TextField
              label={t('orders.notes')}
              placeholder={t('orders.notesPlaceholder')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              multiline
            />
          )}
        />
      </Card>

      <SummaryCard control={control} data={data} overheadShare={overheadShare} />

      <PickerModal
        visible={picking === 'line'}
        title={t('orders.pickItem')}
        items={itemChoices}
        onPick={(id) => {
          setPicking(null);
          addLine(id);
        }}
        onClose={() => setPicking(null)}
        closeLabel={t('common.cancel')}
        searchLabel={t('recipes.search')}
        emptyText={itemChoices.length === 0 ? t('orders.noAssortment') : t('recipes.nothingFound')}
      />
      <PickerModal
        visible={picking === 'decor'}
        title={t('orders.pickDecor')}
        items={decorChoices}
        onPick={(id) => {
          setPicking(null);
          addDecor(id);
        }}
        onClose={() => setPicking(null)}
        closeLabel={t('common.cancel')}
        searchLabel={t('recipes.search')}
        emptyText={t('recipes.nothingFound')}
      />
      <PickerModal
        visible={picking === 'box'}
        title={t('orders.pickBox')}
        items={boxChoices}
        onPick={(id) => {
          setPicking(null);
          addBox(id);
        }}
        onClose={() => setPicking(null)}
        closeLabel={t('common.cancel')}
        searchLabel={t('recipes.search')}
        emptyText={boxChoices.length === 0 ? t('orders.noBoxes') : t('recipes.nothingFound')}
      />
    </Screen>
  );
}

function Section({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <View style={[styles.row, styles.section]}>
      <AppText variant="bodyStrong" color="textMuted" style={styles.sectionTitle}>
        {title}
      </AppText>
      {action}
    </View>
  );
}

type ErrorText = (message?: string) => string | undefined;

interface LineCardProps {
  control: Control<OrderFormValues>;
  index: number;
  data: OrderData;
  currencyLabel: string;
  getValues: UseFormGetValues<OrderFormValues>;
  setValue: UseFormSetValue<OrderFormValues>;
  errorText: ErrorText;
  errors?: { amount?: { message?: string }; price?: { message?: string } };
  onRemove: () => void;
}

/** Item, amount stepper, line price, cost; the recipe copy opens below. */
function LineCard({
  control,
  index,
  data,
  currencyLabel,
  getValues,
  setValue,
  errorText,
  errors,
  onRemove,
}: LineCardProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { language } = useSettings();
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const line = useWatch({ control, name: `lines.${index}` });
  const item = data.assortmentById.get(line.assortmentItemId);
  const recipe = item && data.recipesById.get(item.recipeId);
  const name = item?.name ?? '?';

  const copy = new Map(
    line.ingredients.flatMap((i) => {
      const qty = parseDecimal(i.qty);
      return qty !== null && data.prices.has(i.ingredientId) ? [[i.ingredientId, qty] as const] : [];
    }),
  );
  const cost = ingredientsCost(copy, data.prices);

  const setLine = (next: typeof line) => setValue(`lines.${index}`, next, { shouldDirty: true });

  return (
    <Card style={{ gap: spacing.md }}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <AppText variant="bodyStrong" style={styles.grow}>
          {name}
        </AppText>
        <View style={styles.linePrice}>
          <Controller
            control={control}
            name={`lines.${index}.price`}
            render={({ field }) => (
              <TextField
                label={t('orders.linePrice', { name })}
                hideLabel
                unit={currencyLabel}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors?.price?.message)}
                keyboardType="decimal-pad"
              />
            )}
          />
        </View>
      </View>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Stepper
          label={`${t('orders.amount')}: ${name}`}
          value={line.amount}
          step={item?.saleUnit === 'kg' ? 0.5 : 1}
          unit={t(item?.saleUnit === 'kg' ? 'units.kg' : 'units.pcs')}
          onChange={(amount) => item && setLine(rescaleLine(getValues(`lines.${index}`), amount, item, language))}
        />
        <View style={styles.grow} />
        <Button
          label={open ? t('orders.recipeHide') : t('orders.recipeShow')}
          variant="text"
          onPress={() => setOpen(!open)}
        />
        <IconButton icon="✕" label={t('orders.remove', { name })} onPress={onRemove} />
      </View>
      {errors?.amount?.message && (
        <AppText variant="caption" color="danger">
          {errorText(errors.amount.message)}
        </AppText>
      )}
      <AppText variant="caption" color="textMuted">
        {t('orders.lineCost', {
          cost: format.money(cost),
          count: line.ingredients.length,
        })}
      </AppText>
      {open && (
        <View style={{ gap: spacing.sm }}>
          {line.ingredients.map((ingredient, j) => {
            const known = data.ingredientsById.get(ingredient.ingredientId);
            return (
              <View key={ingredient.ingredientId} style={[styles.row, { gap: spacing.sm }]}>
                <AppText style={styles.grow}>{known?.name ?? '?'}</AppText>
                <View style={styles.qty}>
                  <Controller
                    control={control}
                    name={`lines.${index}.ingredients.${j}.qty`}
                    render={({ field }) => (
                      <TextField
                        label={known?.name ?? '?'}
                        hideLabel
                        unit={t(`units.${known?.unit ?? 'g'}`)}
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        keyboardType="decimal-pad"
                      />
                    )}
                  />
                </View>
              </View>
            );
          })}
          {item && recipe && (
            <Button
              label={t('orders.resetRecipe')}
              variant="text"
              onPress={() => setLine(resetLineRecipe(getValues(`lines.${index}`), item, recipe, data.graph, language))}
            />
          )}
        </View>
      )}
    </Card>
  );
}

interface DecorRowProps {
  control: Control<OrderFormValues>;
  index: number;
  currencyLabel: string;
  errorText: ErrorText;
  errors?: {
    name?: { message?: string };
    qty?: { message?: string };
    unitCost?: { message?: string };
  };
  onRemove: () => void;
}

function DecorRow({ control, index, currencyLabel, errorText, errors, onRemove }: DecorRowProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const name = useWatch({ control, name: `decor.${index}.name` });
  const label = name || `${index + 1}`;

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.grow}>
          <Controller
            control={control}
            name={`decor.${index}.name`}
            render={({ field }) => (
              <TextField
                label={`${t('orders.decorName')} ${index + 1}`}
                hideLabel
                placeholder={t('orders.decorName')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors?.name?.message)}
                autoCapitalize="sentences"
              />
            )}
          />
        </View>
        <IconButton icon="✕" label={t('orders.remove', { name: label })} onPress={onRemove} />
      </View>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.decorQty}>
          <Controller
            control={control}
            name={`decor.${index}.qty`}
            render={({ field }) => (
              <TextField
                label={`${t('orders.decorQty')}: ${label}`}
                hideLabel
                unit="×"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors?.qty?.message)}
                keyboardType="decimal-pad"
              />
            )}
          />
        </View>
        <View style={styles.grow}>
          <Controller
            control={control}
            name={`decor.${index}.unitCost`}
            render={({ field }) => (
              <TextField
                label={`${t('orders.decorCost')}: ${label}`}
                hideLabel
                unit={currencyLabel}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors?.unitCost?.message)}
                keyboardType="decimal-pad"
              />
            )}
          />
        </View>
      </View>
    </View>
  );
}

interface BoxRowProps {
  control: Control<OrderFormValues>;
  index: number;
  currencyLabel: string;
  errorText: ErrorText;
  errors?: { qty?: { message?: string }; unitCost?: { message?: string } };
  onRemove: () => void;
}

/** A box from the packaging list: its name is fixed, quantity and the price of one can be changed. */
function BoxRow({ control, index, currencyLabel, errorText, errors, onRemove }: BoxRowProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const name = useWatch({ control, name: `packaging.${index}.name` });

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <AppText variant="bodyStrong" style={styles.grow}>
          {name}
        </AppText>
        <IconButton icon="✕" label={t('orders.remove', { name })} onPress={onRemove} />
      </View>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.decorQty}>
          <Controller
            control={control}
            name={`packaging.${index}.qty`}
            render={({ field }) => (
              <TextField
                label={`${t('orders.boxQty')}: ${name}`}
                hideLabel
                unit="×"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors?.qty?.message)}
                keyboardType="number-pad"
              />
            )}
          />
        </View>
        <View style={styles.grow}>
          <Controller
            control={control}
            name={`packaging.${index}.unitCost`}
            render={({ field }) => (
              <TextField
                label={`${t('orders.boxCost')}: ${name}`}
                hideLabel
                unit={currencyLabel}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors?.unitCost?.message)}
                keyboardType="decimal-pad"
              />
            )}
          />
        </View>
      </View>
    </View>
  );
}

/** Follows the sum of items, decor and packaging until typed by hand. */
function PriceField({
  control,
  setValue,
  currencyLabel,
  error,
}: {
  control: Control<OrderFormValues>;
  setValue: UseFormSetValue<OrderFormValues>;
  currencyLabel: string;
  error?: string;
}) {
  const { t } = useTranslation();
  const { language } = useSettings();
  const format = useFormat();
  const values = useWatch({ control }) as OrderFormValues;
  const sum = suggestedPrice(values);

  return (
    <>
      <Controller
        control={control}
        name="price"
        render={({ field }) => (
          <TextField
            label={t('orders.price')}
            unit={currencyLabel}
            value={values.priceAuto ? formatMoneyInput(sum, language) : field.value}
            onChangeText={(text) => {
              setValue('priceAuto', false);
              field.onChange(text);
            }}
            onBlur={field.onBlur}
            error={error}
            help={values.priceAuto ? t('orders.priceAutoNote') : undefined}
            keyboardType="decimal-pad"
          />
        )}
      />
      {!values.priceAuto && (
        <Button
          label={t('orders.priceUseSum', { sum: format.money(sum) })}
          variant="text"
          onPress={() => setValue('priceAuto', true)}
        />
      )}
    </>
  );
}

interface SummaryProps {
  control: Control<OrderFormValues>;
  data: OrderData;
  overheadShare: number | null;
}

function useEstimate({ control, data, overheadShare }: SummaryProps) {
  const values = useWatch({ control }) as OrderFormValues;
  return estimateOrder(values, data.prices, overheadShare ?? 0);
}

/** Direct cost, overhead, cost, profit and margin (design: .summary). */
function SummaryCard(props: SummaryProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const estimate = useEstimate(props);

  return (
    <Card style={{ gap: spacing.sm }}>
      <SummaryLine label={t('orders.direct')} value={format.money(estimate.direct)} />
      <SummaryLine
        label={t('orders.overhead')}
        value={props.overheadShare === null ? t('orders.overheadLater') : format.money(estimate.overhead)}
      />
      <SummaryLine label={t('orders.cost')} value={format.money(estimate.cost)} strong />
      <View style={styles.summaryLine}>
        <AppText variant="bodyStrong" color={estimate.profit < 0 ? 'danger' : 'success'}>
          {t('orders.profit')}
          {estimate.marginPercent !== null && (
            <AppText variant="caption" color="textMuted">
              {` · ${t('orders.margin', { percent: format.percent(estimate.marginPercent) })}`}
            </AppText>
          )}
        </AppText>
        <AppText variant="money" color={estimate.profit < 0 ? 'danger' : 'success'}>
          {format.money(estimate.profit)}
        </AppText>
      </View>
    </Card>
  );
}

function SummaryLine({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.summaryLine}>
      <AppText color={strong ? 'text' : 'textMuted'} variant={strong ? 'bodyStrong' : 'body'}>
        {label}
      </AppText>
      <AppText variant={strong ? 'bodyStrong' : 'body'} style={styles.tabular}>
        {value}
      </AppText>
    </View>
  );
}

/** Pinned above Save: cost and profit at a glance (design: .foot). */
function FooterSummary(props: SummaryProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const estimate = useEstimate(props);

  return (
    <View style={styles.summaryLine}>
      <AppText variant="caption" color="textMuted" style={styles.tabular}>
        {`${t('orders.cost')} ${format.money(estimate.cost)}`}
      </AppText>
      <AppText variant="bodyStrong" color={estimate.profit < 0 ? 'danger' : 'success'} style={styles.tabular}>
        {`${t('orders.profit')} ${format.money(estimate.profit)}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  section: {
    justifyContent: 'space-between',
    marginHorizontal: 4,
    marginBottom: -8,
    minHeight: 32,
  },
  sectionTitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  time: {
    width: 104,
  },
  linePrice: {
    width: 148,
  },
  qty: {
    width: 120,
  },
  decorQty: {
    width: 96,
  },
  summaryLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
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
