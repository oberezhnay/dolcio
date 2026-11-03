# Dolcio: project plan

Working name: **Dolcio** (availability in App Store, Google Play and trademark registries not yet checked).

## 1. Goal

A mobile app (Android first, iOS later) for a home confectioner: an order calendar, cost and profit per cake, and a shopping list for upcoming orders. The web version is secondary.

The first release runs for one account, with local data only. No sync, but with manual backup and restore.

## 2. Decisions (log)

- **Platform:** Expo (React Native) with Expo Router. One codebase for Android, iOS and web (react-native-web). Mobile is the primary target.
- **Google Play:** published as an AAB built with EAS Build, submitted with EAS Submit. Play App Signing manages the signing key.
- **Local database:** expo-sqlite with Drizzle ORM (typed schema, migrations).
- **Layers:**
  - `src/domain`: pure calculation functions (scaling, cost, overhead, profit). No database, no React. Fully unit-tested.
  - `src/services`: all data access (`orderService`, `recipeService`, `ingredientService`, etc.). Services read data, call domain functions, write results. Components never query the database directly. This keeps the later move to a backend with login a change in one layer.
- **State:** no Redux. Data comes from the database through Drizzle `useLiveQuery` (reactive queries) behind service hooks. Local UI state uses `useState`; Zustand only if shared UI state actually appears.
- **IDs:** every record gets an internal id (UUID string, so ids stay unique after a future sync). Names are never used as keys.
- **Deletion:** records referenced elsewhere (ingredients, recipes, assortment, decor) are archived (`archived_at`), not deleted.
- **Money:** stored as integers in the smallest currency unit (bani / kopiyky). No floats in storage.
- **Currency:** one currency per account, chosen by the user in settings. Supported at launch: RON (default) and UAH; the list is extendable. Amounts are not converted: changing the currency only changes the label, so the settings screen warns about this. Formatting uses `Intl.NumberFormat` with the current language and currency.
- **Languages:** Ukrainian, English, Romanian. i18next + react-i18next, device language detected with expo-localization, override in settings. Fallback: English. All UI strings live in translation files from the first screen; no hard-coded text. Dates are formatted with date-fns locales (`uk`, `enUS`, `ro`). User-entered data (ingredient, recipe, client names) is not translated.
- **Rounding:** intermediate calculations are not rounded. Only the final amounts (direct cost, overhead share, total cost, profit) are rounded to the minor unit (half-up).
- **Ingredient prices:** stored as a package price: `package_size` (in base units) + `package_price` (minor units), e.g. 500 g for 8900. Price per base unit is derived at calculation time. This avoids fractional kopiyky per gram and matches how prices appear on receipts.
- **Units:** a limited set (g, ml, pcs). Converted to base units on save.
- **Recipes:** a separate `Recipe` entity with a yield (weight or portions) and lines that reference ingredients or other recipes (sub-recipes: sponge, cream, filling). Assortment items and recipe-type decor both point to a recipe. A recipe may not contain itself, directly or through other recipes (checked on save; the picker does not offer such recipes). Once an ingredient is used in a recipe its unit is locked, because recipe quantities are stored in that unit. Likewise, a recipe's yield unit (g / pcs) is locked once another recipe uses it as a semi-finished component, an assortment item sells it, or decor is made from it.
- **Cakes are unique:** an assortment recipe is a template. When an order line is created, the recipe is scaled to the order weight and copied into the order line (flattened to ingredients). The confectioner can then edit that copy. Edits never change the template.
- **Orders have lines:** one order can contain several items (cake + cupcakes).
- **Overhead:** monthly overhead (electricity, gas, fuel for shopping, internet, phone, kitchen share, equipment depreciation) is split across the month's orders in proportion to order weight (`by_weight`) or order price (`by_price`), chosen in settings. Can be switched to a percentage of direct cost or a fixed amount per order. When splitting, the rounded shares must add up exactly to the monthly total (largest remainder method).
- **Decor:** two types. `recipe` (made in-house, references a `Recipe`) or `manual` (bought, with an estimated cost entered by hand).
- **Packaging:** two parts. Boxes come from a `PackagingItem` list (name with size, price per piece, optional stock) and are chosen in the order; their price goes into the cost automatically. Everything else (board, ribbon) stays a manual cost on the order, labelled "Other packaging".
- **Shopping screen:** a what-will-I-need summary, not a tick-off list. The user picks a period (this week, next week, custom dates); it adds up ingredients and boxes of the orders due in it with status `pending`, `confirmed` or `in_progress` (`done` and `cancelled` are left out). Ingredients come from the order lines' recipe copies plus the ingredients of recipe-type decor.
- **Stock is optional:** `Ingredient.stock_qty` and `PackagingItem.stock_qty` are nullable; null means "not tracked". Where stock is entered the summary shows need, have and to buy. Stock is edited by hand and never changes orders or costs. No automatic deduction before release (see Backlog).
- Design: `docs/superpowers/specs/2026-11-02-shopping-list-design.md`.
- **Cost snapshot:**
  - `direct` (ingredients + decor + packaging) is calculated from current prices when the order is created and recalculated when the order is edited, while the order is not `done` or `cancelled`. After that it is frozen, so later price changes do not alter historical profit.
  - `overhead_share` is recalculated for all orders of the month until the month is closed (`OverheadMonth.closed_at`), then frozen. This is required because with `by_weight` and `by_price` each share depends on all other orders of the month.
  - `cancelled` orders are excluded from the overhead split.
  - A month without saved overhead gives its orders 0; an order added to an already closed month keeps 0 until the month is reopened.
  - Ingredients used in an order's recipe copy keep their unit, like ingredients used in recipes.
