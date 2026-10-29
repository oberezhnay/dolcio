import type { Translation } from './en';

export const uk: Translation = {
  common: {
    add: 'Додати',
    save: 'Зберегти',
    cancel: 'Скасувати',
    edit: 'Редагувати',
    delete: 'Видалити',
    archive: 'Архівувати',
    done: 'Готово',
  },
  tabs: {
    calendar: 'Календар',
    orders: 'Замовлення',
    assortment: 'Асортимент',
    shopping: 'Закупівлі',
    more: 'Більше',
  },
  orders: {
    status: {
      pending: 'Очікує',
      confirmed: 'Підтверджено',
      in_progress: 'В роботі',
      done: 'Готово',
      cancelled: 'Скасовано',
    },
  },
  settings: {
    title: 'Налаштування',
    language: 'Мова',
    languageSystem: 'Мова пристрою',
    currency: 'Валюта',
    currencyWarning: 'Суми не перераховуються. Змінюється лише позначка валюти.',
    theme: 'Тема',
    themeSystem: 'Як на пристрої',
    themeLight: 'Світла',
    themeDark: 'Темна',
  },
  languages: {
    uk: 'Українська',
    en: 'English',
    ro: 'Română',
  },
  errors: {
    databaseFailed: 'Не вдалося відкрити базу даних: {{message}}',
  },
};
