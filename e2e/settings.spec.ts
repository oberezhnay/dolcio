import { expect, openSettings, screenBackground, test, text } from './fixtures';

test.describe('settings', () => {
  test('starts with the device language and theme, RON', async ({ app }) => {
    await openSettings(app);

    await expect(app.getByRole('radio', { name: 'Мова пристрою' })).toHaveAttribute('aria-checked', 'true');
    await expect(app.getByRole('radio', { name: 'RON' })).toHaveAttribute('aria-checked', 'true');
    await expect(app.getByRole('radio', { name: 'Як на пристрої' })).toHaveAttribute('aria-checked', 'true');
  });

  test('switching the language changes the interface and survives a reload', async ({ app }) => {
    await openSettings(app);

    await app.getByRole('radio', { name: 'Română' }).click();
    await expect(text(app, 'Limba')).toBeVisible();

    await app.goto('/');
    await expect(app.getByRole('tab', { name: 'Mai mult' })).toBeVisible();
  });

  test('a dark theme can be chosen on a light device', async ({ app }) => {
    await openSettings(app);

    await app.getByRole('radio', { name: 'Темна' }).click();

    await expect.poll(() => screenBackground(app)).toBe('rgb(26, 18, 23)');
  });

  test('the currency label changes everywhere', async ({ app }) => {
    await openSettings(app);
    await app.getByRole('radio', { name: 'UAH' }).click();

    await app.goto('/overhead?month=2026-10');
    await app.getByRole('button', { name: '+ Додати статтю' }).click();
    await app.getByLabel('Сума 1').fill('100');

    // Ukrainian hryvnia is written "₴" or "грн" depending on the engine's locale data;
    // the field's unit must be the same label as in the total.
    const total = app.getByText(/^100,00\s(₴|грн)$/);
    await expect(total).toBeVisible();
    const label = (await total.innerText()).replace(/^100,00\s/, '');
    await expect(app.getByLabel('Сума 1').locator('..')).toContainText(label);
    await expect(app.getByText('RON')).toHaveCount(0);
  });
});
