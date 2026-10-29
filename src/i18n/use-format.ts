import { useSettings } from '@/providers/settings-provider';

import { formatDate, formatMoney, formatMonth } from './format';

/** Formatters bound to the current language and currency. */
export function useFormat() {
  const { settings, language } = useSettings();

  return {
    money: (minor: number) => formatMoney(minor, settings.currency, language),
    date: (date: Date) => formatDate(date, language),
    month: (date: Date) => formatMonth(date, language),
  };
}
