import { useTranslation } from 'react-i18next';

import { EmptyState, Screen } from '@/components/ui';

/** Placeholder for tabs that are built in later steps. */
export function ComingSoon() {
  const { t } = useTranslation();

  return (
    <Screen>
      <EmptyState title={t('common.comingSoon')} />
    </Screen>
  );
}
