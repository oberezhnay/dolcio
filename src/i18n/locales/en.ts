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
    comingSoon: 'Coming soon',
    restore: 'Restore',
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
  units: {
    g: 'g',
    kg: 'kg',
    ml: 'ml',
    l: 'l',
    pcs: 'pcs',
  },
  more: {
    title: 'More',
    ingredients: 'Ingredients',
  },
  ingredients: {
    title: 'Ingredients',
    new: 'New ingredient',
    edit: 'Ingredient',
    name: 'Name',
    namePlaceholder: 'e.g. Butter 82%',
    package: 'Package size',
    price: 'Package price',
    updated: 'updated {{date}}',
    active: 'In use',
    archived: 'Archive',
    empty: 'No ingredients yet',
    emptyArchived: 'The archive is empty',
    archiveTitle: 'Archive the ingredient?',
    archiveMessage: 'It will disappear from the list for new recipes. Order history is kept.',
    errors: {
      name: 'Enter a name',
      amount: 'Enter an amount greater than 0',
      price: 'Enter a price of 0 or more',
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
