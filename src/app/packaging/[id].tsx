import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmSheet } from '@/components/ui';
import { toPackagingFormValues } from '@/features/packaging/form-values';
import { PackagingForm } from '@/features/packaging/packaging-form';
import { useSettings } from '@/providers/settings-context';
import {
  archivePackagingItem,
  packagingItemByIdQuery,
  restorePackagingItem,
  updatePackagingItem,
} from '@/services/packaging-service';

export default function EditPackagingScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { settings, language } = useSettings();
  const { data: rows } = useLiveQuery(packagingItemByIdQuery(id), [id]);
  const item = rows[0];
  const [confirmArchive, setConfirmArchive] = useState(false);

  if (!item) {
    // live query is still loading
    return <Stack.Screen options={{ title: t('packaging.edit') }} />;
  }

  const archive = async () => {
    setConfirmArchive(false);
    await archivePackagingItem(item.id);
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: t('packaging.edit') }} />
      <PackagingForm
        key={item.id}
        initialValues={toPackagingFormValues(item, language)}
        currency={settings.currency}
        onSubmit={async (input) => {
          await updatePackagingItem(item.id, input);
          router.back();
        }}
        onCancel={() => router.back()}>
        {item.archivedAt ? (
          <Button
            label={t('common.restore')}
            variant="secondary"
            onPress={() => restorePackagingItem(item.id)}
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
      </PackagingForm>
      <ConfirmSheet
        visible={confirmArchive}
        title={t('packaging.archiveTitle')}
        message={t('packaging.archiveMessage')}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        onConfirm={archive}
        onCancel={() => setConfirmArchive(false)}
      />
    </>
  );
}
