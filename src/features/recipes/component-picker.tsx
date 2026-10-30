import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Card,
  IconButton,
  ListItem,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { canUseAsSubRecipe } from '@/domain/recipe-graph';
import type { Id } from '@/domain/types';
import { useFormat } from '@/i18n/use-format';
import { useTheme } from '@/theme';

import type { RecipeLineFormValue } from './form-values';
import { useNameSorter, type RecipeData } from './use-recipe-data';

type Kind = RecipeLineFormValue['kind'];

export interface ComponentPickerProps {
  visible: boolean;
  /** recipe being edited, null when new; its cycles are excluded */
  editedId: Id | null;
  data: RecipeData;
  onPick: (kind: Kind, refId: Id) => void;
  onClose: () => void;
}

/** Full-screen chooser for a recipe line: an ingredient or a semi-finished recipe. */
export function ComponentPicker({ visible, editedId, data, onPick, onClose }: ComponentPickerProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const format = useFormat();
  const sortByName = useNameSorter();
  const [kind, setKind] = useState<Kind>('ingredient');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const matches = (name: string) => !needle || name.toLocaleLowerCase().includes(needle);

    if (kind === 'ingredient') {
      const active = [...data.ingredientsById.values()].filter((i) => !i.archivedAt && matches(i.name));
      return sortByName(active).map((i) => ({
        id: i.id,
        name: i.name,
        subtitle: t(`units.${i.unit}`),
      }));
    }
    const allowed = data.recipes.filter(
      (r) => !r.archivedAt && matches(r.name) && canUseAsSubRecipe(editedId, r.id, data.graph),
    );
    return sortByName(allowed).map((r) => ({
      id: r.id,
      name: r.name,
      subtitle: format.quantity(r.yieldUnit, r.yieldQty),
    }));
  }, [kind, query, data, editedId, sortByName, t, format]);

  if (!visible) {
    return null;
  }

  return (
    <Modal animationType="fade" visible onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingHorizontal: spacing.lg, gap: spacing.sm }]}>
          <AppText variant="title" style={styles.title}>
            {t('recipes.pickTitle')}
          </AppText>
          <IconButton icon="✕" label={t('common.cancel')} onPress={onClose} />
        </View>
        <View style={{ padding: spacing.lg, paddingTop: 0, gap: spacing.md, flex: 1 }}>
          <SegmentedControl
            options={[
              { value: 'ingredient', label: t('recipes.pickIngredients') },
              { value: 'recipe', label: t('recipes.pickRecipes') },
            ]}
            value={kind}
            onChange={setKind}
          />
          <TextField
            label={t('recipes.search')}
            hideLabel
            placeholder={t('recipes.search')}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
          {items.length === 0 ? (
            <AppText color="textMuted" style={styles.empty}>
              {t('recipes.nothingFound')}
            </AppText>
          ) : (
            <Card flush style={styles.list}>
              <FlatList
                data={items}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item, index }) => (
                  <ListItem
                    title={item.name}
                    subtitle={item.subtitle}
                    onPress={() => onPick(kind, item.id)}
                    last={index === items.length - 1}
                  />
                )}
              />
            </Card>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flex: 1,
  },
  list: {
    flexShrink: 1,
  },
  empty: {
    textAlign: 'center',
  },
});
