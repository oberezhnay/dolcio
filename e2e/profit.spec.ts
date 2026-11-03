import type { Page } from '@playwright/test';

import { addOrder, expect, openProfit, seedOrderBasics as seed, test, text } from './fixtures';

const MINUS = '\u2212';

/** Moves the order card on screen from confirmed to done. */
async function markDone(app: Page) {
  await app.getByRole('button', { name: 'В роботу' }).click();
  await expect(text(app, 'В роботі')).toBeVisible();
  await app.getByRole('button', { name: 'Готово' }).click();
  await expect(app.getByRole('button', { name: 'Повернути в роботу' })).toBeVisible();
}

/** Sets a hand-typed price on the order card on screen. */
async function setPrice(app: Page, price: string) {
  await app.getByRole('button', { name: 'Редагувати' }).click();
  await app.getByLabel('Ціна', { exact: true }).fill(price);
  await app.getByRole('button', { name: 'Зберегти' }).click();
  await expect(app.getByRole('button', { name: 'В роботу' })).toBeVisible();
}

/** A gain (1 kg, 180,00, cost 5,00) and a loss (2 kg, price 4,00, cost 10,00), both done. */
async function twoDoneOrders(app: Page) {
  await seed(app);
  await addOrder(app, { client: 'Марія', due: 'today' });
  await markDone(app);
  await addOrder(app, { client: 'Ірина', due: 'today', kg: 2 });
  await setPrice(app, '4');
  await markDone(app);
}

function stats(app: Page) {
  return app.getByTestId('profit-stat');
}

test.describe('profit', () => {
  test('an empty month says so', async ({ app }) => {
    await openProfit(app);

    await expect(text(app, 'У цьому місяці немає виконаних замовлень')).toBeVisible();
    await expect(app.getByTestId('profit-total')).toHaveText(/^0,00\sRON$/);
    await expect(stats(app).nth(0)).toContainText('–'); // no revenue, no margin
  });

  test('sums the done orders and lists a loss with a minus sign', async ({ app }) => {
    await twoDoneOrders(app);
    await openProfit(app);

    // revenue 184,00 · cost 15,00 · profit 169,00 · margin 169 / 184
    await expect(app.getByTestId('profit-total')).toHaveText(/^169,00\sRON$/);
    await expect(stats(app)).toHaveCount(5);
    await expect(stats(app).nth(0)).toContainText('Маржа');
    await expect(stats(app).nth(0)).toContainText('92%');
    await expect(stats(app).nth(1)).toContainText(/184,00\sRON/);
    await expect(stats(app).nth(2)).toContainText(/15,00\sRON/);
    await expect(stats(app).nth(3)).toHaveText(/^Накладні\s*0,00\sRON$/);
    await expect(stats(app).nth(4)).toHaveText(/^Виконано\s*2$/);

    const rows = app.getByTestId(/^profit-row-/);
    await expect(rows).toHaveCount(2);
    const gain = rows.filter({ hasText: 'Марія' });
    await expect(gain).toContainText(/180,00\sRON/);
    await expect(gain).toContainText(/175,00\sRON/);
    await expect(gain).toContainText('97%');
    const loss = rows.filter({ hasText: 'Ірина' });
    await expect(loss).toContainText(/−6,00\sRON/);
    await expect(loss).toContainText(`${MINUS}150%`);
  });

  test('an order that is not done changes nothing', async ({ app }) => {
    await seed(app);
    await addOrder(app, { client: 'Марія', due: 'today' });
    await markDone(app);
    await addOrder(app, { client: 'Ірина', due: 'today', kg: 2 }); // stays confirmed
    await openProfit(app);

    await expect(app.getByTestId('profit-total')).toHaveText(/^175,00\sRON$/);
    await expect(stats(app).nth(4)).toHaveText(/^Виконано\s*1$/);
    await expect(app.getByTestId(/^profit-row-/)).toHaveCount(1);
    await expect(text(app, 'Ірина')).toBeHidden();
  });

  test('the banner opens the overhead and goes away once the month is closed', async ({ app }) => {
    await twoDoneOrders(app);
    await openProfit(app);
    await expect(text(app, 'Місяць не закрито, цифри попередні')).toBeVisible();

    await app.getByRole('button', { name: 'Закрити місяць' }).click();
    await expect(app).toHaveURL(/[?&]month=\d{4}-\d{2}/);
    await expect(app.getByRole('button', { name: 'Зберегти' })).toBeVisible();
    await app.getByRole('button', { name: '+ Додати статтю' }).click();
    await app.getByLabel('Стаття 1').fill('Електрика');
    await app.getByLabel('Сума 1').fill('30');
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await app.getByRole('button', { name: 'Закрити місяць' }).click();
    await app.getByRole('button', { name: 'Закрити місяць' }).last().click();
    await expect(text(app, 'Закритий')).toBeVisible();

    await app.goBack();
    await expect(app.getByTestId('profit-card')).toBeVisible();
    await expect(text(app, 'Місяць не закрито, цифри попередні')).toBeHidden();
    // the 30,00 of overhead is shared by the two done orders: 184,00 − 15,00 − 30,00
    await expect(app.getByTestId('profit-total')).toHaveText(/^139,00\sRON$/);
    await expect(stats(app).nth(3)).toHaveText(/^Накладні\s*30,00\sRON$/);
  });

  test('a row opens the order card', async ({ app }) => {
    await twoDoneOrders(app);
    await openProfit(app);

    await app.getByTestId(/^profit-row-/).filter({ hasText: 'Марія' }).click();

    await expect(app).toHaveURL(/\/orders\//);
    await expect(text(app, 'Марія')).toBeVisible();
    await expect(app.getByRole('button', { name: 'Повернути в роботу' })).toBeVisible();
  });
});
