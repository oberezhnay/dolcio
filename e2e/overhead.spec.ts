import type { Page } from '@playwright/test';

import { expect, test, text } from './fixtures';

async function addLine(app: Page, index: number, name: string, amount: string) {
  await app.getByRole('button', { name: '+ Додати статтю' }).click();
  await app.getByLabel(`Стаття ${index}`).fill(name);
  await app.getByLabel(`Сума ${index}`).fill(amount);
}

async function saveOctober(app: Page) {
  await app.goto('/overhead?month=2026-10');
  await addLine(app, 1, 'Електрика', '180');
  await addLine(app, 2, 'Газ', '90,50');
  await app.getByRole('button', { name: 'Зберегти' }).click();
  await expect(app.getByRole('button', { name: 'Закрити місяць' })).toBeVisible();
}

test.describe('overhead', () => {
  test('opens from the More tab on the current month', async ({ app }) => {
    await app.getByRole('tab', { name: 'Більше' }).click();
    await text(app, 'Накладні витрати').click();

    await expect(text(app, 'Ще не збережено.')).toBeVisible();
    await expect(app.getByRole('radio', { name: 'Пропорційно вазі замовлень' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('adds monthly costs, totals them and saves', async ({ app }) => {
    await saveOctober(app);

    await expect(text(app, 'жовтень 2026')).toBeVisible();
    await expect(app.getByText(/^270,50\sRON$/)).toBeVisible();
    await expect(text(app, 'Ще не збережено.')).toBeHidden();

    await app.reload();
    await expect(app.getByLabel('Стаття 2')).toHaveValue('Газ');
  });

  test('the next month starts from the previous one', async ({ app }) => {
    await saveOctober(app);

    await app.getByRole('button', { name: 'Наступний місяць' }).click();

    await expect(text(app, 'листопад 2026')).toBeVisible();
    await expect(text(app, 'Статті скопійовано з: жовтень 2026. Перевірте й збережіть.')).toBeVisible();
    await expect(app.getByLabel('Стаття 1')).toHaveValue('Електрика');
  });

  test('a percent split needs a percent', async ({ app }) => {
    await app.goto('/overhead?month=2026-10');

    await app.getByRole('radio', { name: 'Відсоток від прямої собівартості' }).click();
    await expect(text(app, 'За такого розподілу щомісячні витрати лише для довідки.')).toBeVisible();
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(text(app, 'Введіть відсоток: 0 або більше')).toBeVisible();

    await app.getByLabel('Відсоток', { exact: true }).fill('12,5');
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(app.getByRole('button', { name: 'Закрити місяць' })).toBeVisible();
  });

  test('a cost without a name is not saved', async ({ app }) => {
    await app.goto('/overhead?month=2026-10');
    await app.getByRole('button', { name: '+ Додати статтю' }).click();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Введіть назву')).toBeVisible();
  });

  test('a closed month is read-only until reopened', async ({ app }) => {
    await saveOctober(app);

    await app.getByRole('button', { name: 'Закрити місяць' }).click();
    await app.getByRole('button', { name: 'Закрити місяць' }).last().click();

    await expect(text(app, 'Закритий')).toBeVisible();
    await expect(app.getByLabel('Стаття 1')).toBeHidden();
    await expect(text(app, 'Електрика')).toBeVisible();

    await app.getByRole('button', { name: 'Відкрити місяць знову' }).click();
    await expect(text(app, 'Відкритий')).toBeVisible();
    await expect(app.getByLabel('Стаття 1')).toHaveValue('Електрика');
  });
});
