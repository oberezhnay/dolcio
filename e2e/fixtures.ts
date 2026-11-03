import { test as base, expect, type Locator, type Page } from '@playwright/test';

/** Console messages that are expected and not a sign of a bug. */
const KNOWN_WARNINGS = [
  // Drizzle's expo-sqlite driver is synchronous; on web every query goes through the worker.
  'Using synchronous SQLite operations',
];

interface Fixtures {
  /** The app, opened and ready (database open, first screen rendered). */
  app: Page;
}

/**
 * Fails the test on any page error or unexpected console error/warning,
 * so regressions like "Sync operation timeout" are caught even when the UI looks fine.
 */
export const test = base.extend<Fixtures>({
  app: async ({ page }, use, testInfo) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(`[pageerror] ${error.message}`));
    page.on('console', (message) => {
      const type = message.type();
      if (type !== 'error' && type !== 'warning') return;
      if (KNOWN_WARNINGS.some((known) => message.text().includes(known))) return;
      problems.push(`[console.${type}] ${message.text().split('\n')[0]}`);
    });

    await page.goto('/');
    await expect(page.getByRole('tab').first()).toBeVisible({ timeout: 60_000 });

    await use(page);

    if (problems.length > 0) {
      await testInfo.attach('console problems', { body: problems.join('\n') });
    }
    expect(problems, 'no page errors or unexpected console messages').toEqual([]);
  },
});

export { expect };

/**
 * Exact text match, first visible occurrence. Screens lower in the navigation
 * stack stay in the DOM, hidden, so a plain first() can pick one of them.
 */
export function text(page: Page, value: string): Locator {
  return page.getByText(value, { exact: true }).filter({ visible: true }).first();
}

/** True when a single-line label is cut off with an ellipsis. */
export async function isTruncated(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
}

/** Background color of the current screen, as "rgb(r, g, b)". */
export async function screenBackground(page: Page): Promise<string> {
  return page
    .getByTestId('screen')
    .last()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
}

/** Goes to the tab bar from wherever the test is (a pushed screen has no tab bar). */
async function toTabs(page: Page): Promise<void> {
  if (!(await page.getByRole('tab', { name: 'Більше' }).isVisible())) {
    await page.goto('/');
  }
}

/** Opens Більше → Інгредієнти. */
export async function openIngredients(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Більше' }).click();
  await text(page, 'Інгредієнти').click();
  await expect(page.getByRole('tab', { name: 'Активні' })).toBeVisible();
}

export interface IngredientData {
  name: string;
  amount: string;
  unit: 'г' | 'кг' | 'мл' | 'л' | 'шт';
  price: string;
  /** "Є вдома", typed in the package unit */
  stock?: string;
}

/** Adds an ingredient from the ingredients list and returns to the list. */
export async function addIngredient(page: Page, data: IngredientData): Promise<void> {
  await page.getByRole('button', { name: '+ Додати' }).first().click();
  await page.getByLabel('Назва').fill(data.name);
  await page.getByLabel('Розмір упаковки').fill(data.amount);
  await page.getByRole('tab', { name: data.unit, exact: true }).click();
  await page.getByLabel('Ціна упаковки').fill(data.price);
  if (data.stock !== undefined) await page.getByLabel('Є вдома').fill(data.stock);
  await page.getByRole('button', { name: 'Зберегти' }).click();
  await expect(ingredientRow(page, data.name)).toBeVisible();
}

/** Opens Більше → Налаштування. */
export async function openSettings(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Більше' }).click();
  await text(page, 'Налаштування').click();
  await expect(page.getByRole('radio').first()).toBeVisible();
}

/** Opens Більше → Резервна копія. */
export async function openBackup(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Більше' }).click();
  await text(page, 'Резервна копія').click();
  await expect(page.getByRole('button', { name: 'Зберегти копію' })).toBeVisible();
}

/** Opens Більше → Прибуток. */
export async function openProfit(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Більше' }).click();
  await text(page, 'Прибуток').click();
  await expect(page.getByTestId('profit-card')).toBeVisible();
}

/** Opens Більше → Декор. */
export async function openDecor(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Більше' }).click();
  await text(page, 'Декор').click();
  await expect(page.getByRole('tab', { name: 'Активні' })).toBeVisible();
}

/** Opens Більше → Упаковка. */
export async function openPackaging(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Більше' }).click();
  await text(page, 'Упаковка').click();
  await expect(page.getByRole('tab', { name: 'Активні' })).toBeVisible();
}

export interface PackagingData {
  name: string;
  price: string;
  stock?: string;
}

/** Adds a packaging item from the packaging list and returns to the list. */
export async function addPackaging(page: Page, data: PackagingData): Promise<void> {
  await page.getByRole('button', { name: '+ Додати' }).first().click();
  await page.getByLabel('Назва').fill(data.name);
  await page.getByLabel('Ціна 1 шт').fill(data.price);
  if (data.stock !== undefined) await page.getByLabel('Є в наявності').fill(data.stock);
  await page.getByRole('button', { name: 'Зберегти' }).click();
  await expect(ingredientRow(page, data.name)).toBeVisible();
}

/** Opens the Асортимент tab. */
export async function openAssortment(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Асортимент' }).click();
  await expect(page.getByRole('tab', { name: 'Активні' })).toBeVisible();
}

