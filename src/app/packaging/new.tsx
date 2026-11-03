import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { toPackagingFormValues } from '@/features/packaging/form-values';
import { PackagingForm } from '@/features/packaging/packaging-form';
import { useSettings } from '@/providers/settings-context';
import { createPackagingItem } from '@/services/packaging-service';

export default function NewPackagingScreen() {
  const { t } = useTranslation();
  const { settings, language } = useSettings();

  return (
    <>
      <Stack.Screen options={{ title: t('packaging.new') }} />
      <PackagingForm
        initialValues={toPackagingFormValues(undefined, language)}
        currency={settings.currency}
        onSubmit={async (input) => {
          await createPackagingItem(input);
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </>
  );
}
