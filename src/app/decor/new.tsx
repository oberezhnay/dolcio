import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { DecorForm } from '@/features/decor/decor-form';
import { toDecorFormValues } from '@/features/decor/form-values';
import { useRecipeData } from '@/features/recipes/use-recipe-data';
import { useSettings } from '@/providers/settings-context';
import { createDecorItem } from '@/services/decor-service';

export default function NewDecorScreen() {
  const { t } = useTranslation();
  const { settings, language } = useSettings();
  const data = useRecipeData();

  return (
    <>
      <Stack.Screen options={{ title: t('decor.new') }} />
      {data.loaded && (
        <DecorForm
          initialValues={toDecorFormValues(undefined, language)}
          data={data}
          currency={settings.currency}
          onSubmit={async (input) => {
            await createDecorItem(input);
            router.back();
          }}
          onCancel={() => router.back()}
        />
      )}
    </>
  );
}
