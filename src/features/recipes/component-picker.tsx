import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PickerModal, SegmentedControl } from '@/components/ui';
import { canUseAsSubRecipe } from '@/domain/recipe-graph';
import type { Id } from '@/domain/types';
import { useFormat } from '@/i18n/use-format';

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

/** Chooser for a recipe line: an active ingredient or a semi-finished recipe that adds no cycle. */
export function ComponentPicker({ visible, editedId, data, onPick, onClose }: ComponentPickerProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const sortByName = useNameSorter();
  const [kind, setKind] = useState<Kind>('ingredient');

  const items = useMemo(() => {
    if (kind === 'ingredient') {
      const active = [...data.ingredientsById.values()].filter((i) => !i.archivedAt);
      return sortByName(active).map((i) => ({ id: i.id, name: i.name, subtitle: t(`units.${i.unit}`) }));
    }
    const allowed = data.recipes.filter(
      (r) => !r.archivedAt && canUseAsSubRecipe(editedId, r.id, data.graph),
    );
    return sortByName(allowed).map((r) => ({
      id: r.id,
      name: r.name,
      subtitle: format.quantity(r.yieldUnit, r.yieldQty),
    }));
  }, [kind, data, editedId, sortByName, t, format]);

  return (
    <PickerModal
      visible={visible}
      title={t('recipes.pickTitle')}
      items={items}
      onPick={(id) => onPick(kind, id)}
      onClose={onClose}
      closeLabel={t('common.cancel')}
      searchLabel={t('recipes.search')}
      emptyText={t('recipes.nothingFound')}
      header={
        <SegmentedControl
          options={[
            { value: 'ingredient', label: t('recipes.pickIngredients') },
            { value: 'recipe', label: t('recipes.pickRecipes') },
          ]}
          value={kind}
          onChange={setKind}
        />
      }
    />
  );
}