/** Opens Більше → Рецепти. */
export async function openRecipes(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Більше' }).click();
  await text(page, 'Рецепти').click();
  await expect(page.getByRole('tab', { name: 'Активні' })).toBeVisible();
}

export interface RecipeData {
  name: string;
  yield: string;
  unit: 'г' | 'кг' | 'шт';
  lines: { from: 'Інгредієнти' | 'Напівфабрикати'; name: string; qty: string }[];
}

/** Fills the recipe form (already open) without saving. */
export async function fillRecipe(page: Page, data: RecipeData): Promise<void> {
  await page.getByLabel('Назва').fill(data.name);
  await page.getByLabel('Вихід').fill(data.yield);
  await page.getByRole('tab', { name: data.unit, exact: true }).click();
  for (const line of data.lines) {
    await page.getByRole('button', { name: '+ Додати рядок' }).click();
    await page.getByRole('tab', { name: line.from }).click();
    await ingredientRow(page, line.name).click();
    await page.getByLabel(line.name, { exact: true }).fill(line.qty);
  }
}

/** Adds a recipe from the recipes list and returns to the list. */
export async function addRecipe(page: Page, data: RecipeData): Promise<void> {
  await page.getByRole('button', { name: '+ Додати' }).first().click();
  await fillRecipe(page, data);
  await page.getByRole('button', { name: 'Зберегти' }).click();
  await expect(ingredientRow(page, data.name)).toBeVisible();
}

/**
 * Flour 10 RON/kg; honey cake recipe: 500 g flour per kg (5,00 RON);
 * "Торт «Медовик»" sold by kg at 180 RON; a bought topper at 25 RON.
 */
export async function seedOrderBasics(app: Page, options: { flourStock?: string } = {}) {
  await openIngredients(app);
  await addIngredient(app, {
    name: 'Борошно',
    amount: '1',
    unit: 'кг',
    price: '10',
    stock: options.flourStock,
  });
  await openRecipes(app);
  await addRecipe(app, {
    name: 'Медовик',
    yield: '1',
    unit: 'кг',
    lines: [{ from: 'Інгредієнти', name: 'Борошно', qty: '500' }],
  });
  await openAssortment(app);
  await app.getByRole('button', { name: '+ Додати' }).first().click();
  await app.getByLabel('Назва').fill('Торт «Медовик»');
  await app.getByRole('button', { name: /^Рецепт:/ }).click();
  await ingredientRow(app, 'Медовик').click();
  await app.getByLabel('Ціна за кг').fill('180');
  await app.getByRole('button', { name: 'Зберегти' }).click();
  await openDecor(app);
  await app.getByRole('button', { name: '+ Додати' }).first().click();
  await app.getByLabel('Назва').fill('Топер');
  await app.getByRole('tab', { name: 'Куплений' }).click();
  await app.getByLabel('Вартість 1 шт').fill('25');
  await app.getByRole('button', { name: 'Зберегти' }).click();
  await expect(ingredientRow(app, 'Топер')).toBeVisible();
}

/** Opens the Закупівлі tab. */
export async function openShopping(page: Page): Promise<void> {
  await toTabs(page);
  await page.getByRole('tab', { name: 'Закупівлі' }).click();
  await expect(page.getByRole('tab', { name: 'Цей тиждень' })).toBeVisible();
}

export interface OrderData {
  client: string;
  /** today, or the 8th of next month (outside this week) */
  due: 'today' | 'next month';
  /** kilograms of the honey cake: 1 or 2 (steps of 0,5 from 1) */
  kg?: 1 | 2;
  /** a box picked from the packaging list */
  box?: string;
}

/** Adds an order from the Замовлення tab (needs seedOrderBasics) and stays on its card. */
export async function addOrder(page: Page, data: OrderData): Promise<void> {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Замовлення' }).click();
  await expect(page.getByRole('tab', { name: 'Активні' })).toBeVisible();
  await page.getByRole('button', { name: '+ Додати' }).first().click();
  await page.getByLabel('Ім’я').fill(data.client);
  await page.getByRole('button', { name: /^Дата видачі:/ }).click();
  if (data.due === 'next month') {
    await page.getByRole('button', { name: 'Наступний місяць' }).click();
    await page.getByRole('button', { name: /^8 / }).first().click();
  } else {
    await page.getByRole('button', { name: new RegExp(`^${new Date().getDate()} `) }).first().click();
  }
  await page.getByLabel('Час', { exact: true }).fill('14:00');

  await page.getByRole('button', { name: '+ Додати' }).first().click();
  await ingredientRow(page, 'Торт «Медовик»').click();
  if (data.kg === 2) {
    // 1 kg → 2 kg in steps of 0,5
    const more = page.getByRole('button', { name: 'Більше: Кількість: Торт «Медовик»' });
    await more.click();
    await more.click();
  }
  if (data.box) {
    await page.getByRole('button', { name: '+ Додати' }).nth(2).click();
    await ingredientRow(page, data.box).click();
  }
  await page.getByRole('button', { name: 'Зберегти' }).click();
  await expect(text(page, data.client)).toBeVisible();
}

/** A pressable list row whose accessible name starts with `name`. */
export function ingredientRow(page: Page, name: string): Locator {
  return page.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
