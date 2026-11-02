import {
  addIngredient,
  expect,
  ingredientRow,
  isTruncated,
  openIngredients,
  test,
  text,
} from './fixtures';

test.describe('ingredients', () => {
  test.beforeEach(async ({ app }) => {
    await openIngredients(app);
  });

  test('starts empty', async ({ app }) => {
    await expect(text(app, 'Ще немає інгредієнтів')).toBeVisible();
  });

  test('shows validation errors and does not save an empty form', async ({ app }) => {
    await app.getByRole('button', { name: '+ Додати' }).first().click();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Введіть назву')).toBeVisible();
    await expect(text(app, 'Введіть кількість більшу за 0')).toBeVisible();
    await expect(text(app, 'Введіть ціну: 0 або більше')).toBeVisible();
    await expect(app.getByLabel('Назва')).toBeVisible(); // still on the form
  });

  test('form buttons fit without truncation', async ({ app }) => {
    await app.getByRole('button', { name: '+ Додати' }).first().click();

    expect(await isTruncated(text(app, 'Скасувати'))).toBe(false);
    expect(await isTruncated(text(app, 'Зберегти'))).toBe(false);
  });

  test('saves in base units and shows the package and price', async ({ app }) => {
    await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50' });

    const row = ingredientRow(app, 'Борошно');
    await expect(row).toContainText('1 кг');
    await expect(row).toContainText(/4,50\sRON/);
  });

  test('shows the stock in the list', async ({ app }) => {
    await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50', stock: '400' });
    await addIngredient(app, { name: 'Цукор', amount: '1', unit: 'кг', price: '3' });

    await expect(ingredientRow(app, 'Борошно')).toContainText('є вдома: 400 кг');
    await expect(ingredientRow(app, 'Цукор')).not.toContainText('є вдома');
  });

  test('clearing the stock removes it from the row', async ({ app }) => {
    await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50', stock: '0,4' });

    await ingredientRow(app, 'Борошно').click();
    await expect(app.getByLabel('Є вдома')).toHaveValue('0,4');
    await app.getByLabel('Є вдома').fill('');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(ingredientRow(app, 'Борошно')).toBeVisible();
    await expect(ingredientRow(app, 'Борошно')).not.toContainText('є вдома');
  });

  test('accepts a dot as the decimal separator', async ({ app }) => {
    await addIngredient(app, { name: 'Масло 82%', amount: '200', unit: 'г', price: '12.99' });

    await expect(ingredientRow(app, 'Масло 82%')).toContainText(/12,99\sRON/);
  });

  test('sorts by name in Ukrainian alphabetical order', async ({ app }) => {
    // Binary order would put "Ізюм" (І = U+0406) before "Борошно"
    await addIngredient(app, { name: 'Ізюм', amount: '100', unit: 'г', price: '9' });
    await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50' });
    await addIngredient(app, { name: 'Яйця', amount: '10', unit: 'шт', price: '15' });

    const names = await app.getByRole('button', { name: /^(Борошно|Ізюм|Яйця)/ }).allInnerTexts();
    expect(names.map((n) => n.split('\n')[0])).toEqual(['Борошно', 'Ізюм', 'Яйця']);
  });

  test('edits the price', async ({ app }) => {
    await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50' });

    await ingredientRow(app, 'Борошно').click();
    await expect(app.getByLabel('Ціна упаковки')).toHaveValue('4,50');
    await expect(app.getByRole('tab', { name: 'кг', exact: true })).toHaveAttribute('aria-selected', 'true');
    await app.getByLabel('Ціна упаковки').fill('5,20');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(ingredientRow(app, 'Борошно')).toContainText(/5,20\sRON/);
  });

  test('cancel leaves the ingredient unchanged', async ({ app }) => {
    await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50' });

    await ingredientRow(app, 'Борошно').click();
    await app.getByLabel('Ціна упаковки').fill('99');
    await app.getByRole('button', { name: 'Скасувати' }).click();

    await expect(ingredientRow(app, 'Борошно')).toContainText(/4,50\sRON/);
  });

  test('archives after confirmation and restores from the archive', async ({ app }) => {
    await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50' });

    await ingredientRow(app, 'Борошно').click();
    await app.getByRole('button', { name: 'Архівувати' }).click();
    await expect(text(app, 'Архівувати інгредієнт?')).toBeInViewport();
    await app.getByRole('button', { name: 'Архівувати' }).last().click();

    await expect(text(app, 'Ще немає інгредієнтів')).toBeVisible();
    await app.getByRole('tab', { name: 'Архів' }).click();
    await ingredientRow(app, 'Борошно').click();
    await app.getByRole('button', { name: 'Відновити' }).click();
    await app.getByRole('button', { name: 'Скасувати' }).click();
    await app.getByRole('tab', { name: 'Активні' }).click();

    await expect(ingredientRow(app, 'Борошно')).toBeVisible();
  });

  test('keeps data after a page reload, with a way back to the tabs', async ({ app }) => {
    await addIngredient(app, { name: 'Борошно', amount: '1', unit: 'кг', price: '4,50' });

    await app.reload();

    await expect(ingredientRow(app, 'Борошно')).toBeVisible();
    await app.getByRole('link', { name: 'Dolcio, back' }).click();
    await expect(app.getByRole('tab', { name: 'Календар' })).toBeVisible();
  });
});

test.describe('ingredients in Romanian', () => {
  test.use({ locale: 'ro-RO' });

  test('form buttons fit without truncation', async ({ app }) => {
    await app.goto('/ingredients/new');

    await expect(app.getByLabel('Denumire')).toBeVisible();
    expect(await isTruncated(text(app, 'Anulează'))).toBe(false);
    expect(await isTruncated(text(app, 'Salvează'))).toBe(false);
  });
});
