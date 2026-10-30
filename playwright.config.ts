import { defineConfig, devices } from '@playwright/test';

// Own port and a fresh server every run: never reuse a dev server started with an
// older config, and do not clash with `npm start` on 8081.
const PORT = 8090;

/**
 * End-to-end tests of the web build, phone-sized, in the installed Chrome.
 * Every test gets a fresh browser context, so the database starts empty.
 * Run: npm run test:e2e
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  // One dev server and one SQLite worker per browser; parallel workers only slow it down.
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Pixel 7'],
    viewport: { width: 390, height: 844 },
    channel: 'chrome',
    baseURL: `http://localhost:${PORT}`,
    locale: 'uk-UA',
    colorScheme: 'light',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx expo start --web --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    // the first web bundle takes a while
    timeout: 240_000,
  },
});
