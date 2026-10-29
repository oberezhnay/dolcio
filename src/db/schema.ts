import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Single-row app settings (PLAN.md §5, Settings). */
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  /** null = follow the device language */
  language: text('language', { enum: ['uk', 'en', 'ro'] }),
  currency: text('currency', { enum: ['RON', 'UAH'] }).notNull().default('RON'),
  theme: text('theme', { enum: ['system', 'light', 'dark'] }).notNull().default('system'),
  defaultDistribution: text('default_distribution', {
    enum: ['by_weight', 'by_price', 'percent', 'fixed_per_order'],
  })
    .notNull()
    .default('by_weight'),
});
