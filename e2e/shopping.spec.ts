import {
  addOrder,
  addPackaging,
  expect,
  openPackaging,
  openShopping,
  seedOrderBasics as seed,
  test,
  text,
} from './fixtures';

test.describe('shopping', () => {
  test('starts with an empty hint', async ({ app }) => {
    await openShopping(app);

    await expect(text(app, 'Немає замовлень за цей період')).toBeVisible();
  });

  test('sums two orders of the same week', async ({ app }) => {
    await seed(app);
    await addOrder(app, { client: 'Марія', due: 'today' });
    await addOrder(app, { client: 'Ірина', due: 'today', kg: 2 });
    await openShopping(app);

    await expect(text(app, 'Замовлень: 2')).toBeVisible();
    await expect(app.getByText('Борошно', { exact: true }).filter({ visible: true })).toHaveCount(1);
    // 500 g + 1 kg of flour
    await expect(text(app, '1,5 кг')).toBeVisible();
  });

  test('an ingredient with stock shows what is left to buy', async ({ app }) => {
    await seed(app, { flourStock: '0,3' });
    await addOrder(app, { client: 'Марія', due: 'today' });
    await openShopping(app);

    await expect(text(app, 'потрібно 500 г · є 300 г')).toBeVisible();
    await expect(text(app, 'докупити 200 г')).toBeVisible();
  });

  test('a box in an order appears under Packaging', async ({ app }) => {
    await seed(app);
    await openPackaging(app);
    await addPackaging(app, { name: 'Коробка 20×20', price: '12' });
    await addOrder(app, { client: 'Марія', due: 'today', box: 'Коробка 20×20' });
    await openShopping(app);

    await expect(text(app, 'Упаковка')).toBeVisible();
    await expect(text(app, 'Коробка 20×20')).toBeVisible();
    await expect(text(app, '1 шт')).toBeVisible();
  });

  test('custom dates exclude an order outside them', async ({ app }) => {
    await seed(app);
    await addOrder(app, { client: 'Марія', due: 'today' });
    await addOrder(app, { client: 'Ірина', due: 'next month', kg: 2 });
    await openShopping(app);
    await expect(text(app, '500 г')).toBeVisible();

    await app.getByRole('tab', { name: 'Свої дати' }).click();
    for (const label of ['З', 'По']) {
      await app.getByRole('button', { name: new RegExp(`^${label}:`) }).click();
      await app.getByRole('button', { name: 'Наступний місяць' }).click();
      await app.getByRole('button', { name: /^8 / }).first().click();
    }

    await expect(text(app, 'Замовлень: 1')).toBeVisible();
    await expect(text(app, '1 кг')).toBeVisible();
    await expect(app.getByText('500 г', { exact: true }).filter({ visible: true })).toHaveCount(0);
  });

  test('a done order is not counted', async ({ app }) => {
    await seed(app);
    await addOrder(app, { client: 'Марія', due: 'today' });
    await app.getByRole('button', { name: 'В роботу' }).click();
    await app.getByRole('button', { name: 'Готово' }).click();
    await expect(text(app, 'Готове замовлення не редагується: його собівартість зафіксовано.')).toBeVisible();
    await openShopping(app);

    await expect(text(app, 'Немає замовлень за цей період')).toBeVisible();
  });
});
