import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmSheet } from '@/components/ui';
import { toRecipeFormValues } from '@/features/recipes/form-values';
import { RecipeForm } from '@/features/recipes/recipe-form';
import { recipeWithLines, useRecipeData } from '@/features/recipes/use-recipe-data';
import { useSettings } from '@/providers/settings-context';
import { archiveRecipe, restoreRecipe, updateRecipe } from '@/services/recipe-service';

export default function EditRecipeScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { language } = useSettings();
  const data = useRecipeData();
  const [confirmArchive, setConfirmArchive] = useState(false);
  const recipe = data.loaded ? recipeWithLines(data, id) : undefined;

  if (!recipe) {
    // live queries are still loading
    return <Stack.Screen options={{ title: t('recipes.edit') }} />;
  }

  const archive = async () => {
    setConfirmArchive(false);
    await archiveRecipe(recipe.id);
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: t('recipes.edit') }} />
      <RecipeForm
        key={recipe.id}
        editedId={recipe.id}
        initialValues={toRecipeFormValues(recipe, language)}
        data={data}
        onSubmit={async (input) => {
          await updateRecipe(recipe.id, input);
          router.back();
        }}>
        {recipe.archivedAt ? (
          <Button
            label={t('common.restore')}
            variant="secondary"
            onPress={() => restoreRecipe(recipe.id)}
            block
          />
        ) : (
          <Button
            label={t('common.archive')}
            variant="danger"
            onPress={() => setConfirmArchive(true)}
            block
          />
        )}
      </RecipeForm>
      <ConfirmSheet
        visible={confirmArchive}
        title={t('recipes.archiveTitle')}
        message={t('recipes.archiveMessage')}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        onConfirm={archive}
        onCancel={() => setConfirmArchive(false)}
      />
    </>
  );
}
