# Shopping list, stock and packaging: design

Build step 13 of `PLAN.md` (Stage 2). Decisions below were agreed with the product owner unless marked **(my call)**.

## Intent

The confectioner plans her week from the order calendar. Before she shops she needs to know what the orders in a period will consume. Today she adds up recipes by hand.

The "Shopping" tab becomes a **what-will-I-need summary**: pick a period, see every ingredient the active orders in it need, identical ingredients added together. It is not a tick-off shopping list: no "bought" checkboxes, no cart.

Two optional extras make the summary more useful:
- **Ingredient stock.** If she tells the app how much of an ingredient she has at home, the summary shows how much is left to buy.
- **Packaging with stock.** Boxes of a given size are kept as a list with a price and a quantity in stock. An order picks the box it needs; the summary counts boxes too, and the box price flows into the order's cost.

## Goals

- One screen answers "what do I need for 3–9 Nov?" in a few seconds.
- Stock is optional everywhere. An ingredient or box with no stock entered behaves as if stock did not exist.
- Packaging cost in an order comes from the chosen box price, so she does not retype it.
- Everything works offline on local data, in uk / en / ro, light and dark.

## Non-goals

- No "bought" ticks, no purchase history, no price per shop.
- **No automatic stock decrease** for ingredients or boxes, neither when an order is made nor when it becomes Done. Stock is edited by hand. Automatic deduction is moved to after the release (see PLAN.md Backlog).
- No notifications, no sharing/exporting the list.
- Bought decor (manual-cost decor) is not in the list **(my call)**: it is a cost, not an ingredient. Revisit if she asks.

## Anti-goals

- Stock must never block or change an order, a recipe or a cost calculation. It only affects the Shopping screen.
- A box choice must not change the price of old orders: cost snapshot rules stay as they are (frozen when the order is Done).

## Shopping screen (Shopping tab)

Mockup choice: variant **A**, a plain summary (not expandable per order).

- **Period.** Chips "This week" and "Next week", plus "Custom dates" with two date fields (From, To). Default: this week, Monday to Sunday, matching the calendar **(my call)**. The choice is not persisted; the screen opens on this week every time.
- **Which orders count.** Orders whose pickup date falls in the period, with status `pending`, `confirmed` or `in_progress`. `done` and `cancelled` are left out. `done` is out because it is already made **(my call; the owner said "active")**. The screen shows the count ("Orders: 4").
- **Ingredients.** Per ingredient, the sum over the counted orders of:
  - the order lines' own recipe copies (`order_line_ingredients.qty`), and
  - ingredients of recipe-type decor on the order: `order_decor.qty × decor.recipe_qty`, scaled against the recipe yield and expanded to ingredients like sub-recipes **(my call)**. If the decor item was typed by hand (`decor_id` is null) it adds nothing.
- **Row layout.**
  - No stock entered: name and total, e.g. `Flour  2.4 kg`.
  - Stock entered: name, then needed, have, to buy, e.g. `Flour  need 2.4 kg · have 1 kg · buy 1.4 kg`. If stock covers the need the row says "enough" and shows no amount to buy.
  - Quantities in base units are shown in the larger unit from 1000 up: `900 g`, `2.4 kg`; `1.5 l`; `18 pcs` **(my call)**.
  - Archived ingredients still show if an order in the period uses them.
  - Sorted by name.
- **Packaging section** under the ingredients, same row layout: total of boxes in the counted orders (`order_packaging.qty` summed per box), stock and to buy.
- **Empty state.** No counted orders in the period: a short hint instead of lists. Orders but no ingredients cannot happen for an order with lines; an order whose copy was emptied simply contributes nothing.
- **Invalid period** (From after To): show a hint instead of the list.

## Ingredient stock

- New optional field on an ingredient: "At home" (`stock_qty`), entered in the ingredient's own unit with the same unit selector as the package size, stored in base units. Null = not tracked. 0 is a valid value ("none at home").
- Shown in the ingredient list row when set, e.g. "at home: 1 kg" **(my call)**.
- Editing stock does not touch `price_updated_at`.
- It lives in the ingredient form, not on a separate screen: stock belongs to the ingredient.

## Packaging

- New entity **PackagingItem**: id, name, unit_cost (minor units per piece), stock_qty (optional integer, null = not tracked), created_at, archived_at. The size is part of the name, e.g. "Cake box 20x20" **(my call: no separate size field)**.
- New screen **More → Packaging**: list (In use / Archive like decor and recipes), add, edit, archive and restore. Records used by orders are archived, never deleted.
- **In the order form**, a "Packaging" section like the decor section: choose a box (picker), quantity, cost of one (copied from the box, editable). Several boxes per order are allowed (a cake box and a dessert box).
- The existing manual `packaging_cost` stays as the second part of packaging, for board, ribbon and so on. Its label becomes "Other packaging" **(my call)**; the column is unchanged.
- **Cost.** Direct cost = ingredients + decor + box lines (`qty × unit_cost`) + `packaging_cost`. The suggested order price sum includes box lines. Freezing on Done and recalculation rules are unchanged.
- **Order card.** Cost breakdown shows packaging as boxes plus other packaging in one "Packaging" line **(my call)**.

## Data model changes

- `ingredients.stock_qty` real, nullable.
- New `packaging_items`: id, name, unit_cost, stock_qty (nullable), created_at, archived_at. CHECK: `unit_cost >= 0` and `stock_qty IS NULL OR stock_qty >= 0`.
- New `order_packaging`: id, order_id (cascade), position, packaging_id (required reference: a box line always comes from the packaging list, there is no hand-typed box), name (copied), qty, unit_cost (copied, editable). CHECK: `qty > 0 AND unit_cost >= 0`.
- Migration through `drizzle-kit generate`. Backup: `packaging_items` and `order_packaging` are added to `BACKUP_TABLES` in `src/domain/backup.ts`; the new column has a nullable default, as the backup rules require.

## Code layout

- `src/domain/shopping.ts` (pure, fully unit-tested): sums ingredient needs and box needs from plain inputs; computes need / have / to buy; chooses the display unit.
- `src/domain/cost.ts`: direct cost takes the box lines into account.
- `src/services/shoppingService.ts`: loads the counted orders for a period and calls the domain function. `packagingService.ts` for the new list. `ingredientService` gains stock.
- Screens: `src/app/(tabs)/shopping.tsx` (replaces the placeholder), `src/app/packaging/` (list, new, [id]), the ingredient form, the order form and the order card.
- Strings in `uk`, `en`, `ro`; `en` stays the source of keys.

## Testing

- Unit tests for the domain: aggregation across lines and orders, recipe-decor expansion, status and period filters (including the boundaries), stock below / equal / above need, unit display, cost with box lines.
- Playwright e2e for the Shopping screen, the Packaging screen, the order form box selection and the ingredient stock field, run with the existing `npm run test:e2e`.
- A Maestro flow for the new screen is optional.

## Left to the builder

- Exact visual styling: reuse the existing theme tokens and the Plum mockup.
- The date picker for custom dates: reuse the one already used for the pickup date.
- Name of the screen routes and translation keys.

## Deviations

- The order card lists each box as "name ×qty" plus a separate "Other packaging" row (the spec said one line).
- Shopping data comes from whole-table live queries in `use-shopping-data.ts` instead of `shoppingService.ts`; filter by period in the query later if it proves slow.
- The order-form section is titled "Packaging" and holds the boxes plus "Other packaging"; the decor section is titled "Decor".