- **Payment:** separate from production status. The confectioner enters the prepayment amount manually; the app only records it. Remaining balance = `price − prepayment`. A `paid` flag marks that the order is fully paid.
- **Backup:** More → Backup. Export writes all data to one JSON file (`dolcio-backup-YYYY-MM-DD.json`) and hands it to the system share sheet (a download on web). Import picks a file, shows what is in it, asks for confirmation and replaces everything, settings included, in one transaction: a file that breaks a database rule changes nothing. Part of the MVP.
  - File layout: `{ app: 'dolcio', format, schemaVersion, exportedAt, tables }`. `schemaVersion` is the number of migrations; a file from a newer version is refused, an older one is accepted and columns added since fill from their defaults. Therefore every new column needs a default or must be nullable, and every new table must be added to `BACKUP_TABLES` in `src/domain/backup.ts` (a test fails otherwise).
  - JSON rather than the raw SQLite file: readable, independent of the storage format, validated before anything is touched.
- **Styling:** StyleSheet with design tokens from `src/theme`. No Sass, BEM or NativeWind.
- **Themes:** light and dark. Color tokens are semantic (`background`, `surface`, `text`, `textMuted`, `primary`, `danger`, ...) with a value per theme; components never use raw colors. Default follows the system (`useColorScheme`), override in settings.
- **Telegram bot with manual confirmation:** planned for after release. The order model already has `source` (`manual` | `telegram`) and `status` (`pending` for unconfirmed).
- **Multi-account, login, sync:** after release, confirmed by the owner (2026-11-03): the first release stays local-only, data moves between devices through the backup file. It is the first big project after release, started when someone asks for it. Requires a backend (Node.js, Express, PostgreSQL). Existing design helps: text ids and archive-only records. Hard parts: offline conflicts, first upload of local data, account deletion inside the app (Play requirement), GDPR.

## 3. Scope

### Stage 1: MVP
- Ingredients: list, add, edit package price, price update date, archive.
- Recipes: with yield, ingredients and sub-recipes.
- Assortment: 7–10 items based on recipes, with automatic scaling to order weight.
- Decor: recipe-based items and manual-price items.
- Orders: create, edit, several lines per order, per-order recipe copy, statuses, prepayment, paid flag, packaging, cost calculation, overhead share, profit.
- Calendar: month and week views, list of what to prepare for the selected day.
- Settings: monthly overhead, distribution method, closing a month, units, language, currency, theme.
- Localization: Ukrainian, English, Romanian.
- Backup: export and import of all data.

### Stage 2
- Shopping summary for a chosen period (this week, next week, custom dates), with identical ingredients aggregated.
- Optional ingredient stock ("at home"), subtracted from the needed amount in the summary.
- Packaging: a list of boxes by size with price and optional stock; the order picks boxes, their price feeds the cost, and the summary counts them.

### Stage 3
- Profit report: one month at a time, done orders only; profit per order and for the month.

