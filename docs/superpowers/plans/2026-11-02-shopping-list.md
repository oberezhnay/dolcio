# Shopping summary, stock and packaging: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Shopping tab into a per-period "what will I need" summary of ingredients and boxes, with optional ingredient stock and a packaging list that feeds order cost.

**Architecture:** Pure aggregation in `src/domain/shopping.ts`, fed by plain rows assembled in `src/features/shopping`. Stock is a nullable column on ingredients and packaging items and never changes any cost. A new `PackagingItem` list mirrors `DecorItem` (archive, never delete); an order holds `order_packaging` lines (copied name and cost, like `order_decor`) that add to direct cost next to the manual `packaging_cost`.

**Tech Stack:** Expo SDK 58 (Expo Router), React Native, TypeScript, Drizzle + expo-sqlite, React Hook Form + Zod, i18next, Jest (sql.js test db), Playwright (web e2e).

**Spec:** `docs/superpowers/specs/2026-11-02-shopping-list-design.md` (decisions also logged in `PLAN.md`).

## Global Constraints

- Money is integer minor units; quantities are base units (`g`, `ml`, `pcs`), rounded to 1/1000 with `roundQty` (Task 2). Box stock and box quantities are integers.
- Records referenced elsewhere are archived (`archived_at`), never deleted.
- Every new column is nullable or has a default; every new table goes into `BACKUP_TABLES` and `TABLES` in `backup-service.ts`; a backup written before this change (no new tables) must still restore.
- No hard-coded UI text: keys in `src/i18n/locales/{en,uk,ro}.ts`; `en` is the source and `locales-test` requires identical key sets and placeholders.
- Stock never blocks or changes an order, recipe or cost. No automatic stock deduction anywhere.
- Counted orders: `due_at` inside the period (whole days, both ends inclusive, local time) and status `pending`, `confirmed` or `in_progress`.
- Week is Monday to Sunday (`weekDays` in `src/domain/calendar.ts`). The period is not persisted; the screen opens on this week.
- Run before every commit: `npm test`, `npx tsc --noEmit`, `npx expo lint`, and `npm run test:e2e` once a task touches a screen (the project rule: e2e after every step, new e2e for new screens).
- Before touching an Expo or React Native API, check the docs for SDK 58 (see `AGENTS.md`). This plan only reuses APIs the codebase already uses.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

Failure modes the spec implies; each has a pinning test in the task that owns the code.

1. A backup made before this change (no `packaging_items` / `order_packaging` tables) must restore, not be rejected as invalid. (Task 1)
2. An order due late on the last day of the period (23:59) or early on the first day (00:00) is counted; one a minute later or earlier is not. (Task 2)
3. Float dust: three lines needing 0.1, 0.2 and 0.3 of an ingredient total 0.6, not 0.6000000000000001; stock of 0.6 then reads as "enough". (Task 2)
4. An ingredient with stock `0` is a tracked ingredient: to buy equals the need, not "no stock info". (Task 2)
5. Renaming a box or changing its price after an order was saved changes neither that order's box name nor its cost; a done order stays frozen. (Task 6)

---

## File Structure

- Modify `src/db/schema.ts`; create `drizzle/0007_*.sql` (generated) and update `drizzle/meta`, `drizzle/migrations.js`.
- Modify `src/domain/backup.ts`, `src/services/backup-service.ts`.
- Create `src/domain/shopping.ts` (+ test); modify `src/domain/units.ts`, `src/domain/cost.ts`, `src/domain/index.ts`.
- Create `src/services/packaging-service.ts` (+ test); modify `ingredient-service.ts`, `order-service.ts` (+ tests).
- Create `src/features/shopping/{build-orders.ts,use-shopping-data.ts,shopping-view.tsx}` (+ tests); modify `src/app/(tabs)/shopping.tsx`.
- Create `src/features/packaging/{form-values.ts,packaging-form.tsx}` and `src/app/packaging/{index,new,[id]}.tsx` (+ tests); modify `src/app/(tabs)/more.tsx`.
- Modify `src/features/ingredients/{form-values.ts,ingredient-form.tsx}` and `src/app/ingredients/index.tsx`.
- Modify `src/features/orders/{form-values.ts,order-form.tsx,order-card.tsx,use-order-data.ts}`.
- Modify `src/i18n/locales/{en,uk,ro}.ts`; e2e: `e2e/fixtures.ts`, new `e2e/packaging.spec.ts`, `e2e/shopping.spec.ts`, modify `e2e/ingredients.spec.ts`, `e2e/orders.spec.ts`.

