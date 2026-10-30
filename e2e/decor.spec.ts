import type { Page } from '@playwright/test';

import {
  addIngredient,
  addRecipe,
  expect,
  ingredientRow as row,
  openDecor,
  openIngredients,
  openRecipes,
  test,
  text,
} from './fixtures';

/** Sugar 8 RON/kg; meringues: 20 pcs from 500 g of sugar = 4,00 RON, 0,20 RON a piece. */
async function seed(app: Page) {
  await openIngredients(app);
  await addIngredient(app, { name: 'Цукор', amount: '1', unit: 'кг', price: '8' });
  await openRecipes(app);
  await addRecipe(app, {
    name: 'Безе',
    yield: '20',
    unit: 'шт',
    lines: [{ from: 'Інгредієнти', name: 'Цукор', qty: '500' }],
  });
}

test.describe('decor', () => {
  test('starts empty', async ({ app }) => {
    await openDecor(app);

    await expect(text(app, 'Ще немає декору')).toBeVisible();
  });

  test('homemade decor costs its share of the recipe', async ({ app }) => {
    await seed(app);
    await openDecor(app);
    await app.getByRole('button', { name: '+ Додати' }).first().click();

    await app.getByLabel('Назва').fill('Безе на торт');
    await app.getByRole('button', { name: /^Рецепт:/ }).click();
    await row(app, 'Безе').click();
    await app.getByLabel('Скільки рецепта на 1 шт').fill('3');
    await expect(app.getByText(/^0,60\sRON$/)).toBeVisible();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(row(app, 'Безе на торт')).toContainText('Свій рецепт · Безе');
    await expect(row(app, 'Безе на торт')).toContainText(/0,60\sRON/);
  });

  test('bought decor costs what was entered', async ({ app }) => {
    await openDecor(app);
    await app.getByRole('button', { name: '+ Додати' }).first().click();

    await app.getByLabel('Назва').fill('Топер «З днем народження»');
    await app.getByRole('tab', { name: 'Куплений' }).click();
    await app.getByLabel('Вартість 1 шт').fill('25');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(row(app, 'Топер «З днем народження»')).toContainText('Куплений');
    await expect(row(app, 'Топер «З днем народження»')).toContainText(/25,00\sRON/);
  });

  test('shows errors for an empty form', async ({ app }) => {
    await openDecor(app);
    await app.getByRole('button', { name: '+ Додати' }).first().click();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Введіть назву')).toBeVisible();
    await expect(text(app, 'Оберіть рецепт зі списку')).toBeVisible();
  });

  test('archives decor after confirmation', async ({ app }) => {
    await openDecor(app);
    await app.getByRole('button', { name: '+ Додати' }).first().click();
    await app.getByLabel('Назва').fill('Свічки');
    await app.getByRole('tab', { name: 'Куплений' }).click();
    await app.getByLabel('Вартість 1 шт').fill('3');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await row(app, 'Свічки').click();
    await app.getByRole('button', { name: 'Архівувати' }).click();
    await app.getByRole('button', { name: 'Архівувати' }).last().click();

    await expect(text(app, 'Ще немає декору')).toBeVisible();
    await app.getByRole('tab', { name: 'Архів' }).click();
    await expect(row(app, 'Свічки')).toBeVisible();
  });
});
