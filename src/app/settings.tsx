import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText, RadioList, Screen } from '@/components/ui';
import { LANGUAGES } from '@/i18n/language';
import { CURRENCIES } from '@/i18n/format';
import { useSettings } from '@/providers/settings-context';
import { updateSettings } from '@/services/settings-service';

/** Language, currency, theme and the default overhead split. Changes apply at once. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const { settings } = useSettings();

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: t('settings.title') }} />

      <RadioList
        label={t('settings.language')}
        options={[
          { value: 'system', label: t('settings.languageSystem') },
          ...LANGUAGES.map((language) => ({ value: language, label: t(`languages.${language}`) })),
        ]}
        value={settings.language ?? 'system'}
        onChange={(value) => updateSettings({ language: value === 'system' ? null : value })}
      />

      <RadioList
        label={t('settings.currency')}
        options={CURRENCIES.map((currency) => ({ value: currency, label: currency }))}
        value={settings.currency}
        onChange={(currency) => updateSettings({ currency })}
      />
      <AppText variant="caption" color="textMuted">
        {t('settings.currencyWarning')}
      </AppText>

      <RadioList
        label={t('settings.theme')}
        options={[
          { value: 'system', label: t('settings.themeSystem') },
          { value: 'light', label: t('settings.themeLight') },
          { value: 'dark', label: t('settings.themeDark') },
        ]}
        value={settings.theme}
        onChange={(theme) => updateSettings({ theme })}
      />

      <RadioList
        label={t('settings.distribution')}
        options={[
          { value: 'by_weight', label: t('overhead.byWeight') },
          { value: 'by_price', label: t('overhead.byPrice') },
          { value: 'percent', label: t('overhead.percent') },
          { value: 'fixed_per_order', label: t('overhead.fixed') },
        ]}
        value={settings.defaultDistribution}
        onChange={(defaultDistribution) => updateSettings({ defaultDistribution })}
      />
    </Screen>
  );
}