Test conventions: service tests start with `@jest-environment node`, `jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }))`, `beforeEach(installTestDb)` (see `src/services/__tests__/decor-service-test.ts`). Domain tests are plain. Component tests use `src/test/render.tsx`.

---

### Task 1: Schema, migration and backup

**Files:**
- Modify: `src/db/schema.ts`, `src/domain/backup.ts`, `src/services/backup-service.ts`, `drizzle/migrations.js`
- Create: `drizzle/0007_packaging_stock.sql` (generated)
- Test: `src/domain/__tests__/backup-test.ts`, `src/services/__tests__/backup-service-test.ts`

**Interfaces:**
- Produces: `ingredients.stockQty` (`real`, nullable); table `packagingItems` (`id`, `name`, `unitCost` int, `stockQty` int nullable, `createdAt`, `archivedAt` nullable); table `orderPackaging` (`id`, `orderId` cascade, `position`, `packagingId` NOT NULL references `packagingItems.id`, `name`, `qty` real, `unitCost` int). SQL table names `packaging_items`, `order_packaging`. CHECKs: `packaging_items_values` (`unit_cost >= 0 AND (stock_qty IS NULL OR stock_qty >= 0)`), `order_packaging_values` (`qty > 0 AND unit_cost >= 0`). Indexes on `order_packaging(order_id)` and `order_packaging(packaging_id)`.
- Produces: `BACKUP_TABLES` gains `'packaging_items'` (after `'decor_items'`) and `'order_packaging'` (last).

- [ ] **Step 1: Write the failing tests.**
  - `backup-test.ts`: `parseBackup accepts a file without the tables added later` builds a file whose `tables` lacks `packaging_items` and `order_packaging` and expects the parsed `tables.packaging_items` and `tables.order_packaging` to equal `[]`. The existing "a missing table" case (`orders: undefined`) must still be rejected as `invalid`.
  - `backup-service-test.ts`: add a round trip that creates a packaging item and an order box line directly through `db.insert`, runs `createBackup` then `restoreBackup` after clearing, and expects both rows back.
