import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Card, ListItem, Screen } from '@/components/ui';

export default function MoreTab() {
  const { t } = useTranslation();

  return (
    <Screen scroll>
      <Card flush>
        <ListItem title={t('more.ingredients')} onPress={() => router.push('/ingredients')} />
        <ListItem title={t('more.recipes')} onPress={() => router.push('/recipes')} />
        <ListItem title={t('more.decor')} onPress={() => router.push('/decor')} />
        <ListItem title={t('more.packaging')} onPress={() => router.push('/packaging')} last />
      </Card>
      <Card flush>
        <ListItem title={t('more.profit')} onPress={() => router.push('/profit')} />
        <ListItem title={t('more.overhead')} onPress={() => router.push('/overhead')} />
        <ListItem title={t('more.settings')} onPress={() => router.push('/settings')} />
        <ListItem title={t('more.backup')} onPress={() => router.push('/backup')} last />
      </Card>
    </Screen>
  );
}
