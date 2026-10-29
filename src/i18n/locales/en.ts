/** Source of truth for translation keys. uk and ro must match its shape. */
export const en = {
  common: {
    add: 'Add',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    archive: 'Archive',
    done: 'Done',
  },
  tabs: {
    calendar: 'Calendar',
    orders: 'Orders',
    assortment: 'Assortment',
    shopping: 'Shopping',
    more: 'More',
  },
  orders: {
    status: {
      pending: 'Pending',
      confirmed: 'Confirmed',
      in_progress: 'In progress',
      done: 'Done',
      cancelled: 'Cancelled',
    },
  },
  settings: {
    title: 'Settings',
    language: 'Language',
    languageSystem: 'Device language',
    currency: 'Currency',
    currencyWarning: 'Amounts are not converted. Only the currency label changes.',
    theme: 'Theme',
    themeSystem: 'As on device',
    themeLight: 'Light',
    themeDark: 'Dark',
  },
  languages: {
    uk: 'Українська',
    en: 'English',
    ro: 'Română',
  },
  errors: {
    databaseFailed: 'Could not open the database: {{message}}',
  },
};

type DeepStrings<T> = { [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]> };
export type Translation = DeepStrings<typeof en>;
