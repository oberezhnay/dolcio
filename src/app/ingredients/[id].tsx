import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmSheet } from '@/components/ui';
import { toFormValues } from '@/features/ingredients/form-values';
import { IngredientForm } from '@/features/ingredients/ingredient-form';
import { useIngredient } from '@/features/ingredients/use-ingredients';
import { useSettings } from '@/providers/settings-context';
import {
  archiveIngredient,
  restoreIngredient,
  updateIngredient,
} from '@/services/ingredient-service';

export default function EditIngredientScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { settings, language } = useSettings();
  const ingredient = useIngredient(id);
  const [confirmArchive, setConfirmArchive] = useState(false);

  if (!ingredient) {
    // live query is still loading
    return <Stack.Screen options={{ title: t('ingredients.edit') }} />;
  }

  const archive = async () => {
    setConfirmArchive(false);
    await archiveIngredient(ingredient.id);
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: t('ingredients.edit') }} />
      <IngredientForm
        key={ingredient.id}
        initialValues={toFormValues(ingredient, language)}
        currency={settings.currency}
        onSubmit={async (input) => {
          await updateIngredient(ingredient.id, input);
          router.back();
        }}
        onCancel={() => router.back()}>
        {ingredient.archivedAt ? (
          <Button
            label={t('common.restore')}
            variant="secondary"
            onPress={() => restoreIngredient(ingredient.id)}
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
      </IngredientForm>
      <ConfirmSheet
        visible={confirmArchive}
        title={t('ingredients.archiveTitle')}
        message={t('ingredients.archiveMessage')}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        onConfirm={archive}
        onCancel={() => setConfirmArchive(false)}
      />
    </>
  );
}
