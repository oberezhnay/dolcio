import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AssortmentForm } from '@/features/assortment/assortment-form';
import { toAssortmentFormValues } from '@/features/assortment/form-values';
import { useRecipeData } from '@/features/recipes/use-recipe-data';
import { useSettings } from '@/providers/settings-context';
import { createAssortmentItem } from '@/services/assortment-service';

export default function NewAssortmentItemScreen() {
  const { t } = useTranslation();
  const { settings, language } = useSettings();
  const data = useRecipeData();

  return (
    <>
      <Stack.Screen options={{ title: t('assortment.new') }} />
      {data.loaded && (
        <AssortmentForm
          initialValues={toAssortmentFormValues(undefined, language)}
          data={data}
          currency={settings.currency}
          onSubmit={async (input) => {
            await createAssortmentItem(input);
            router.back();
          }}
          onCancel={() => router.back()}
        />
      )}
    </>
  );
}
