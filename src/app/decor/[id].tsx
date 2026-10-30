import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmSheet } from '@/components/ui';
import { DecorForm } from '@/features/decor/decor-form';
import { toDecorFormValues } from '@/features/decor/form-values';
import { useRecipeData } from '@/features/recipes/use-recipe-data';
import { useSettings } from '@/providers/settings-context';
import {
  archiveDecorItem,
  decorItemByIdQuery,
  restoreDecorItem,
  updateDecorItem,
} from '@/services/decor-service';

export default function EditDecorScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { settings, language } = useSettings();
  const data = useRecipeData();
  const { data: rows } = useLiveQuery(decorItemByIdQuery(id), [id]);
  const item = rows[0];
  const [confirmArchive, setConfirmArchive] = useState(false);

  if (!item || !data.loaded) {
    // live queries are still loading
    return <Stack.Screen options={{ title: t('decor.edit') }} />;
  }

  const archive = async () => {
    setConfirmArchive(false);
    await archiveDecorItem(item.id);
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: t('decor.edit') }} />
      <DecorForm
        key={item.id}
        initialValues={toDecorFormValues(item, language)}
        data={data}
        currency={settings.currency}
        onSubmit={async (input) => {
          await updateDecorItem(item.id, input);
          router.back();
        }}
        onCancel={() => router.back()}>
        {item.archivedAt ? (
          <Button
            label={t('common.restore')}
            variant="secondary"
            onPress={() => restoreDecorItem(item.id)}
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
      </DecorForm>
      <ConfirmSheet
        visible={confirmArchive}
        title={t('decor.archiveTitle')}
        message={t('decor.archiveMessage')}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        onConfirm={archive}
        onCancel={() => setConfirmArchive(false)}
      />
    </>
  );
}
