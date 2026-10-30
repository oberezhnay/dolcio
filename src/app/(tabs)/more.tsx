import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Card, ListItem, Screen } from '@/components/ui';

export default function MoreTab() {
  const { t } = useTranslation();

  return (
    <Screen scroll>
      <Card flush>
        <ListItem title={t('more.ingredients')} onPress={() => router.push('/ingredients')} />
        {/* TODO: temporary, remove with the preview screen */}
        <ListItem title="Preview" onPress={() => router.push('/preview')} last />
      </Card>
    </Screen>
  );
}