- [ ] **Step 2: Run** `npx jest src/domain/__tests__/backup-test.ts src/services/__tests__/backup-service-test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the schema (follow the `decorItems` / `orderDecor` definitions), then generate the migration with `npx drizzle-kit generate --name packaging_stock` and check that `drizzle/migrations.js` lists `m0007` and the journal has 8 entries. In `backup.ts` add the two tables to `BACKUP_TABLES` and make the envelope accept those two names as `rows.default([])` while all others stay required. Add both tables to `TABLES` in `backup-service.ts`.
- [ ] **Step 4: Run** the same command plus `npx jest src/services`. Expected: PASS (the test db applies the new migration).
- [ ] **Step 5: Commit** `git add src/db drizzle src/domain/backup.ts src/services/backup-service.ts src/domain/__tests__ src/services/__tests__ && git commit -m "Add stock and packaging tables"`.

---

### Task 2: Shopping domain

**Files:**
- Create: `src/domain/shopping.ts`
- Modify: `src/domain/units.ts` (export `roundQty`), `src/domain/index.ts` (export `./shopping`)
- Test: `src/domain/__tests__/shopping-test.ts`

**Interfaces:**
- Consumes: `expandRecipe` (`scaling.ts`), `DecorSpec` (`decor.ts`), `weekDays`, `addDays` (`calendar.ts`), types `Id`, `OrderStatus`, `Recipe`.
- Produces in `units.ts`: `export function roundQty(value: number): number` (the existing private `clean`, renamed and exported; callers inside the file updated).
- Produces in `shopping.ts`:
  - `export interface Period { from: Date; to: Date }` (days; the time part is ignored)
  - `export function thisWeek(now: Date): Period`, `export function nextWeek(now: Date): Period`
  - `export function isValidPeriod(period: Period): boolean` (`from` day not after `to` day)
  - `export function inPeriod(dueAt: Date, period: Period): boolean`
  - `export const COUNTED_STATUSES: readonly OrderStatus[]` = `['pending','confirmed','in_progress']`
  - `export interface ShoppingOrder { status: OrderStatus; dueAt: Date; lines: readonly ReadonlyMap<Id, number>[]; decor: readonly { decorId: Id | null; qty: number }[]; packaging: readonly { packagingId: Id; qty: number }[] }`
  - `export interface ShoppingTotals { orderCount: number; ingredients: Map<Id, number>; packaging: Map<Id, number> }`
  - `export function shoppingTotals(orders: readonly ShoppingOrder[], period: Period, decorSpecs: ReadonlyMap<Id, DecorSpec>, graph: ReadonlyMap<Id, Recipe>): ShoppingTotals`
  - `export interface NeedRow { id: Id; need: number; stock: number | null; toBuy: number | null; enough: boolean }`
  - `export function needRow(id: Id, need: number, stock: number | null): NeedRow`

- [ ] **Step 1: Write the failing tests** (names and key assertions):
  - `thisWeek / nextWeek`: for `now = new Date(2026, 10, 4, 15, 0)` (Wed 4 Nov 2026) `thisWeek` is 2 Nov to 8 Nov and `nextWeek` is 9 Nov to 15 Nov; for a Sunday (8 Nov) `thisWeek` is still 2 to 8 Nov.
  - `inPeriod` boundaries: 2 Nov 00:00 and 8 Nov 23:59 are in `thisWeek`; 1 Nov 23:59 and 9 Nov 00:00 are out.
  - `isValidPeriod`: false when `from` is 9 Nov and `to` is 8 Nov; true for the same day.
  - `shoppingTotals sums the line copies of counted orders`: two orders, one line each, flour 1200 and 400 → `ingredients.get('flour') === 1600`, `orderCount === 2`.
  - `leaves out done, cancelled and out-of-period orders`: statuses `done`, `cancelled` and a due date outside the period contribute nothing and are not in `orderCount`.
  - `adds the ingredients of recipe decor`: decor spec `{kind:'recipe', recipeId:'meringue', recipeQty:3}`, recipe `meringue` yields 20 pcs from 400 g sugar, order decor qty 2 → sugar `+ 400 × (6 / 20) = 120`. A manual decor spec, an unknown `decorId` and a null `decorId` add nothing.
  - `sums boxes per packaging item`: qty 1 and 2 of the same box → 3.
  - `does not leave float dust`: three lines of 0.1, 0.2, 0.3 → `0.6` exactly (`toBe(0.6)`).
  - `needRow`: stock `null` → `toBuy` null, `enough` false; need 2400, stock 1000 → toBuy 1400, enough false; stock 3000 → toBuy 0, enough true; stock 0, need 5 → toBuy 5, enough false; need 0.6 with stock 0.6 → enough true.
- [ ] **Step 2: Run** `npx jest src/domain/__tests__/shopping-test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the signatures above. Approach: compare `dueAt` with the local start of `from` and the start of the day after `to` (`addDays(to, 1)`); recipe decor expands with `expandRecipe(spec.recipeId, spec.recipeQty * item.qty, graph)`; round every total once at the end with `roundQty`; `toBuy = roundQty(max(0, need - stock))`.
- [ ] **Step 4: Run** the test file plus `npx jest src/domain`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add shopping totals to the domain"` (add the files from Files).

---

### Task 3: Box lines in direct cost

**Files:**
- Modify: `src/domain/cost.ts`
- Test: `src/domain/__tests__/cost-test.ts`

**Interfaces:**
- Produces: `DirectCostInput` gains `boxes?: readonly DecorUse[]` (optional, so existing callers keep working); `orderDirectCost` adds `Σ unitCost × qty` of the boxes before the single final rounding.

- [ ] **Step 1: Write the failing test** `orderDirectCost includes box lines`: reuse the existing fixture of the neighbouring tests, add `boxes: [{ unitCost: 1200, qty: 2 }]` and `packagingCost: 500`; expect the result to be the old result with `packagingCost` 500 plus 2400. Add `boxes may be omitted` asserting an input without `boxes` gives the previous value.
- [ ] **Step 2: Run** `npx jest src/domain/__tests__/cost-test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** in `orderDirectCost`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Count box lines in the direct cost"`.

