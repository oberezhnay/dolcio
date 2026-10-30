import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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

/** PLAN.md §5, Ingredient. Price is per package, see src/domain/cost.ts. */
export const ingredients = sqliteTable('ingredients', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  unit: text('unit', { enum: ['g', 'ml', 'pcs'] }).notNull(),
  /** package size in base units (g, ml, pcs) */
  packageSize: real('package_size').notNull(),
  /** package price in minor units */
  packagePrice: integer('package_price').notNull(),
  priceUpdatedAt: integer('price_updated_at', { mode: 'timestamp_ms' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  /** set instead of deleting, so recipes and orders keep their references */
  archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
});
