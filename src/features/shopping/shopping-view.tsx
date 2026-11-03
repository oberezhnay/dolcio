import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, DateField, EmptyState, ListItem, Screen, SegmentedControl } from '@/components/ui';
import {
  isValidPeriod,
  needRow,
  nextWeek,
  shoppingTotals,
  thisWeek,
  type Period,
  type ShoppingTotals,
} from '@/domain/shopping';
import type { Id } from '@/domain/types';
import { toDisplayQuantity } from '@/domain/units';
import { useNameSorter } from '@/features/recipes/use-recipe-data';
import { formatDecimalInput } from '@/i18n/number-input';
import { useSettings } from '@/providers/settings-context';
import { useTheme } from '@/theme';

import { useShoppingData } from './use-shopping-data';

type Mode = 'week' | 'next' | 'custom';
type Unit = 'g' | 'ml' | 'pcs';

interface Line {
  id: Id;
  name: string;
  unit: Unit;
  need: number;
  stock: number | null;
}

const EMPTY_TOTALS: ShoppingTotals = { orderCount: 0, ingredients: new Map(), packaging: new Map() };

/** Shopping tab: what the orders of a period need, against what is at home. */
export function ShoppingView() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { language } = useSettings();
  const sortByName = useNameSorter();
  const data = useShoppingData();

  const [mode, setMode] = useState<Mode>('week');
  // the week follows the clock: re-read on every render and whenever the tab gets focus
  const [, setFocusCount] = useState(0);
  useFocusEffect(useCallback(() => setFocusCount((count) => count + 1), []));
  const now = new Date();
  // custom dates stay on the current week until the user picks their own
  const [editedFrom, setFrom] = useState<Date | null>(null);
  const [editedTo, setTo] = useState<Date | null>(null);
  const from = editedFrom ?? thisWeek(now).from;
  const to = editedTo ?? thisWeek(now).to;

  const period: Period =
    mode === 'week' ? thisWeek(now) : mode === 'next' ? nextWeek(now) : { from, to };
  const valid = isValidPeriod(period);

  const { orders, decorSpecs, recipeData, packagingById } = data;
  const totals = valid ? shoppingTotals(orders, period, decorSpecs, recipeData.graph) : EMPTY_TOTALS;

  const ingredientLines: Line[] = sortByName(
    [...totals.ingredients].flatMap(([id, need]) => {
      const row = recipeData.ingredientsById.get(id);
      return row ? [{ id, name: row.name, unit: row.unit, need, stock: row.stockQty }] : [];
    }),
  );
  const packagingLines: Line[] = sortByName(
    [...totals.packaging].flatMap(([id, need]) => {
      const row = packagingById.get(id);
      return row ? [{ id, name: row.name, unit: 'pcs' as const, need, stock: row.stockQty }] : [];
    }),
  );

  if (!data.loaded) return <Screen scroll>{null}</Screen>;

  const amount = (unit: Unit, qty: number) => {
    const shown = toDisplayQuantity(unit, qty);
    return `${formatDecimalInput(shown.amount, language)} ${t(`units.${shown.packUnit}`)}`;
  };

  const renderLines = (lines: Line[]) =>
    lines.map((line, index) => {
      const last = index === lines.length - 1;
      if (line.stock === null) {
        return (
          <ListItem key={line.id} title={line.name} value={amount(line.unit, line.need)} last={last} />
        );
      }
      const row = needRow(line.id, line.need, line.stock);
      return (
        <ListItem
          key={line.id}
          title={line.name}
          subtitle={`${t('shopping.need', { amount: amount(line.unit, row.need) })} · ${t('shopping.have', { amount: amount(line.unit, line.stock) })}`}
          value={row.enough ? t('shopping.enough') : t('shopping.buy', { amount: amount(line.unit, row.toBuy ?? 0) })}
          last={last}
        />
      );
    });

  return (
    <Screen scroll>
      <SegmentedControl
        options={[
          { value: 'week', label: t('shopping.week') },
          { value: 'next', label: t('shopping.nextWeek') },
          { value: 'custom', label: t('shopping.custom') },
        ]}
        value={mode}
        onChange={setMode}
      />

      {mode === 'custom' && (
        <View style={{ gap: spacing.md }}>
          <DateField label={t('shopping.from')} value={from} onChange={setFrom} />
          <DateField label={t('shopping.to')} value={to} onChange={setTo} />
        </View>
      )}

      {!valid ? (
        <AppText color="danger">{t('shopping.invalidPeriod')}</AppText>
      ) : totals.orderCount === 0 ? (
        <EmptyState title={t('shopping.empty')} />
      ) : (
        <>
          <AppText variant="bodyStrong" color="textMuted">
            {t('shopping.orders', { n: totals.orderCount })}
          </AppText>
          {ingredientLines.length > 0 && (
            <Section title={t('shopping.ingredients')}>{renderLines(ingredientLines)}</Section>
          )}
          {packagingLines.length > 0 && (
            <Section title={t('shopping.packaging')}>{renderLines(packagingLines)}</Section>
          )}
        </>
      )}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { spacing } = useTheme();

  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="bodyStrong" color="textMuted">
        {title}
      </AppText>
      <Card flush>{children}</Card>
    </View>
  );
}
