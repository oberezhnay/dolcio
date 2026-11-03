import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { Button, Card, EmptyState, ListItem, Screen, SegmentedControl } from '@/components/ui';
import { toDisplayQuantity } from '@/domain/units';
import { useIngredients } from '@/features/ingredients/use-ingredients';
import { useFormat } from '@/i18n/use-format';
import { formatDecimalInput } from '@/i18n/number-input';
import { useSettings } from '@/providers/settings-context';

export default function IngredientsScreen() {
  const { t } = useTranslation();
  const { language } = useSettings();
  const format = useFormat();
  const [archived, setArchived] = useState(false);
  const items = useIngredients(archived);

  const stockText = (unit: Parameters<typeof toDisplayQuantity>[0], qty: number) => {
    const shown = toDisplayQuantity(unit, qty);
    return `${formatDecimalInput(shown.amount, language)} ${t(`units.${shown.packUnit}`)}`;
  };

  const add = () => router.push('/ingredients/new');

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: t('ingredients.title'),
          headerRight: () => <Button label={`+ ${t('common.add')}`} variant="text" onPress={add} />,
        }}
      />

      <SegmentedControl
        options={[
          { value: 'active', label: t('ingredients.active') },
          { value: 'archived', label: t('ingredients.archived') },
        ]}
        value={archived ? 'archived' : 'active'}
        onChange={(value) => setArchived(value === 'archived')}
      />

      {items.length === 0 ? (
        archived ? (
          <EmptyState title={t('ingredients.emptyArchived')} />
        ) : (
          <EmptyState title={t('ingredients.empty')} actionLabel={t('common.add')} onAction={add} />
        )
      ) : (
        <Card flush style={styles.list}>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => {
              const { amount, packUnit } = toDisplayQuantity(item.unit, item.packageSize);
              const size = `${formatDecimalInput(amount, language)} ${t(`units.${packUnit}`)}`;
              const updated = t('ingredients.updated', { date: format.date(item.priceUpdatedAt) });
              const stock =
                item.stockQty === null
                  ? ''
                  : ` · ${t('ingredients.inStock', { amount: stockText(item.unit, item.stockQty) })}`;
              return (
                <ListItem
                  title={item.name}
                  subtitle={`${size} · ${updated}${stock}`}
                  value={format.money(item.packagePrice)}
                  onPress={() => router.push({ pathname: '/ingredients/[id]', params: { id: item.id } })}
                  last={index === items.length - 1}
                />
              );
            }}
          />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    flexShrink: 1,
  },
});