---

### Task 4: Packaging service

**Files:**
- Create: `src/services/packaging-service.ts`
- Test: `src/services/__tests__/packaging-service-test.ts`

**Interfaces:**
- Produces (mirror `decor-service.ts`):
  - `export type PackagingItem = typeof packagingItems.$inferSelect`
  - `export const packagingInputSchema` = `{ name: trimmed, min 1; unitCost: int ≥ 0; stockQty: int ≥ 0, nullable, optional }`; `export type PackagingInput = z.input<typeof packagingInputSchema>`
  - `createPackagingItem(input: PackagingInput, now = new Date()): Promise<string>`; `updatePackagingItem(id: string, input: PackagingInput): Promise<void>` (throws `Unknown packaging item: <id>`; a missing `stockQty` key leaves stock unchanged, `null` clears it)
  - `packagingItemByIdQuery(id)`, `packagingItemsQuery({ archived })` (live queries ordered by name), `getPackagingItem(id)`, `listPackagingItems({ archived })`, `archivePackagingItem(id, now?)`, `restorePackagingItem(id)`.

- [ ] **Step 1: Write the failing tests:** `creates an item with a price and no stock tracking` (`stockQty` null), `stores integer stock including 0`, `rejects %s` for an empty name, a negative cost, a fractional stock, a negative stock, `update clears stock with null and keeps it when the key is absent`, `update of an unknown id throws`, `archive moves an item to the archived list and restore brings it back`.
- [ ] **Step 2: Run** `npx jest src/services/__tests__/packaging-service-test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the service as listed.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add the packaging service"`.

---

### Task 5: Ingredient stock in the service

**Files:**
- Modify: `src/services/ingredient-service.ts`
- Test: `src/services/__tests__/ingredient-service-test.ts`

**Interfaces:**
- Produces: `ingredientInputSchema` gains `stockQty: z.number().nonnegative().nullable().optional()` (base units). `export type IngredientInput = z.input<typeof ingredientInputSchema>`. `createIngredient` stores `stockQty ?? null`. `updateIngredient` sets `stockQty` only when the key is present in the input (undefined keeps it, null clears it) and never moves `priceUpdatedAt` because of stock.

- [ ] **Step 1: Write the failing tests:** `stores stock in base units`, `stock 0 is stored as 0, not null`, `a new ingredient without stock has null`, `editing only the stock does not move the price date` (compare `priceUpdatedAt` before and after with a later `now`), `update without the stockQty key keeps the stock`, `null clears it`, `rejects negative stock`.
- [ ] **Step 2: Run** `npx jest src/services/__tests__/ingredient-service-test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest src/services` and `npx tsc --noEmit`. Expected: PASS (existing call sites compile because the field is optional).
- [ ] **Step 5: Commit** `git commit -m "Store optional ingredient stock"`.

---

### Task 6: Boxes in orders

**Files:**
- Modify: `src/services/order-service.ts`
- Test: `src/services/__tests__/order-service-test.ts`

**Interfaces:**
- Consumes: `packagingItems`, `orderPackaging` (Task 1); `orderDirectCost` with `boxes` (Task 3).
- Produces: `orderInputSchema.packaging: z.array(z.object({ packagingId: z.string().min(1), qty: z.number().positive(), unitCost: money })).default([])`; `export type OrderInput = z.input<typeof orderInputSchema>` (so existing inputs without `packaging` stay valid); `OrderDetails` gains `packaging: { packagingId: string; name: string; qty: number; unitCost: number }[]`; `getOrder` returns them ordered by position. The name is copied from the packaging item when the order is saved (like `lineSnapshots`); an unknown `packagingId` throws `Unknown packaging item: <id>`. `directCost` (create, update, status change) includes the box lines.

