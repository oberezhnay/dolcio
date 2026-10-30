import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmSheet } from '@/components/ui';
import { AssortmentForm } from '@/features/assortment/assortment-form';
import { toAssortmentFormValues } from '@/features/assortment/form-values';
import { useRecipeData } from '@/features/recipes/use-recipe-data';
import { useSettings } from '@/providers/settings-context';
import {
  archiveAssortmentItem,
  assortmentItemByIdQuery,
  restoreAssortmentItem,
  updateAssortmentItem,
} from '@/services/assortment-service';

export default function EditAssortmentItemScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { settings, language } = useSettings();
  const data = useRecipeData();
  const { data: rows } = useLiveQuery(assortmentItemByIdQuery(id), [id]);
  const item = rows[0];
  const [confirmArchive, setConfirmArchive] = useState(false);

  if (!item || !data.loaded) {
    // live queries are still loading
    return <Stack.Screen options={{ title: t('assortment.edit') }} />;
  }

  const archive = async () => {
    setConfirmArchive(false);
    await archiveAssortmentItem(item.id);
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: t('assortment.edit') }} />
      <AssortmentForm
        key={item.id}
        initialValues={toAssortmentFormValues(item, language)}
        data={data}
        currency={settings.currency}
        onSubmit={async (input) => {
          await updateAssortmentItem(item.id, input);
          router.back();
        }}
        onCancel={() => router.back()}>
        {item.archivedAt ? (
          <Button
            label={t('common.restore')}
            variant="secondary"
            onPress={() => restoreAssortmentItem(item.id)}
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
      </AssortmentForm>
      <ConfirmSheet
        visible={confirmArchive}
        title={t('assortment.archiveTitle')}
        message={t('assortment.archiveMessage')}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        onConfirm={archive}
        onCancel={() => setConfirmArchive(false)}
      />
    </>
  );
}
