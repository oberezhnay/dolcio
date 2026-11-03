import type { Page } from '@playwright/test';

import {
  addPackaging,
  expect,
  ingredientRow as row,
  isTruncated,
  openPackaging,
  seedOrderBasics as seed,
  test,
  text,
} from './fixtures';

/** The 8th of next month, as the pickup day the tests choose on the grid. */
function pickupDay() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 8);
}

function monthKeyOf(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

async function openOrders(app: Page) {
  await app.goto('/');
  await app.getByRole('tab', { name: 'Замовлення' }).click();
  await expect(app.getByRole('tab', { name: 'Активні' })).toBeVisible();
}

/** A 2 kg cake with a topper and packaging: price 403,00, direct cost 53,00. */
async function createOrder(app: Page, client = 'Олександра Коваленко') {
  await openOrders(app);
  await app.getByRole('button', { name: '+ Додати' }).first().click();
  await app.getByLabel('Ім’я').fill(client);
  await app.getByLabel('Контакт').fill('+380 67 123 45 67');
  await app.getByRole('button', { name: /^Дата видачі:/ }).click();
  await app.getByRole('button', { name: 'Наступний місяць' }).click();
  await app.getByRole('button', { name: new RegExp(`^8 `) }).first().click();
  await app.getByLabel('Час', { exact: true }).fill('14:00');

  await app.getByRole('button', { name: '+ Додати' }).first().click();
  await row(app, 'Торт «Медовик»').click();
  // 1 kg → 2 kg in steps of 0,5
  await app.getByRole('button', { name: 'Більше: Кількість: Торт «Медовик»' }).click();
  await app.getByRole('button', { name: 'Більше: Кількість: Торт «Медовик»' }).click();
  await app.getByRole('button', { name: '+ Додати' }).nth(1).click();
  await row(app, 'Топер').click();
  await app.getByLabel('Інша упаковка').fill('18');
  await app.getByLabel('Передоплата').fill('100');
}

/** A new order for one kg of the cake and a box picked from the packaging list. */
async function createBoxOrder(app: Page) {
  await openOrders(app);
  await app.getByRole('button', { name: '+ Додати' }).first().click();
  await app.getByLabel('Ім’я').fill('Марія');
  await app.getByRole('button', { name: /^Дата видачі:/ }).click();
  await app.getByRole('button', { name: 'Наступний місяць' }).click();
  await app.getByRole('button', { name: new RegExp(`^8 `) }).first().click();
  await app.getByLabel('Час', { exact: true }).fill('14:00');
  await app.getByRole('button', { name: '+ Додати' }).first().click();
  await row(app, 'Торт «Медовик»').click();
  await app.getByRole('button', { name: '+ Додати' }).nth(2).click();
  await row(app, 'Коробка 20×20').click();
}

test.describe('orders', () => {
  test('an order with a box: the price suggestion includes the box and the card lists it', async ({ app }) => {
    await seed(app);
    await openPackaging(app);
    await addPackaging(app, { name: 'Коробка 20×20', price: '12' });
    await createBoxOrder(app);

    await expect(app.getByLabel('Кількість: Коробка 20×20')).toHaveValue('1');
    await expect(app.getByLabel('Ціна 1 шт: Коробка 20×20')).toHaveValue('12,00');
    // 180,00 cake + 12,00 box
    await expect(app.getByLabel('Ціна', { exact: true })).toHaveValue('192,00');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Коробка 20×20 ×1')).toBeVisible();
    await expect(app.getByText(/^12,00\sRON$/)).toBeVisible();
  });

  test('saved box price stays after the box price changes', async ({ app }) => {
    await seed(app);
    await openPackaging(app);
    await addPackaging(app, { name: 'Коробка 20×20', price: '12' });
    await createBoxOrder(app);
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(text(app, 'Коробка 20×20 ×1')).toBeVisible();

    await openPackaging(app);
    await row(app, 'Коробка 20×20').click();
    await app.getByLabel('Ціна 1 шт').fill('20');
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(row(app, 'Коробка 20×20')).toBeVisible();

    await openOrders(app);
    await app.getByRole('button', { name: /^Марія/ }).click();
    await expect(text(app, 'Коробка 20×20 ×1')).toBeVisible();
    await expect(app.getByText(/^12,00\sRON$/)).toBeVisible();
    await app.getByRole('button', { name: 'Редагувати' }).click();
    await expect(app.getByLabel('Ціна 1 шт: Коробка 20×20')).toHaveValue('12,00');
  });

  test('asks for an assortment item first', async ({ app }) => {
    await openOrders(app);

    await expect(text(app, 'Спершу додайте позицію в асортимент')).toBeVisible();
  });

  test('creates an order with live totals and opens its card', async ({ app }) => {
    await seed(app);
    await createOrder(app);

    await expect(app.getByLabel('Ціна', { exact: true })).toHaveValue('403,00');
    // 403,00 − (10,00 flour + 25,00 topper + 18,00 packaging)
    await expect(app.getByText(/^350,00\sRON$/)).toBeVisible();
    await expect(text(app, 'після збереження')).toBeVisible();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Олександра Коваленко')).toBeVisible();
    await expect(text(app, 'Підтверджено')).toBeVisible();
    await expect(app.getByText(/^303,00\sRON$/)).toBeVisible(); // left to pay
    await expect(text(app, '2 кг')).toBeVisible();
    await expect(text(app, 'Топер ×1')).toBeVisible();

    await openOrders(app);
    const listed = app.getByRole('button', { name: /^Олександра Коваленко/ });
    await expect(listed).toContainText('Торт «Медовик»');
    await expect(listed).toContainText(/403,00\sRON/);
    await expect(listed).toContainText('не оплачено');
  });

  test('moves through the statuses; a done order is locked', async ({ app }) => {
    await seed(app);
    await createOrder(app);
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await app.getByRole('button', { name: 'В роботу' }).click();
    await expect(text(app, 'В роботі')).toBeVisible();
    await app.getByRole('button', { name: 'Готово' }).click();
    await expect(text(app, 'Готове замовлення не редагується: його собівартість зафіксовано.')).toBeVisible();
    await expect(app.getByRole('button', { name: 'Редагувати' })).toBeHidden();

    await app.getByRole('button', { name: 'Повернути в роботу' }).click();
    await expect(app.getByRole('button', { name: 'Редагувати' })).toBeVisible();
  });

  test('marks an order paid', async ({ app }) => {
    await seed(app);
    await createOrder(app);
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await app.getByRole('button', { name: 'Оплачено', exact: true }).click();

    await expect(text(app, 'Оплачено повністю')).toBeVisible();
  });

  test('cancels after confirmation and restores', async ({ app }) => {
    await seed(app);
    await createOrder(app);
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await app.getByRole('button', { name: 'Скасувати замовлення' }).click();
    await app.getByRole('button', { name: 'Скасувати замовлення' }).last().click();
    await expect(text(app, 'Скасовано')).toBeVisible();

    await openOrders(app);
    await expect(text(app, 'Тут порожньо')).toBeVisible();
    await app.getByRole('tab', { name: 'Скасовані' }).click();
    await app.getByRole('button', { name: /^Олександра Коваленко/ }).click();
    await app.getByRole('button', { name: 'Відновити' }).click();
    await expect(text(app, 'Підтверджено')).toBeVisible();
  });

  test('edits an order; a hand-typed price is kept', async ({ app }) => {
    await seed(app);
    await createOrder(app);
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await app.getByRole('button', { name: 'Редагувати' }).click();
    await expect(app.getByLabel('Ціна', { exact: true })).toHaveValue('403,00');
    await app.getByLabel('Ціна', { exact: true }).fill('450');
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(app.getByText(/^350,00\sRON$/)).toBeVisible(); // 450 − 100 prepayment
  });

  test('the month’s overhead is added to the cost', async ({ app }) => {
    await seed(app);
    await createOrder(app);
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(text(app, 'Підтверджено')).toBeVisible();

    await app.goto(`/overhead?month=${monthKeyOf(pickupDay())}`);
    await app.getByRole('button', { name: '+ Додати статтю' }).click();
    await app.getByLabel('Стаття 1').fill('Електрика');
    await app.getByLabel('Сума 1').fill('40');
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(app.getByRole('button', { name: 'Закрити місяць' })).toBeVisible();

    await openOrders(app);
    await app.getByRole('button', { name: /^Олександра Коваленко/ }).click();
    // cost 53,00 + 40,00 overhead; profit 403,00 − 93,00
    await expect(text(app, 'Пряма собівартість')).toBeVisible();
    await expect(app.getByText(/^53,00\sRON$/)).toBeVisible();
    await expect(app.getByText(/^40,00\sRON$/)).toBeVisible();
    await expect(app.getByText(/^93,00\sRON$/)).toBeVisible();
    await expect(app.getByText(/^310,00\sRON$/)).toBeVisible();
  });

  test('shows errors for an empty order', async ({ app }) => {
    await seed(app);
    await openOrders(app);
    await app.getByRole('button', { name: '+ Додати' }).first().click();
    await app.getByRole('button', { name: 'Зберегти' }).click();

    await expect(text(app, 'Введіть ім’я клієнта')).toBeVisible();
    await expect(text(app, 'Оберіть дату видачі')).toBeVisible();
    await expect(text(app, 'Додайте хоча б одну позицію')).toBeVisible();
  });
});

test.describe('order card layout', () => {
  test('contact buttons fit without truncation', async ({ app }) => {
    await seed(app);
    await createOrder(app);
    await app.getByRole('button', { name: 'Зберегти' }).click();

    expect(await isTruncated(text(app, 'Подзвонити'))).toBe(false);
    expect(await isTruncated(text(app, 'Написати'))).toBe(false);
  });
});
