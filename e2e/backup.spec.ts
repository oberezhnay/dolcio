import { readFileSync } from 'node:fs';

import { addIngredient, expect, ingredientRow, openBackup, openIngredients, test, text } from './fixtures';

const flour = { name: 'Борошно', amount: '1', unit: 'кг', price: '10' } as const;
const extra = { name: 'Зайве', amount: '1', unit: 'кг', price: '5' } as const;

test.describe('backup', () => {
  test('saves a copy and restores it over later changes', async ({ app }, testInfo) => {
    await openIngredients(app);
    await addIngredient(app, flour);
    await openBackup(app);

    const download = app.waitForEvent('download');
    await app.getByRole('button', { name: 'Зберегти копію' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^dolcio-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const path = testInfo.outputPath('backup.json');
    await file.saveAs(path);
    await expect(text(app, 'Копія готова')).toBeVisible();
    expect(JSON.parse(readFileSync(path, 'utf8')).tables.ingredients).toHaveLength(1);

    await openIngredients(app);
    await addIngredient(app, extra);

    await openBackup(app);
    const chooser = app.waitForEvent('filechooser');
    await app.getByRole('button', { name: 'Вибрати файл' }).click();
    await (await chooser).setFiles(path);
    await expect(text(app, 'Замінити всі дані?')).toBeVisible();
    await expect(app.getByText(/Інгредієнтів: 1/)).toBeVisible();
    await app.getByRole('button', { name: 'Замінити' }).click();
    await expect(text(app, 'Дані відновлено')).toBeVisible();

    await openIngredients(app);
    await expect(ingredientRow(app, 'Борошно')).toBeVisible();
    await expect(ingredientRow(app, 'Зайве')).toHaveCount(0);
  });

  test('cancelling the confirmation keeps the data', async ({ app }, testInfo) => {
    await openIngredients(app);
    await addIngredient(app, flour);
    await openBackup(app);
    const download = app.waitForEvent('download');
    await app.getByRole('button', { name: 'Зберегти копію' }).click();
    const path = testInfo.outputPath('backup.json');
    await (await download).saveAs(path);

    await openIngredients(app);
    await addIngredient(app, extra);
    await openBackup(app);
    const chooser = app.waitForEvent('filechooser');
    await app.getByRole('button', { name: 'Вибрати файл' }).click();
    await (await chooser).setFiles(path);
    await app.getByRole('button', { name: 'Скасувати' }).click();

    await openIngredients(app);
    await expect(ingredientRow(app, 'Зайве')).toBeVisible();
  });

  test('a file that is not a backup is refused and nothing changes', async ({ app }) => {
    await openIngredients(app);
    await addIngredient(app, flour);
    await openBackup(app);

    const chooser = app.waitForEvent('filechooser');
    await app.getByRole('button', { name: 'Вибрати файл' }).click();
    await (await chooser).setFiles({
      name: 'notes.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"hello": "world"}'),
    });

    await expect(text(app, 'Це не резервна копія Dolcio')).toBeVisible();
    await expect(text(app, 'Замінити всі дані?')).toBeHidden();
    await openIngredients(app);
    await expect(ingredientRow(app, 'Борошно')).toBeVisible();
  });
});