- [ ] **Step 1: Write the failing tests:**
  - `createOrder adds box lines to the direct cost`: a box `unitCost` 1200 × qty 2 on top of the existing fixture raises `directCost` by 2400.
  - `getOrder returns the box lines with the copied name`.
  - `updateOrder replaces the box lines` (old line gone, new one present).
  - `renaming a box and changing its price later does not change the saved order` (Review Focus 5): update the packaging item, then `getOrder` still shows the old name and `unitCost`.
  - `a done order keeps its direct cost when the box price changes later`.
  - `an archived box is still shown on an order that uses it`.
  - `rejects an unknown box`.
  - `deleting the order cascades to its box lines` (no rows left in `order_packaging`).
- [ ] **Step 2: Run** `npx jest src/services/__tests__/order-service-test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** by extending `insertContents`, `updateOrder` (delete then insert, like decor), `getOrder` and the `directCost` helper (`boxes` from the input lines). Resolve names in one query like `lineSnapshots`.
- [ ] **Step 4: Run** `npx jest src/services` and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Let orders carry box lines"`.

---

### Task 7: Assemble shopping inputs

**Files:**
- Create: `src/features/shopping/build-orders.ts`, `src/features/shopping/use-shopping-data.ts`
- Test: `src/features/shopping/__tests__/build-orders-test.ts`

