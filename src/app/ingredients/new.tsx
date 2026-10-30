import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { toFormValues } from '@/features/ingredients/form-values';
import { IngredientForm } from '@/features/ingredients/ingredient-form';
import { useSettings } from '@/providers/settings-context';
import { createIngredient } from '@/services/ingredient-service';

export default function NewIngredientScreen() {
  const { t } = useTranslation();
  const { settings, language } = useSettings();

  return (
    <>
      <Stack.Screen options={{ title: t('ingredients.new') }} />
      <IngredientForm
        initialValues={toFormValues(undefined, language)}
        currency={settings.currency}
        onSubmit={async (input) => {
          await createIngredient(input);
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </>
  );
}