### Backlog (after release)
- Export to a spreadsheet (CSV of a month's orders), when someone needs to hand the numbers on.
- Telegram bot: client sends a request, confectioner confirms with buttons, order appears in the calendar.
- Multi-account, login, sync between devices (backend required).
- Automatic stock deduction: ingredients when production happens, boxes when an order becomes Done (and give them back if it returns to work).
- Bought (manual-cost) decor in the shopping summary.
- "Bought" ticks and purchase history in the shopping summary.
- Party helper: suggests cake size and tiers based on guest count.
- Labour time tracking, for overhead per hour.
- Push notifications (expo-notifications) for upcoming orders.

## 4. Stack

- **App:** Expo SDK, Expo Router (file-based navigation), React Native, TypeScript
- **Navigation:** Expo Router, bottom tabs
- **Calendar:** react-native-calendars or a custom component
- **Database:** expo-sqlite + Drizzle ORM (`useLiveQuery` for reactive reads)
- **State:** database via services and live queries; `useState` for UI; Zustand only if needed
- **Forms and validation:** React Hook Form + Zod
- **Dates:** date-fns (locales `uk`, `enUS`, `ro`)
- **Localization:** i18next + react-i18next, expo-localization; numbers and money via `Intl.NumberFormat`
- **Styling:** StyleSheet + tokens in `src/theme`
- **Testing:** Jest + React Native Testing Library. `src/domain` (scaling, rounding, overhead, profit) gets full unit tests.
- **Build and release:** EAS Build (AAB), EAS Submit
- **Later:** expo-notifications; backend with Node.js, Express, PostgreSQL

## 5. Data model

**Ingredient**: id, name, unit (`g` | `ml` | `pcs`), package_size (base units), package_price (minor units), stock_qty (base units, nullable: not tracked), price_updated_at, archived_at

**Recipe**: id, name, yield_qty, yield_unit (`g` | `pcs`), created_at, archived_at

**RecipeLine**: id, recipe_id, position, ingredient_id **or** sub_recipe_id (exactly one, enforced by a CHECK constraint), qty (ingredient base units; for a sub-recipe, in its yield unit)

**AssortmentItem**: id, name, recipe_id, sale_unit (`kg` | `pcs`), unit_weight (grams per piece; required for `pcs`, used for scaling gram recipes and for `by_weight` overhead), default_price (minor units per kg or per piece), created_at, archived_at. Selling by kg needs a recipe that yields grams.

**DecorItem**: id, name, kind (`recipe` | `manual`), recipe_id + recipe_qty (if `recipe`: how much of the recipe, in its yield unit, makes one piece), manual_cost (if `manual`: minor units per piece), created_at, archived_at. A CHECK constraint keeps the fields consistent with the kind.

**Order**: id, client_name, client_contact, due_at, status, source (`manual` | `telegram`), price, prepayment, paid, packaging_cost, notes, direct_cost, direct_frozen, overhead_share, cost_calculated_at, created_at, updated_at. A manual order starts `confirmed`. Its price is suggested as the sum of line prices, decor and packaging until typed by hand.

**OrderLine**: id, order_id, position, assortment_item_id, name, sale_unit, unit_weight (name and sale unit copied when saved), amount (kg or pieces), price (default price × amount, editable)

**OrderLineIngredient**: id, order_line_id, position, ingredient_id, qty (the line's own copy of the recipe, scaled and editable; a new amount scales the copy, "reset to recipe" rebuilds it)

**OrderDecor**: id, order_id, position, decor_id **or** a name typed by hand, qty, unit_cost (copied from the decor item when added, editable)

**PackagingItem**: id, name (the size is part of the name), unit_cost (minor units per piece), stock_qty (nullable integer: not tracked), created_at, archived_at

**OrderPackaging**: id, order_id, position, packaging_id, name (copied), qty, unit_cost (copied from the box when added, editable). `Order.packaging_cost` stays as the manual "other packaging" amount.

**OverheadMonth**: month (`YYYY-MM`), distribution (`by_weight` | `by_price` | `percent` | `fixed_per_order`), percent_bp (if `percent`; basis points, 12.5 % = 1250), fixed_amount (if `fixed_per_order`), closed_at, updated_at

**OverheadLine**: id, month, position, name, amount (minor units). The month's total is the sum of its lines. A month that was never saved is shown as a draft filled in from the latest earlier saved month. A closed month is read-only until reopened.

**Settings** (single row): language (`uk` | `en` | `ro` | null for device language), currency (`RON` | `UAH`, default `RON`), theme (`system` | `light` | `dark`, default `system`), default_distribution

**Order statuses (production):** `pending` → `confirmed` → `in_progress` → `done`, or `cancelled`

**Payment (separate):** `prepayment` amount + `paid` flag. Balance = `price − prepayment` until `paid`.

## 6. Calculation formulas

All functions live in `src/domain` and are pure.

- Price per base unit: `package_price / package_size` (not rounded)
- Recipe scaling for an order line: `line.qty × (order_line.weight / recipe.yield_weight)`; sub-recipes are expanded recursively into ingredients
- Ingredient cost: `Σ qty × price_per_base_unit`
- Direct cost: ingredients (from the order's copy) + decor + boxes (`Σ qty × unit_cost`) + other packaging
- Shopping summary need: per ingredient, `Σ` over counted orders of the line copies' qty + recipe-decor ingredients (`decor qty × recipe_qty`, scaled to the recipe yield and expanded like sub-recipes); per box, `Σ qty`. To buy = `max(0, need − stock)` when stock is entered. Counted orders: due in the period, status `pending`, `confirmed` or `in_progress`.
- Overhead share:
  - `by_weight`: `total_overhead_for_month × order_weight / Σ weights of active orders in the month`
  - `by_price`: `total_overhead_for_month × order_price / Σ prices of active orders in the month`
  - For both: active means not `cancelled`; an empty month (sum 0) means no split; order weight = Σ line weights (pieces × `unit_weight`); rounded shares are adjusted by the largest remainder method so they sum to the total
  - `percent`: `direct_cost × percent`
  - `fixed_per_order`: `fixed_amount`
- Cost: direct + overhead share
- Profit: `price − cost`
- Balance due: `paid ? 0 : price − prepayment`
- Rounding: only final amounts, to the minor unit, half-up

## 7. Screens

1. **Calendar** (home): month and week, a dot per order in its status color, "what to prepare" for the chosen day (time, client, items, status; cancelled orders left out). ‹ › move by a month or a week, "Today" returns; "+ Order" opens the order form on the chosen day.
2. **Orders**: list with filters (status, date, unpaid), create and edit form with lines and editable recipe copy, order card with the cost breakdown (direct cost, overhead, cost) and profit with margin; a loss shows as negative profit in red.
3. **Assortment**: list, item form with recipe and live cost calculation.
4. **Shopping** (stage 2): period chips and custom dates, count of orders, ingredients with total (and need / have / to buy where stock is set), then a packaging section.
5. **More**: ingredients (with optional "at home"), recipes, decor, packaging (boxes with price and stock), profit (month by month, done orders only), settings (overhead, closing a month, units), backup (export/import).

## 8. Design

- **Mockup:** Claude Design, theme "Plum", font Manrope: https://claude.ai/artifact/2k6ABr6F5tKTs4MMBYMdP6 (tokens, components, order form, order card, calendar, recipe form).
- **Before the first screen:** minimal design system (colors, typography, spacing, components: button, input, card, list). Tokens live in `src/theme`.
- **After the first working screen:** full design, based on real data.

## 9. Build order

1. Project setup: `git init`, `create-expo-app` with Expo Router, TypeScript, expo-sqlite, Drizzle, Jest.
2. `src/domain`: scaling, rounding, cost, overhead, profit, with full unit tests.
3. Minimal design system in `src/theme`, base components, i18n setup (uk, en, ro) and money/date formatting helpers.
4. Ingredients screen, backed by the service layer.
5. Recipes with sub-recipes.
6. Assortment with recipe scaling.
7. Decor.
8. Overhead settings (needed before orders).
9. Orders: lines, recipe copy, cost snapshot, overhead share, payment.
10. Calendar.
11. Profit per order.
12. Backup: export and import.
13. Stage 2: shopping summary, optional stock, packaging with boxes (design: `docs/superpowers/specs/2026-11-02-shopping-list-design.md`).
14. Stage 3: profit report, done (design: `docs/superpowers/specs/2026-11-03-profit-report-design.md`). More → Profit: one calendar month, done orders by pickup date, banner while the month's overhead is not closed. Export is in the Backlog.
15. Release: EAS Build, Play Console listing, privacy policy, Data safety form. Testers get the build through EAS or Play closed testing, each with their own local data; a demo backup file (imported through the existing backup screen) gives them a filled app. A new personal Play developer account may need a closed test with a group of testers for a few weeks before public release: check the current rules in Play Console.

## 10. Release checklist (Google Play)

- One-time developer registration fee (25 USD).
- Public privacy policy URL (required even for local-only apps).
- Data safety form in Play Console (local data only, so simpler).
- AAB build with Play App Signing.
- Store listing in Ukrainian, English and Romanian: short and full description, screenshots, icon.

## 11. Open questions


### Resolved
- App name: Dolcio, confirmed free by the owner.
- Markup: none. Prices come from the confectioner's fixed price list (assortment `default_price`, per kg or per piece); utilities, fuel for shopping trips and similar costs go into the monthly overhead lines, not into a markup.
- Units: g/kg, ml/l and pcs are enough.
- Recipes: each cake is unique. Assortment recipes are templates copied into the order and edited there.
- Prepayment: an amount entered manually; the app only records it.
- Overhead split: proportional to order weight or price (user's choice), not equal per order.
- Languages: Ukrainian, English, Romanian. Currency: user's choice, RON (default) and UAH.

## 12. Out of scope for the first release

Sync, multi-account, Telegram bot, labour time tracking, stock deduction at production, iOS release.
