import { expect, screenBackground, test, text } from './fixtures';

const TABS_UK = ['Календар', 'Замовлення', 'Асортимент', 'Закупівлі', 'Більше'];

test.describe('app shell', () => {
  test('starts in the device language with five tabs', async ({ app }) => {
    for (const tab of TABS_UK) {
      await expect(app.getByRole('tab', { name: tab })).toBeVisible();
    }
    await expect(app.getByRole('tab', { name: 'Календар' })).toHaveAttribute('aria-selected', 'true');
  });

  test('switches tabs', async ({ app }) => {
    await app.getByRole('tab', { name: 'Більше' }).click();

    await expect(app.getByRole('tab', { name: 'Більше' })).toHaveAttribute('aria-selected', 'true');
    await expect(text(app, 'Інгредієнти')).toBeVisible();
  });

  test('uses the light theme tokens on a light device', async ({ app }) => {
    expect(await screenBackground(app)).toBe('rgb(251, 246, 248)'); // #FBF6F8
  });
});

test.describe('dark device', () => {
  test.use({ colorScheme: 'dark' });

  test('follows the system dark theme', async ({ app }) => {
    expect(await screenBackground(app)).toBe('rgb(26, 18, 23)'); // #1A1217
  });
});

test.describe('Romanian device', () => {
  test.use({ locale: 'ro-RO' });

  test('shows the interface in Romanian', async ({ app }) => {
    for (const tab of ['Calendar', 'Comenzi', 'Sortiment', 'Cumpărături', 'Mai mult']) {
      await expect(app.getByRole('tab', { name: tab })).toBeVisible();
    }
    await expect(app.getByRole('tab', { name: 'Săptămână' })).toBeVisible();
  });
});

test.describe('unsupported device language', () => {
  test.use({ locale: 'de-DE' });

  test('falls back to English', async ({ app }) => {
    await expect(app.getByRole('tab', { name: 'Calendar' })).toBeVisible();
    await expect(app.getByRole('tab', { name: 'Week' })).toBeVisible();
  });
});
