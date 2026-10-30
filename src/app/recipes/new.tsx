import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { toRecipeFormValues } from '@/features/recipes/form-values';
import { RecipeForm } from '@/features/recipes/recipe-form';
import { useRecipeData } from '@/features/recipes/use-recipe-data';
import { useSettings } from '@/providers/settings-context';
import { createRecipe } from '@/services/recipe-service';

export default function NewRecipeScreen() {
  const { t } = useTranslation();
  const { language } = useSettings();
  const data = useRecipeData();

  return (
    <>
      <Stack.Screen options={{ title: t('recipes.new') }} />
      {data.loaded && (
        <RecipeForm
          editedId={null}
          initialValues={toRecipeFormValues(undefined, language)}
          data={data}
          onSubmit={async (input) => {
            await createRecipe(input);
            router.back();
          }}
        />
      )}
    </>
  );
}
