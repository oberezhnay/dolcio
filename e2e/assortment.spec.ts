import type { Page } from '@playwright/test';

import {
  addIngredient,
  addRecipe,
  expect,
  ingredientRow as row,
  openAssortment,
  openIngredients,
  openRecipes,
  test,
  text,
} from './fixtures';

/** Flour 4,50 RON/kg, eggs 15 RON/10; sponge 1 kg = 10,35 RON; cupcakes 12 pcs = 1,35 RON. */
async function seed(app: Page) {
  await openIngredients(app);
  await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50' });
  await addIngredient(app, { name: 'Яйця', amount: '10', unit: 'шт', price: '15' });
  await openRecipes(app);
  await addRecipe(app, {
    name: 'Бісквіт',
    yield: '1',
    unit: 'кг',
    lines: [
      { from: 'Інгредієнти', name: 'Борошно', qty: '300' },
      { from: 'Інгредієнти', name: 'Яйця', qty: '6' },
    ],
  });
  await addRecipe(app, {
    name: 'Капкейки ванільні',
    yield: '12',
    unit: 'шт',
    lines: [{ from: 'Інгредієнти', name: 'Борошно', qty: '300' }],
  });
}

async function startItem(app: Page, name: string, recipe: string) {
  await openAssortment(app);
  await app.getByRole('button', { name: '+ Додати' }).first().click();
  await app.getByLabel('Назва').fill(name);
  await app.getByRole('button', { name: /^Рецепт:/ }).click();
  await row(app, recipe).click();
}

test.describe('assortment', () => {
  test('asks for a recipe first when there are none', async ({ app }) => {
    await openAssortment(app);

    await expect(text(app, 'Спершу створіть рецепт')).toBeVisible();
  });

  test('item sold by kg: live cost, profit, scaling, save', async ({ app }) => {
    await seed(app);
    await startItem(app, 'Торт бісквітний', 'Бісквіт');
    await app.getByLabel('Ціна за кг').fill('120');

    await expect(app.getByText(/^109,65\sRON$/)).toBeVisible(); // 120 − 10,35
    await expect(text(app, 'маржа 91%')).toBeVisible();

    await app.getByLabel('Кількість').fill('2,5');
    await expect(text(app, '750 г')).toBeVisible(); // flour 300 g × 2,5
    await expect(text(app, '15 шт')).toBeVisible(); // eggs 6 × 2,5
    await expect(app.getByText(/^25,88\sRON$/)).toBeVisible(); // 25,875 → 25,88

    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(row(app, 'Торт бісквітний')).toContainText(/За кг · собівартість 10,35\sRON/);
    await expect(row(app, 'Торт бісквітний')).toContainText(/120,00\sRON/);
  });

  test('item sold by pieces needs the piece weight', async ({ app }) => {
    await seed(app);
    await startItem(app, 'Капкейки', 'Капкейки ванільні');
    await app.getByRole('tab', { name: 'Поштучно' }).click();
    await app.getByLabel('Ціна за штуку').fill('12');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Введіть вагу більшу за 0')).toBeVisible();

    await app.getByLabel('Вага однієї штуки').fill('80');
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(row(app, 'Капкейки')).toContainText(/Поштучно · собівартість 0,11\sRON/);
  });

  test('a recipe made in pieces cannot be sold by kg', async ({ app }) => {
    await seed(app);
    await startItem(app, 'Капкейки', 'Капкейки ванільні');
    await app.getByLabel('Ціна за кг').fill('12');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Рецепт у штуках можна продавати лише поштучно')).toBeVisible();
  });

  test('archives an item after confirmation', async ({ app }) => {
    await seed(app);
    await startItem(app, 'Торт бісквітний', 'Бісквіт');
    await app.getByLabel('Ціна за кг').fill('120');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await row(app, 'Торт бісквітний').click();
    await app.getByRole('button', { name: 'Архівувати' }).click();
    await app.getByRole('button', { name: 'Архівувати' }).last().click();

    await expect(text(app, 'Ще немає позицій')).toBeVisible();
    await app.getByRole('tab', { name: 'Архів' }).click();
    await expect(row(app, 'Торт бісквітний')).toBeVisible();
  });
});

test.describe('recipe used by an assortment item', () => {
  test('keeps its yield unit and says why', async ({ app }) => {
    await seed(app);
    await startItem(app, 'Торт бісквітний', 'Бісквіт');
    await app.getByLabel('Ціна за кг').fill('120');
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(row(app, 'Торт бісквітний')).toBeVisible();

    await openRecipes(app);
    await row(app, 'Бісквіт').click();
    await app.getByRole('tab', { name: 'шт', exact: true }).click();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(
      text(app, 'Рецепт уже використовується, тому одиницю виходу змінити не можна'),
    ).toBeVisible();
  });
});
