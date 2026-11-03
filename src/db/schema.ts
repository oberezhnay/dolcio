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
  /** optional stock in base units; null = not tracked */
  stockQty: real('stock_qty'),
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

/** PLAN.md §5, Order. Amounts are minor units. */
export const orders = sqliteTable(
  'orders',
  {
    id: text('id').primaryKey(),
    clientName: text('client_name').notNull(),
    clientContact: text('client_contact').notNull().default(''),
    dueAt: integer('due_at', { mode: 'timestamp_ms' }).notNull(),
    status: text('status', {
      enum: ['pending', 'confirmed', 'in_progress', 'done', 'cancelled'],
    }).notNull(),
    source: text('source', { enum: ['manual', 'telegram'] }).notNull().default('manual'),
    /** what the client pays */
    price: integer('price').notNull(),
    prepayment: integer('prepayment').notNull().default(0),
    /** fully paid */
    paid: integer('paid', { mode: 'boolean' }).notNull().default(false),
    packagingCost: integer('packaging_cost').notNull().default(0),
    notes: text('notes').notNull().default(''),
    /** cost snapshot: ingredients (order's own copy) + decor + packaging */
    directCost: integer('direct_cost').notNull().default(0),
    /** set when the order is done: later price changes no longer touch it */
    directFrozen: integer('direct_frozen', { mode: 'boolean' }).notNull().default(false),
    /** recalculated for the whole month until the overhead month is closed */
    overheadShare: integer('overhead_share').notNull().default(0),
    costCalculatedAt: integer('cost_calculated_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('orders_due_idx').on(table.dueAt),
    check(
      'orders_amounts',
      sql`${table.price} >= 0 AND ${table.prepayment} >= 0 AND ${table.packagingCost} >= 0`,
    ),
  ],
);

/** One product in an order; name and sale unit are copied so history stays as sold. */
export const orderLines = sqliteTable(
  'order_lines',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    assortmentItemId: text('assortment_item_id')
      .notNull()
      .references(() => assortmentItems.id),
    name: text('name').notNull(),
    saleUnit: text('sale_unit', { enum: ['kg', 'pcs'] }).notNull(),
    /** grams per piece, for pieces */
    unitWeight: real('unit_weight'),
    /** kg or pieces */
    amount: real('amount').notNull(),
    /** line price, minor units */
    price: integer('price').notNull(),
  },
  (table) => [
    index('order_lines_order_idx').on(table.orderId),
    check('order_lines_amount', sql`${table.amount} > 0 AND ${table.price} >= 0`),
  ],
);

/** The order line's own, editable copy of its recipe, flattened to ingredients. */
export const orderLineIngredients = sqliteTable(
  'order_line_ingredients',
  {
    id: text('id').primaryKey(),
    orderLineId: text('order_line_id')
      .notNull()
      .references(() => orderLines.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    ingredientId: text('ingredient_id')
      .notNull()
      .references(() => ingredients.id),
    /** base units */
    qty: real('qty').notNull(),
  },
  (table) => [
    index('order_line_ingredients_line_idx').on(table.orderLineId),
    check('order_line_ingredients_qty', sql`${table.qty} >= 0`),
  ],
);

/** Decor on an order: from the decor list or typed by hand; cost is copied when added. */
export const orderDecor = sqliteTable(
  'order_decor',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    decorId: text('decor_id').references(() => decorItems.id),
    name: text('name').notNull(),
    qty: real('qty').notNull(),
    /** minor units per piece */
    unitCost: integer('unit_cost').notNull(),
  },
  (table) => [
    index('order_decor_order_idx').on(table.orderId),
    check('order_decor_values', sql`${table.qty} > 0 AND ${table.unitCost} >= 0`),
  ],
);

/** Packaging (boxes, ribbons...): a unit cost and an optional stock count. */
export const packagingItems = sqliteTable(
  'packaging_items',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    /** minor units per piece */
    unitCost: integer('unit_cost').notNull(),
    /** optional stock in pieces; null = not tracked */
    stockQty: integer('stock_qty'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    check(
      'packaging_items_values',
      sql`${table.unitCost} >= 0 AND (${table.stockQty} IS NULL OR ${table.stockQty} >= 0)`,
    ),
  ],
);

/** Packaging on an order; name and cost are copied when added. */
export const orderPackaging = sqliteTable(
  'order_packaging',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    packagingId: text('packaging_id')
      .notNull()
      .references(() => packagingItems.id),
    name: text('name').notNull(),
    qty: real('qty').notNull(),
    /** minor units per piece */
    unitCost: integer('unit_cost').notNull(),
  },
  (table) => [
    index('order_packaging_order_idx').on(table.orderId),
    index('order_packaging_packaging_idx').on(table.packagingId),
    check('order_packaging_values', sql`${table.qty} > 0 AND ${table.unitCost} >= 0`),
  ],
);
