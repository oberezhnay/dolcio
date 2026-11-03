import { useTranslation } from 'react-i18next';

import { roundMinor } from '@/domain/money';
import { toDisplayQuantity, type BaseUnit } from '@/domain/units';
import { useSettings } from '@/providers/settings-context';

import {
  currencySymbol,
  formatDate,
  formatDayMonth,
  formatDayTime,
  formatMoney,
  formatMonth,
  formatPercent,
  withMinus,
  formatWeekdayShort,
  type Currency,
} from './format';
import { formatDecimalInput } from './number-input';

/** Formatters bound to the current language and currency. */
export function useFormat() {
  const { t } = useTranslation();
  const { settings, language } = useSettings();

  return {
    /** minor units, rounded to a whole minor unit first; a loss has a real minus sign */
    money: (minor: number) => withMinus(formatMoney(roundMinor(minor), settings.currency, language)),
    /** a whole percent, a negative one with a real minus sign */
    percent: (value: number) => formatPercent(value),
    date: (date: Date) => formatDate(date, language),
    month: (date: Date) => formatMonth(date, language),
    weekdayShort: (date: Date) => formatWeekdayShort(date, language),
    /** "8 листопада" */
    dayMonth: (date: Date) => formatDayMonth(date, language),
    /** "8 листопада, 14:00" */
    dayTime: (date: Date) => formatDayTime(date, language),
    /** the label next to a money field, matching how amounts are written */
    currencySymbol: (currency: Currency = settings.currency) => currencySymbol(currency, language),
    /** 1500 g → "1,5 кг", 750 g → "750 г" */
    quantity: (unit: BaseUnit, qty: number) => {
      const { amount, packUnit } = toDisplayQuantity(unit, qty);
      return `${formatDecimalInput(amount, language)} ${t(`units.${packUnit}`)}`;
    },
  };
}
