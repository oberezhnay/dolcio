# Profit report: design

Build step 14 of `PLAN.md` (Stage 3). Decisions below were agreed with the product owner unless marked **(my call)**.

## Intent

At the end of a month the confectioner wants to see how the month went: how much she earned in total and on each order. Profit per order already exists in the order card; this screen adds the monthly view over it.

## Goals

- One screen answers "what was my profit in October?" and "which orders earned or lost money?".
- The numbers match the order card exactly: the same profit and margin rules, no second calculation.
- Works offline on local data, in uk / en / ro, light and dark.

## Non-goals

- No export to a spreadsheet. It moves to the Backlog (after release), for the day someone needs to hand the numbers on.
- No periods other than a calendar month, no year view, no charts, no comparison between months.
- No new data and no new tables: the report only reads orders.
- No markup. Prices come from the price list; utilities and fuel for shopping trips are monthly overhead lines (recorded in `PLAN.md`, Resolved).

## Anti-goals

- The screen must never show a figure that differs from the order card for the same order.
- An unclosed month must not look final.

## The screen: More → Profit

Mockup agreed with the owner: variant 2 (profit card with a column of indicators).

- **Month switch.** `‹ Month Year ›` at the top. Opens on the current month. Months with no orders show the empty state, not an error. The choice is not persisted **(my call)**.
- **Which orders count.** Orders with status `done` whose pickup date (`due_at`) falls in the month. `cancelled`, `pending`, `confirmed` and `in_progress` are left out.
- **Not-closed banner.** If the month's overhead is not closed (see the overhead screen, "Close the month"), a banner above the card says "Month is not closed, the figures are preliminary" with a button "Close the month". The button goes to the overhead screen for that month **(my call: it opens the existing screen rather than closing in place, because closing freezes numbers and she should see the overhead first)**. A closed month shows no banner, and neither does a month without done orders. A month with no overhead saved counts as not closed **(my call)**.
- **Profit card.** The month's profit is the large figure, red when negative. Below it, one row each, label left and value right, in this order: Margin, Revenue, Cost, Overhead, Done (count of orders).
  - Revenue = sum of order prices. Cost = sum of direct cost + overhead share. Overhead = sum of the overhead shares of the counted orders. Profit = revenue − cost.
  - Margin = profit / revenue, whole percent, same rounding as the order card. No revenue: show "–" **(my call)**.
- **Order list.** One row per counted order, sorted by pickup date, oldest first **(my call)**: client and date on the left; price, profit and margin on the right. A loss is shown in the danger color with a minus sign. A row opens the order card.
- **Empty state.** No done orders in the month: "No done orders this month."

## Rules inherited from existing behavior (do not change)

- Order profit comes from `orderTotals` in `src/domain/profit.ts`: cost = direct cost + overhead share, profit = price − cost. The report sums those results.
- Direct cost of a done order is frozen. The overhead share is frozen only when the month is closed; until then it can change when overhead lines or orders change. That is why the banner exists.

## Answers to the builder check

- **Which month an order belongs to.** Its pickup date, `orders.due_at` (a timestamp), cut at local month boundaries with the existing `monthStart` / `MonthKey` helpers in `src/domain/month.ts`, exactly as `recomputeMonthOverhead` does. The report uses the same boundaries, so an order is in the same month for overhead and for the report.
- **Where the overhead share comes from.** The stored `orders.overhead_share` column (kept up to date by `recomputeMonthOverhead`, frozen when the month is closed). The report reads it and never recomputes it. A month without saved overhead has share 0 on every order.
- **Overhead row is the sum of the counted orders' shares (my call).** The monthly overhead is split over all active orders of the month, so with unfinished orders the done orders carry only part of it, and the Overhead row can be lower than the total she typed on the overhead screen. That gap is accepted: it keeps Profit = Revenue − Cost true on screen, and it closes by itself once the month's orders are done. The banner covers the unclosed case.
- **Leaving `done`.** An order that goes back to work drops out of the report (it is no longer `done`); the report always reflects current statuses. No special handling.

## Code layout (builder's call within these bounds)

- A pure function in `src/domain` that takes the month's done orders and returns the totals and the per-order figures, fully unit-tested (boundaries of the month, a loss, zero revenue, empty month).
- A hook that reads orders with their month's closed status; the screen under `src/app` and its components under `src/features`.
- Strings in `uk`, `en`, `ro`; `en` stays the source of keys. A More-tab entry replaces the planned "Profit (stage 3)" slot.

## Testing

- Unit tests for the pure function (rules above).
- A Playwright e2e: create orders, mark some done, open Profit, check the totals, a loss row, the banner before closing the month and its absence after, and the empty month. Run with `npm run test:e2e`.

## Left to the builder

- Exact styling (reuse the Plum tokens and the existing card and list components), the date formatting of rows, accessibility labels.
