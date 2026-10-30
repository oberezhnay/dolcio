import { sql } from 'drizzle-orm';
import { check, index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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

/** PLAN.md §5, Recipe. Yield is in grams or pieces; sub-recipe lines use the same unit. */
export const recipes = sqliteTable('recipes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** yield in base units: grams or pieces */
  yieldQty: real('yield_qty').notNull(),
  yieldUnit: text('yield_unit', { enum: ['g', 'pcs'] }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
});

/** PLAN.md §5, RecipeLine: exactly one of ingredient_id / sub_recipe_id. */
export const recipeLines = sqliteTable(
  'recipe_lines',
  {
    id: text('id').primaryKey(),
    recipeId: text('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    /** order in the recipe form */
    position: integer('position').notNull(),
    ingredientId: text('ingredient_id').references(() => ingredients.id),
    subRecipeId: text('sub_recipe_id').references(() => recipes.id),
    /** ingredient base units, or the sub-recipe's yield unit */
    qty: real('qty').notNull(),
  },
  (table) => [
    index('recipe_lines_recipe_idx').on(table.recipeId),
    index('recipe_lines_ingredient_idx').on(table.ingredientId),
    index('recipe_lines_sub_recipe_idx').on(table.subRecipeId),
    check(
      'recipe_lines_one_ref',
      sql`(${table.ingredientId} IS NULL) <> (${table.subRecipeId} IS NULL)`,
    ),
  ],
);

/** PLAN.md §5, AssortmentItem. Price is per kg or per piece, depending on sale_unit. */
export const assortmentItems = sqliteTable(
  'assortment_items',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    recipeId: text('recipe_id')
      .notNull()
      .references(() => recipes.id),
    saleUnit: text('sale_unit', { enum: ['kg', 'pcs'] }).notNull(),
    /** grams per piece; required when sold by pieces (scaling and by_weight overhead) */
    unitWeight: real('unit_weight'),
    /** minor units per kg or per piece */
    defaultPrice: integer('default_price').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    index('assortment_items_recipe_idx').on(table.recipeId),
    check(
      'assortment_items_piece_weight',
      sql`${table.saleUnit} <> 'pcs' OR ${table.unitWeight} > 0`,
    ),
  ],
);

/** PLAN.md §5, DecorItem: made from a recipe, or bought at a cost entered by hand. */
export const decorItems = sqliteTable(
  'decor_items',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    kind: text('kind', { enum: ['recipe', 'manual'] }).notNull(),
    recipeId: text('recipe_id').references(() => recipes.id),
    /** how much of the recipe (in its yield unit) makes one decor unit */
    recipeQty: real('recipe_qty'),
    /** minor units per decor unit */
    manualCost: integer('manual_cost'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    index('decor_items_recipe_idx').on(table.recipeId),
    check(
      'decor_items_kind_fields',
      sql`(${table.kind} = 'recipe' AND ${table.recipeId} IS NOT NULL AND ${table.recipeQty} > 0 AND ${table.manualCost} IS NULL)
        OR (${table.kind} = 'manual' AND ${table.manualCost} >= 0 AND ${table.recipeId} IS NULL AND ${table.recipeQty} IS NULL)`,
    ),
  ],
);

/** PLAN.md §5, OverheadMonth. Total = sum of its lines (used by by_weight / by_price). */
export const overheadMonths = sqliteTable(
  'overhead_months',
  {
    /** "YYYY-MM" */
    month: text('month').primaryKey(),
    distribution: text('distribution', {
      enum: ['by_weight', 'by_price', 'percent', 'fixed_per_order'],
    }).notNull(),
    /** percent of direct cost in basis points (12.5 % = 1250), for `percent` */
    percentBp: integer('percent_bp'),
    /** minor units per order, for `fixed_per_order` */
    fixedAmount: integer('fixed_amount'),
    /** once set, overhead shares of the month's orders are frozen */
    closedAt: integer('closed_at', { mode: 'timestamp_ms' }),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    check(
      'overhead_months_mode_fields',
      sql`(${table.distribution} <> 'percent' OR ${table.percentBp} >= 0)
        AND (${table.distribution} <> 'fixed_per_order' OR ${table.fixedAmount} >= 0)`,
    ),
  ],
);

/** One overhead cost of a month: electricity, gas, fuel, internet, ... */
export const overheadLines = sqliteTable(
  'overhead_lines',
  {
    id: text('id').primaryKey(),
    month: text('month')
      .notNull()
      .references(() => overheadMonths.month, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    /** minor units */
    amount: integer('amount').notNull(),
  },
  (table) => [
    index('overhead_lines_month_idx').on(table.month),
    check('overhead_lines_amount', sql`${table.amount} >= 0`),
  ],
);
