import {
  addIngredient,
  addRecipe,
  expect,
  fillRecipe,
  ingredientRow as row,
  openIngredients,
  openRecipes,
  test,
  text,
} from './fixtures';

/** Flour 4,50 RON/kg, eggs 15 RON/10, butter 13 RON/200 g. */
async function seedIngredients(app: Parameters<typeof openIngredients>[0]) {
  await openIngredients(app);
  await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50' });
  await addIngredient(app, { name: 'Яйця', amount: '10', unit: 'шт', price: '15' });
  await addIngredient(app, { name: 'Масло', amount: '200', unit: 'г', price: '13' });
}

const sponge = {
  name: 'Бісквіт',
  yield: '1',
  unit: 'кг' as const,
  lines: [
    { from: 'Інгредієнти' as const, name: 'Борошно', qty: '300' },
    { from: 'Інгредієнти' as const, name: 'Яйця', qty: '6' },
  ],
};

test.describe('recipes', () => {
  test('starts empty', async ({ app }) => {
    await openRecipes(app);

    await expect(text(app, 'Ще немає рецептів')).toBeVisible();
  });

  test('shows validation errors on an empty form', async ({ app }) => {
    await openRecipes(app);
    await app.getByRole('button', { name: '+ Додати' }).first().click();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Введіть назву')).toBeVisible();
    await expect(text(app, 'Введіть вихід більший за 0')).toBeVisible();
    await expect(text(app, 'Додайте хоча б одну складову')).toBeVisible();
  });

  test('counts the cost live and saves the recipe', async ({ app }) => {
    await seedIngredients(app);
    await openRecipes(app);
    await app.getByRole('button', { name: '+ Додати' }).first().click();

    await fillRecipe(app, sponge);
    // the unit stays inside the narrow quantity field (a web <input> used to push it out)
    const field = app.getByLabel('Борошно', { exact: true }).locator('..');
    const fieldBox = (await field.boundingBox())!;
    const unitBox = (await field.getByText('г', { exact: true }).boundingBox())!;
    expect(unitBox.x + unitBox.width).toBeLessThanOrEqual(fieldBox.x + fieldBox.width);
    // 300 g × 0,0045 + 6 × 1,50 = 1,35 + 9,00
    await expect(text(app, '10,35 RON')).toBeVisible();
    await expect(text(app, '1,04 RON')).toBeVisible(); // per 100 g (1,035 → 1,04)
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(row(app, 'Бісквіт')).toContainText('Вихід 1 кг · складових: 2');
    await expect(row(app, 'Бісквіт')).toContainText(/10,35\sRON/);
  });

  test('uses a recipe as a semi-finished component', async ({ app }) => {
    await seedIngredients(app);
    await openRecipes(app);
    await addRecipe(app, sponge);

    await addRecipe(app, {
      name: 'Торт',
      yield: '1,2',
      unit: 'кг',
      lines: [
        { from: 'Напівфабрикати', name: 'Бісквіт', qty: '1000' },
        { from: 'Інгредієнти', name: 'Масло', qty: '200' },
      ],
    });

    // 10,35 (sponge) + 200 g × 0,065 = 13,00
    await expect(row(app, 'Торт')).toContainText(/23,35\sRON/);
    await row(app, 'Торт').click();
    await expect(text(app, 'Напівфабрикат')).toBeVisible();
    await expect(app.getByText(/Вихід 1 кг · собівартість 10,35\sRON/)).toBeVisible();
  });

  test('does not offer recipes that would contain themselves', async ({ app }) => {
    await seedIngredients(app);
    await openRecipes(app);
    await addRecipe(app, sponge);
    await addRecipe(app, {
      name: 'Торт',
      yield: '1',
      unit: 'кг',
      lines: [{ from: 'Напівфабрикати', name: 'Бісквіт', qty: '1000' }],
    });

    await row(app, 'Бісквіт').click();
    await app.getByRole('button', { name: '+ Додати рядок' }).click();
    await app.getByRole('tab', { name: 'Напівфабрикати' }).click();

    await expect(text(app, 'Нічого не знайдено')).toBeVisible();
  });

  test('removes a line and updates the cost', async ({ app }) => {
    await seedIngredients(app);
    await openRecipes(app);
    await app.getByRole('button', { name: '+ Додати' }).first().click();
    await fillRecipe(app, sponge);

    await app.getByRole('button', { name: 'Прибрати Яйця' }).click();

    await expect(text(app, '1,35 RON')).toBeVisible();
  });

  test('archives a recipe after confirmation', async ({ app }) => {
    await seedIngredients(app);
    await openRecipes(app);
    await addRecipe(app, sponge);

    await row(app, 'Бісквіт').click();
    await app.getByRole('button', { name: 'Архівувати' }).click();
    await app.getByRole('button', { name: 'Архівувати' }).last().click();

    await expect(text(app, 'Ще немає рецептів')).toBeVisible();
    await app.getByRole('tab', { name: 'Архів' }).click();
    await expect(row(app, 'Бісквіт')).toBeVisible();
  });
});

test.describe('ingredient used in a recipe', () => {
  test('keeps its unit and says why', async ({ app }) => {
    await seedIngredients(app);
    await openRecipes(app);
    await addRecipe(app, sponge);

    await openIngredients(app);
    await row(app, 'Борошно').click();
    await app.getByRole('tab', { name: 'шт', exact: true }).click();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(
      text(app, 'Інгредієнт уже є в рецептах, тому одиницю змінити не можна'),
    ).toBeVisible();
  });
});
