# Profit report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A More → Profit screen showing, for one calendar month, the profit of the done orders and the profit of each of them.

**Architecture:** A pure function in `src/domain` sums the done orders of a month from their stored figures (price, direct cost, overhead share) using the existing `orderTotals`. A live-query hook feeds it; a view renders the month switch, the not-closed banner, the profit card and the order list. No schema change.

**Tech Stack:** Expo SDK 58, Expo Router, Drizzle + expo-sqlite (`useLiveQuery`), i18next (uk/en/ro), Jest + Testing Library, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-11-03-profit-report-design.md` (read it, including "Answers to the builder check").

## Global Constraints

- Read `AGENTS.md` first. Money is whole minor units; the screen formats with `useFormat().money`.
- No export, no periods other than a calendar month, no new tables or columns, no markup.
- The report only reads stored `orders.price`, `orders.direct_cost`, `orders.overhead_share`; it never recomputes cost or overhead.
- Profit uses `orderTotals` from `src/domain/profit.ts`; margin uses one shared helper that the order card also uses (same rounding: whole percent, `null` when price is 0).
- Month boundaries: local time, `monthStart` / `shiftMonth` / `monthKey` from `src/domain/month.ts`, orders matched by `due_at`, `>= monthStart(m)` and `< monthStart(m+1)`.
- Only `status = 'done'` counts.
- Strings in `uk`, `en`, `ro`; `en` is the source of keys; the locales parity test must pass.
- Standing rule: after every task run `npx tsc --noEmit`, `npx expo lint`, `npm test`; the e2e task also runs `npm run test:e2e` (cold Expo web start may time out once at 240 s; rerun).
- Do not commit anything but the task's own files. Never push.

## Review Focus

1. An order due at 00:00 on the 1st and one due at 23:59 on the last day belong to the right month; the neighbouring month's orders do not leak in.
2. Cancelled, pending, confirmed and in-progress orders are left out, even when they have prices and overhead shares.
3. A month with no revenue (empty, or only free orders): margin shows "–", never `NaN` or `Infinity`; the empty state shows when there are no done orders.
4. A loss: negative profit and negative margin render in the danger color with a real minus sign, in the card and in the row.
5. The banner: shown when the month is not closed or has no saved overhead; hidden when closed; its button opens the overhead screen for that month (`/overhead?month=YYYY-MM`); the card's figures equal the order card's for the same order.

---

### Task 1: Pure profit report

**Files:**
- Modify: `src/domain/profit.ts` (add `marginPercent`, `profitReport` and types), `src/domain/index.ts` (export if it re-exports profit)
- Modify: `src/features/orders/order-card.tsx:54` (use `marginPercent`)
- Test: `src/domain/__tests__/profit-test.ts`

**Interfaces:**
- Consumes: `orderTotals`, `MonthKey`, `monthStart`, `shiftMonth` from `src/domain/month.ts`.
- Produces:
  ```ts
  export function marginPercent(profit: number, price: number): number | null; // Math.round(profit/price*100); null when price <= 0

  export interface ProfitOrder {
    id: string; clientName: string; status: OrderStatus; dueAt: Date;
    price: number; directCost: number; overheadShare: number;
  }
  export interface ProfitRow {
    id: string; clientName: string; dueAt: Date;
    price: number; profit: number; margin: number | null;
  }
  export interface ProfitReport {
    count: number; revenue: number; cost: number; overhead: number;
    profit: number; margin: number | null; rows: ProfitRow[]; // rows sorted by dueAt ascending
  }
  export function profitReport(month: MonthKey, orders: readonly ProfitOrder[]): ProfitReport;
  ```
  `cost` = Σ(directCost + overheadShare); `overhead` = Σ overheadShare; `profit` = revenue − cost; `margin` = `marginPercent(profit, revenue)`.

- [ ] **Step 1: Write failing tests** in `profit-test.ts` (names, with these assertions):
  - `marginPercent` rounds 38.4 → 38, returns `null` for price 0, keeps the sign for a loss (−80 of 900 → −9).
  - `profitReport` sums two done orders in the month: revenue, cost, overhead, profit, margin, count, and that `profit === revenue − cost`.
  - leaves out `cancelled`, `pending`, `confirmed`, `in_progress` orders in the same month.
  - month boundaries: due `new Date(2026, 10, 1, 0, 0)` and `new Date(2026, 10, 30, 23, 59)` are in November 2026; `new Date(2026, 9, 31, 23, 59)` and `new Date(2026, 11, 1, 0, 0)` are out.
  - a loss row has negative `profit` and negative `margin`; month with only free orders (price 0) has `margin === null`.
  - empty input gives zeros, `margin === null`, `rows === []`.
  - rows are sorted by `dueAt` ascending regardless of input order.
- [ ] **Step 2: Run** `npx jest src/domain/__tests__/profit-test.ts`; expect FAIL (functions not defined).
- [ ] **Step 3: Implement** `marginPercent` and `profitReport` in `src/domain/profit.ts` as specified; replace the inline margin expression in `order-card.tsx` with `marginPercent(totals.profit, order.price)`.
- [ ] **Step 4: Run** the profit tests and `src/features/orders/__tests__/order-card-test.tsx`; expect PASS.
- [ ] **Step 5: Commit** `git commit -m "Add the monthly profit report calculation"`.

---

### Task 2: Profit view, data hook and strings

**Files:**
- Create: `src/features/profit/use-profit-data.ts`, `src/features/profit/profit-view.tsx`
- Modify: `src/i18n/locales/en.ts`, `uk.ts`, `ro.ts` (new `profit.*` keys, `more.profit`)
- Test: `src/features/profit/__tests__/profit-view-test.tsx`

**Interfaces:**
- Consumes: `profitReport`, `ProfitOrder`, `ProfitReport` (Task 1); `useLiveQuery` and `db` as in `src/features/shopping/use-shopping-data.ts`; `overheadMonths` table (`closedAt`); `useFormat` (`money`, `month`, `dayMonth`); `monthKey`, `monthStart`, `shiftMonth`; UI parts used by `src/app/overhead.tsx` (`IconButton`, `AppText`) and `Card`, `ListItem`, `EmptyState`, `Screen` from `@/components/ui`; `common.prevMonth` / `common.nextMonth` labels.
- Produces:
  ```ts
  // use-profit-data.ts
  export interface ProfitData { loaded: boolean; orders: ProfitOrder[]; closedMonths: ReadonlySet<MonthKey>; }
  export function useProfitData(): ProfitData; // live: all orders (id, clientName, status, dueAt, price, directCost, overheadShare) + months whose overheadMonths.closedAt is set
  // profit-view.tsx
  export function ProfitView(props: { onOpenOrder: (id: string) => void; onOpenOverhead: (month: MonthKey) => void }): JSX.Element;
  ```
  Keys: `profit.title` "Profit", `profit.summary` "Profit", `profit.margin`, `profit.revenue`, `profit.cost`, `profit.overhead`, `profit.done` ("Done"), `profit.notClosed` ("Month is not closed, the figures are preliminary"), `profit.closeMonth` ("Close the month"), `profit.empty` ("No done orders this month"), `profit.price` if needed; `more.profit` "Profit". Ukrainian: Прибуток, Маржа, Виручка, Собівартість, Накладні, Виконано, «Місяць не закрито, цифри попередні», «Закрити місяць», «У цьому місяці немає виконаних замовлень». Romanian: translate sensibly (Profit, Marjă, Venit, Cost, Cheltuieli generale, Finalizate, ...).

- [ ] **Step 1: Write failing view tests** (mock `useProfitData` the way `shopping-view-test.tsx` does, fixed clock via `jest.useFakeTimers().setSystemTime`; inspect that test for the render helper `renderWithSettings`):
  - opens on the current month; shows the month title; tapping `‹` / `›` (labels `common.prevMonth` / `nextMonth`) changes the month and the figures.
  - card shows the five rows in this order: Margin, Revenue, Cost, Overhead, Done, with the formatted values for two done orders; profit figure shown large.
  - a done order of another month and a `cancelled` order of this month are not in the list or sums.
  - rows show client, date, price, profit and margin; tapping a row calls `onOpenOrder(id)`.
  - loss row shows a minus sign and the danger color; zero-revenue month shows "–" for margin.
  - empty month shows `profit.empty` and no list.
  - banner with button shown when the month is not in `closedMonths`; absent when it is; the button calls `onOpenOverhead(month)`.
  - renders nothing until `loaded`.
- [ ] **Step 2: Run** `npx jest src/features/profit`; expect FAIL.
- [ ] **Step 3: Implement** the hook (live queries over `orders` and `overheadMonths`, `loaded` gate like the shopping hook), the view (month state in `useState`, starts on `monthKey(new Date())`, pure `profitReport(month, orders)` through `useMemo`, layout per the mockup in the spec: nav row, banner, profit card with the column of five rows, order list; negative profit in the `danger` color, positive `success`, same color tokens as `order-card.tsx`), and the strings in all three locales.
- [ ] **Step 4: Run** `npx jest src/features/profit src/i18n` (locales parity), `npx tsc --noEmit`, `npx expo lint`; expect PASS/clean.
- [ ] **Step 5: Commit** `git commit -m "Add the profit view"`.

---

### Task 3: Route, More entry, e2e and docs

**Files:**
- Create: `src/app/profit.tsx` (screen; `Stack.Screen` title `profit.title`; wires `ProfitView` to `router.push({ pathname: '/orders/[id]', params: { id } })` and `router.push({ pathname: '/overhead', params: { month } })`)
- Modify: `src/app/(tabs)/more.tsx` (add `ListItem` `more.profit` → `/profit` in the second card, before Overhead), `src/app/_layout.tsx` only if routes are listed there, `PLAN.md` (step 14 done note; screens section: Profit under More), `e2e/fixtures.ts` (helper `openProfit`)
- Test: `e2e/profit.spec.ts`

**Interfaces:**
- Consumes: `ProfitView` (Task 2); e2e helpers `seedOrderBasics`, `addOrder`, and the way `e2e/orders.spec.ts` marks an order done and `e2e/overhead.spec.ts` saves/closes a month (read both first).
- Produces: `openProfit(page: Page): Promise<void>` in `e2e/fixtures.ts` (More → Profit).

- [ ] **Step 1: Write the e2e** `profit.spec.ts`:
  - empty: open Profit → "No done orders this month".
  - create two orders this month and mark both done (one priced above its cost, one below); open Profit; check the profit figure and the five rows' values and both order rows (one with a minus sign for the loss).
  - an order left `confirmed` does not change the sums.
  - banner "Month is not closed" is visible; its button opens the overhead screen; after saving overhead and closing the month there, return to Profit: banner gone.
  - tapping an order row opens its card.
- [ ] **Step 2: Implement** the route, More entry and `openProfit`; update `PLAN.md`.
- [ ] **Step 3: Run** `npm run test:e2e` (all specs), `npm test`, `npx tsc --noEmit`, `npx expo lint`; expect all green.
- [ ] **Step 4: Commit** `git commit -m "Add the profit screen route, e2e and plan notes"`.
