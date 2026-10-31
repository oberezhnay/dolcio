import { expect, ingredientRow as row, seedOrderBasics, test, text } from './fixtures';

test.describe('calendar', () => {
  test('is the home screen, showing the month and an empty day', async ({ app }) => {
    await expect(app.getByRole('tab', { name: 'Місяць' })).toHaveAttribute('aria-selected', 'true');
    await expect(text(app, 'Нічого не заплановано')).toBeVisible();
    await expect(app.getByRole('button', { name: '+ Замовлення' })).toBeVisible();
  });

  test('plans an order on the chosen day and lists it there', async ({ app }) => {
    await seedOrderBasics(app);
    await app.goto('/');

    await app.getByRole('button', { name: 'Наступний місяць' }).click();
    await app.getByRole('button', { name: /^8 / }).click();
    await app.getByRole('button', { name: '+ Замовлення' }).click();

    // the form starts on the day chosen in the calendar
    await expect(app.getByRole('button', { name: /^Дата видачі: 8 / })).toBeVisible();
    await app.getByLabel('Ім’я').fill('Олександра Коваленко');
    await app.getByLabel('Час', { exact: true }).fill('14:00');
    await app.getByRole('button', { name: '+ Додати' }).first().click();
    await row(app, 'Торт «Медовик»').click();
    await app.getByRole('button', { name: 'Зберегти' }).click();
    await expect(text(app, 'Підтверджено')).toBeVisible();

    await app.goto('/');
    await app.getByRole('button', { name: 'Наступний місяць' }).click();
    await app.getByRole('button', { name: /^8 / }).click();
    const planned = app.getByRole('button', { name: /^14:00/ });
    await expect(planned).toContainText('Олександра К.');
    await expect(planned).toContainText('Торт «Медовик» 1 кг');
    await expect(planned).toContainText('Підтверджено');

    await planned.click();
    await expect(text(app, 'Олександра Коваленко')).toBeVisible();
  });

  test('the week view shows seven days and moves by a week', async ({ app }) => {
    await app.getByRole('tab', { name: 'Тиждень' }).click();

    const days = app.getByRole('button', { name: /^\d{1,2} \S+ \d{4}$/ });
    await expect(days).toHaveCount(7);
    const first = await days.first().getAttribute('aria-label');

    await app.getByRole('button', { name: 'Наступний тиждень' }).click();

    await expect(days).toHaveCount(7);
    await expect(days.first()).not.toHaveAttribute('aria-label', first!);
    await expect(app.getByRole('button', { name: 'Сьогодні' })).toBeVisible();
  });

  test('“today” comes back to the current day', async ({ app }) => {
    await app.getByRole('button', { name: 'Наступний місяць' }).click();
    await app.getByRole('button', { name: 'Сьогодні' }).click();

    await expect(app.getByRole('button', { name: 'Сьогодні' })).toBeHidden();
  });
});