**Interfaces:**
- Consumes: `ShoppingOrder` (Task 2), row types of `orders`, `orderLines`, `orderLineIngredients`, `orderDecor`, `orderPackaging`.
- Produces:
  - `export interface ShoppingRows { orders: { id: string; status: OrderStatus; dueAt: Date }[]; lines: { id: string; orderId: string }[]; lineIngredients: { orderLineId: string; ingredientId: string; qty: number }[]; decor: { orderId: string; decorId: string | null; qty: number }[]; packaging: { orderId: string; packagingId: string; qty: number }[] }`
  - `export function buildShoppingOrders(rows: ShoppingRows): ShoppingOrder[]`
  - `export interface ShoppingData { loaded: boolean; orders: ShoppingOrder[]; decorSpecs: Map<Id, DecorSpec>; recipeData: RecipeData; packaging: PackagingItem[]; packagingById: Map<Id, PackagingItem> }` and `export function useShoppingData(): ShoppingData` (live queries over the five order tables, `decorItems` via `toDecorSpec`, and `packagingItems` including archived; `loaded` waits for every query's first result and `useRecipeData().loaded`).

- [ ] **Step 1: Write the failing test** `buildShoppingOrders groups lines, copies, decor and boxes per order`: two orders, the first with two lines (one ingredient each) and a decor row, the second with none; expect the first to have two `Map`s, the second `lines: []`. Also `an order with a line that has no copy rows gets an empty map for that line`.
- [ ] **Step 2: Run** `npx jest src/features/shopping`. Expected: FAIL.
- [ ] **Step 3: Implement** `buildShoppingOrders` (pure) and the hook (`useLiveQuery` like `use-order-data.ts`).
- [ ] **Step 4: Run** the same command and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Assemble orders for the shopping summary"`.

---

### Task 8: Ingredient stock in the UI

**Files:**
- Modify: `src/features/ingredients/form-values.ts`, `src/features/ingredients/ingredient-form.tsx`, `src/app/ingredients/index.tsx`, `src/i18n/locales/{en,uk,ro}.ts`
- Test: `src/features/ingredients/__tests__/form-values-test.ts`, `src/features/ingredients/__tests__/ingredient-form-test.tsx`, `e2e/ingredients.spec.ts`

**Interfaces:**
- Produces: `IngredientFormValues.stock: string` (typed in the unit chosen for the package; `''` means not tracked). Schema: empty or a decimal ≥ 0, else `ingredients.errors.stock`. `toIngredientInput` sets `stockQty: null` for `''`, otherwise `toBaseQuantity(value, packUnit).qty`. `toFormValues` converts base stock to the package's displayed unit by dividing by `toBaseQuantity(1, packUnit).qty` and formats with `formatDecimalInput`; new ingredient → `''`.
- New i18n keys: `ingredients.stock` ("At home" / "Є вдома" / "În stoc"), `ingredients.stockHint` (one short line saying it is optional: "Leave empty if you do not track it" / "Залиште порожнім, якщо не ведете облік" / "Lasă gol dacă nu ții evidența"), `ingredients.errors.stock` (same wording as `errors.price` but for an amount: "Enter 0 or more" / "Введіть 0 або більше" / "Introdu 0 sau mai mult"), `ingredients.inStock` with `{{amount}}` ("at home: {{amount}}" / "є вдома: {{amount}}" / "în stoc: {{amount}}").

- [ ] **Step 1: Write the failing tests:**
  - form-values: `an empty stock becomes null`, `stock is converted with the chosen unit` (package unit `kg`, stock `0,4` → `stockQty` 400), `stock 0 is kept as 0`, `a negative stock is invalid`, `toFormValues shows 400 g of a kg package as 0,4`.
  - form component: `the stock field is optional: the form saves without it`.
  - e2e (`ingredients.spec.ts`): `shows the stock in the list` (add flour with "Є вдома" 400 g typed in a g package or equivalent; expect the row to contain `є вдома: 400 г`); `clearing the stock removes it from the row`.
- [ ] **Step 2: Run** `npx jest src/features/ingredients src/i18n`. Expected: FAIL.
- [ ] **Step 3: Implement** the field under the package price (`TextField` with the same unit label as the package tab), the list subtitle (`size · updated`, plus `· inStock` when `stockQty !== null`) and the locale keys.
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit`, `npx expo lint`, `npm run test:e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Add the optional at-home field to ingredients"`.

---

### Task 9: Packaging screens

**Files:**
- Create: `src/features/packaging/form-values.ts`, `src/features/packaging/packaging-form.tsx`, `src/app/packaging/index.tsx`, `src/app/packaging/new.tsx`, `src/app/packaging/[id].tsx`
- Modify: `src/app/(tabs)/more.tsx`, `src/i18n/locales/{en,uk,ro}.ts`, `e2e/fixtures.ts`
- Test: `src/features/packaging/__tests__/form-values-test.ts`, `src/features/packaging/__tests__/packaging-form-test.tsx`, new `e2e/packaging.spec.ts`

**Interfaces:**
- Consumes: Task 4 service. Mirror `src/features/decor/*` and `src/app/decor/*` (list with In use / Archive control, add, edit, archive with `ConfirmSheet`, restore).
- Produces: `PackagingFormValues { name: string; unitCost: string; stock: string }` (`stock` `''` = not tracked, integer otherwise); `packagingFormSchema` (errors `packaging.errors.name`, `.cost`, `.stock`); `toPackagingInput(values): PackagingInput`; `toPackagingFormValues(item: PackagingItem | undefined, language): PackagingFormValues`.
- i18n: `more.packaging`, and a `packaging` block with `title`, `new`, `edit`, `name`, `namePlaceholder` (e.g. "Cake box 20x20"), `cost`, `stock`, `stockHint`, `active`, `archived`, `empty`, `emptyArchived`, `archiveTitle`, `archiveMessage`, `inStock` (`{{n}} in stock`), `errors.{name,cost,stock}`. Ukrainian title is "Упаковка", Romanian "Ambalaj".
- Fixtures: `openPackaging(page)` (More → Упаковка) and `addPackaging(page, { name, price, stock? })` in `e2e/fixtures.ts`.

- [ ] **Step 1: Write the failing tests:** form-values (`an empty stock becomes null`, `a fractional stock is invalid`, `price is required`, `trims the name`); form component (`submits the typed values`); e2e `packaging.spec.ts`: `starts empty`, `adds a box with a price and stock` (row shows the name, price and `5 в наявності`-style stock text from `packaging.inStock`), `edits a box`, `archives and restores a box`, `More lists Упаковка`.
- [ ] **Step 2: Run** `npx jest src/features/packaging src/i18n`. Expected: FAIL.
- [ ] **Step 3: Implement** the files and the More entry (`Decor` stops being the last row; `Packaging` is).
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit`, `npx expo lint`, `npm run test:e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Add the packaging list"`.

---

### Task 10: Pick boxes in the order form and show them on the card

**Files:**
- Modify: `src/features/orders/form-values.ts`, `src/features/orders/order-form.tsx`, `src/features/orders/order-card.tsx`, `src/features/orders/use-order-data.ts`, `src/i18n/locales/{en,uk,ro}.ts`, `e2e/orders.spec.ts`
- Test: `src/features/orders/__tests__/form-values-test.ts`, `order-form-test.tsx`, `order-card-test.tsx`

**Interfaces:**
- Consumes: Task 6 (`OrderDetails.packaging`, `OrderInput.packaging`), Task 4 (`PackagingItem`).
- Produces: `OrderPackagingFormValue { packagingId: Id; name: string; qty: string; unitCost: string }`; `OrderFormValues.packaging: OrderPackagingFormValue[]` (default `[]`); `OrderData.packaging: PackagingItem[]` in `useOrderData`. Rules: `suggestedPrice` and `estimateOrder` count `Σ qty × unitCost` of boxes (estimate passes them as `boxes`); schema: `qty` > 0 (`orders.errors.amount`), `unitCost` ≥ 0 (`orders.errors.price`); `toOrderInput` maps to `{ packagingId, qty, unitCost }`; `toOrderFormValues` maps back (`name` from the order).
- UI: a "Boxes" section after decor (`Section` with an Add button opening a `PickerModal` of active packaging items, subtitle = price) and a row per box: its name (read-only), quantity (`×`), price of one in the currency (editable, copied from the item when added, default quantity `1`), and a remove button. The existing manual field keeps its form key `packagingCost` but its label becomes "Other packaging": change the values of `orders.packaging` to "Other packaging" / "Інша упаковка" / "Alt ambalaj"; new keys `orders.boxes` ("Boxes" / "Коробки" / "Cutii"), `orders.pickBox` ("Choose a box" / "Оберіть коробку" / "Alege o cutie"), `orders.boxQty` ("Quantity" / "Кількість" / "Cantitate"), `orders.boxCost` ("Price of one" / "Ціна 1 шт" / "Preț bucată"), `orders.noBoxes` shown in the picker when the list is empty ("Add a box in More → Packaging" and its translations). On the order card, every box line shows as `name ×qty` with `qty × unitCost` in the composition list, followed by the "Other packaging" line when it is above 0.

- [ ] **Step 1: Write the failing tests:**
  - form-values: `suggestedPrice includes boxes` (lines 10000 + box 2 × 1200 → 12400), `estimateOrder counts boxes in the direct cost`, `a box with quantity 0 is invalid`, `toOrderInput maps boxes without the name`, `toOrderFormValues restores boxes with their saved name and price`.
  - order-form component: `choosing a box adds a row with the box price and quantity 1`; `the picker offers only active boxes`.
  - order-card: `lists the boxes in the composition`.
  - e2e (`orders.spec.ts`): change `getByLabel('Пакування')` to `getByLabel('Інша упаковка')`; add `an order with a box: the price suggestion includes the box and the card lists it` (seed a box "Коробка 20×20" at 12 via `addPackaging`, then create an order and pick it; check that the suggested price and the card row show it) and `saved box price stays after the box price changes`.
- [ ] **Step 2: Run** `npx jest src/features/orders src/i18n`. Expected: FAIL.
- [ ] **Step 3: Implement** the form values, the section and row components (follow `DecorRow` and its picker wiring), the card lines and the locale keys.
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit`, `npx expo lint`, `npm run test:e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Pick boxes in orders"`.

---

### Task 11: The Shopping screen

**Files:**
- Create: `src/features/shopping/shopping-view.tsx`
- Modify: `src/app/(tabs)/shopping.tsx` (render `ShoppingView`; `ComingSoon` stays for other screens that still use it), `src/i18n/locales/{en,uk,ro}.ts`, `e2e/fixtures.ts`
- Test: `src/features/shopping/__tests__/shopping-view-test.tsx`, new `e2e/shopping.spec.ts`

**Interfaces:**
- Consumes: `useShoppingData` (Task 7), `shoppingTotals`, `needRow`, `thisWeek`, `nextWeek`, `isValidPeriod` (Task 2), `toDisplayQuantity`, `formatDecimalInput`, `SegmentedControl`, `DateField`, `ListItem`, `Card`, `EmptyState`.
- Produces: `export function ShoppingView(): JSX.Element`. State: `mode: 'week' | 'next' | 'custom'` (default `'week'`) and, for custom, `from` / `to` dates (initial value this week's Monday and Sunday). The period chips are a `SegmentedControl` with the labels `shopping.week`, `shopping.nextWeek`, `shopping.custom`; custom shows two `DateField`s ("From", "To"). Below: `shopping.orders` ("Orders: {{n}}"), an "Ingredients" `Card` and a "Packaging" `Card`, each row sorted by name (`useNameSorter`) in a `ListItem`: without stock, `title` = name and `value` = the quantity in the larger unit (`900 г`, `2,4 кг`, `18 шт`); with stock, `subtitle` = `need X · have Y` and `value` = `buy Z` or `enough`. Boxes are `pcs`. Empty period → `EmptyState` with `shopping.empty`; invalid custom period → the hint `shopping.invalidPeriod` instead of lists. A section with no rows is not rendered.
- i18n block `shopping`: `week` "This week" / "Цей тиждень" / "Săptămâna aceasta", `nextWeek` "Next week" / "Наступний тиждень" / "Săptămâna viitoare", `custom` "Custom dates" / "Свої дати" / "Alte date", `from` "From" / "З" / "De la", `to` "To" / "По" / "Până la", `orders` "Orders: {{n}}" / "Замовлень: {{n}}" / "Comenzi: {{n}}", `ingredients` "Ingredients" / "Інгредієнти" / "Ingrediente", `packaging` "Packaging" / "Упаковка" / "Ambalaj", `empty` "No orders in this period" / "Немає замовлень за цей період" / "Nicio comandă în această perioadă", `invalidPeriod` "The end date is before the start date" / "Кінцева дата раніше за початкову" / "Data de sfârșit e înaintea celei de început", `need` "need {{amount}}" / "потрібно {{amount}}" / "necesar {{amount}}", `have` "have {{amount}}" / "є {{amount}}" / "ai {{amount}}", `buy` "buy {{amount}}" / "докупити {{amount}}" / "de cumpărat {{amount}}", `enough` "enough" / "вистачає" / "ajunge".
- Fixtures: `openShopping(page)` clicks the Закупівлі tab.

- [ ] **Step 1: Write the failing tests:**
  - `shopping-view-test.tsx` (mock `useShoppingData` with fixed data and fake time): `shows totals of counted orders for this week`; `leaves out a done order`; `shows need, have and buy for an ingredient with stock and a plain total without`; `shows "enough" when stock covers the need`; `switches to next week`; `shows the invalid-period hint when From is after To`; `shows the empty state when nothing is due`; `lists boxes with stock`; `an archived ingredient used by an order still shows`.
  - e2e `shopping.spec.ts`: `starts with an empty hint`; `sums two orders of the same week` (seed ingredient flour, recipe, assortment item, and two orders due today so the totals add up; expect one flour row with the sum); `an ingredient with stock shows what is left to buy`; `a box in an order appears under Packaging`; `custom dates exclude an order outside them`; `a done order is not counted`. Use the existing `fixtures.ts` helpers (`addIngredient`, `addRecipe`, assortment and order helpers) to seed; add what is missing there, not in the spec.
- [ ] **Step 2: Run** `npx jest src/features/shopping src/i18n`. Expected: FAIL.
- [ ] **Step 3: Implement** `ShoppingView` and wire the tab.
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit`, `npx expo lint`, `npm run test:e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Add the shopping summary screen"`.

---

### Task 12: Final check and documentation

**Files:**
- Modify: `PLAN.md` (nothing to change if the work matches; adjust only if a decision changed), `.maestro/smoke.yaml`

- [ ] **Step 1: Run the whole check:** `npm test`, `npx tsc --noEmit`, `npx expo lint`, `npm run test:e2e`. Expected: all pass, no console problems in e2e.
- [ ] **Step 2: Extend the Maestro smoke flow** with `- tapOn: Shopping` and `- assertVisible: This week` after the Assortment step; keep the rest. (Running Maestro needs the emulator build from `D:\d`, see the notes in the conversation; it is optional for this plan.)
- [ ] **Step 3: Review the spec's "Non-goals" list against the diff:** no code path decreases stock; no screen other than Shopping reads stock for any decision.
- [ ] **Step 4: Commit** `git commit -m "Finish the shopping summary: smoke flow and checks"`.
