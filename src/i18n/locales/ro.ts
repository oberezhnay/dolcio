import type { Translation } from './en';

export const ro: Translation = {
  common: {
    add: 'Adaugă',
    save: 'Salvează',
    cancel: 'Anulează',
    edit: 'Editează',
    delete: 'Șterge',
    archive: 'Arhivează',
    done: 'Gata',
  },
  tabs: {
    calendar: 'Calendar',
    orders: 'Comenzi',
    assortment: 'Sortiment',
    shopping: 'Cumpărături',
    more: 'Mai mult',
  },
  orders: {
    status: {
      pending: 'În așteptare',
      confirmed: 'Confirmată',
      in_progress: 'În lucru',
      done: 'Gata',
      cancelled: 'Anulată',
    },
  },
  settings: {
    title: 'Setări',
    language: 'Limba',
    languageSystem: 'Limba dispozitivului',
    currency: 'Moneda',
    currencyWarning: 'Sumele nu sunt convertite. Se schimbă doar simbolul monedei.',
    theme: 'Temă',
    themeSystem: 'Ca pe dispozitiv',
    themeLight: 'Luminoasă',
    themeDark: 'Întunecată',
  },
  languages: {
    uk: 'Українська',
    en: 'English',
    ro: 'Română',
  },
  errors: {
    databaseFailed: 'Baza de date nu a putut fi deschisă: {{message}}',
  },
};
