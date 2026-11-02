import { addPackaging, expect, ingredientRow as row, openPackaging, test, text } from './fixtures';

test.describe('packaging', () => {
  test('starts empty', async ({ app }) => {
    await openPackaging(app);

    await expect(text(app, 'Ще немає упаковки')).toBeVisible();
  });

  test('adds a box with a price and stock', async ({ app }) => {
    await openPackaging(app);
    await addPackaging(app, { name: 'Коробка 20x20', price: '12,5', stock: '5' });

    await expect(row(app, 'Коробка 20x20')).toContainText(/12,50\sRON/);
    await expect(row(app, 'Коробка 20x20')).toContainText('5 в наявності');
  });

  test('edits a box', async ({ app }) => {
    await openPackaging(app);
    await addPackaging(app, { name: 'Стрічка', price: '3' });
    await expect(row(app, 'Стрічка')).not.toContainText('в наявності');

    await row(app, 'Стрічка').click();
    await app.getByLabel('Ціна 1 шт').fill('4');
    await app.getByLabel('Є в наявності').fill('10');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(row(app, 'Стрічка')).toContainText(/4,00\sRON/);
    await expect(row(app, 'Стрічка')).toContainText('10 в наявності');
  });

  test('archives and restores a box', async ({ app }) => {
    await openPackaging(app);
    await addPackaging(app, { name: 'Коробка', price: '10' });

    await row(app, 'Коробка').click();
    await app.getByRole('button', { name: 'Архівувати' }).click();
    await app.getByRole('button', { name: 'Архівувати' }).last().click();

    await expect(text(app, 'Ще немає упаковки')).toBeVisible();
    await app.getByRole('tab', { name: 'Архів' }).click();
    await row(app, 'Коробка').click();
    await app.getByRole('button', { name: 'Відновити' }).click();
    await app.getByRole('button', { name: 'Скасувати' }).click();

    await app.getByRole('tab', { name: 'Активні' }).click();
    await expect(row(app, 'Коробка')).toBeVisible();
  });

  test('More lists Упаковка', async ({ app }) => {
    await openPackaging(app);

    await expect(text(app, 'Ще немає упаковки')).toBeVisible();
  });
});
