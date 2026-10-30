/**
 * @jest-environment node
 */
import { DEFAULT_SETTINGS } from '@/providers/settings-context';
import { installTestDb } from '@/test/test-db';

import { ensureSettings, settingsQuery, updateSettings } from '../settings-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

beforeEach(installTestDb);

async function read() {
  const [row] = await settingsQuery();
  return row;
}

describe('settings', () => {
  test('first launch creates the row with defaults', async () => {
    await ensureSettings();

    expect(await read()).toEqual(DEFAULT_SETTINGS);
  });

  test('a second launch keeps what was saved', async () => {
    await ensureSettings();
    await updateSettings({ currency: 'UAH', language: 'ro' });

    await ensureSettings();

    expect(await read()).toMatchObject({ currency: 'UAH', language: 'ro' });
  });

  test('updates only the given fields', async () => {
    await ensureSettings();

    await updateSettings({ theme: 'dark' });

    expect(await read()).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
  });

  test('null language means the device language', async () => {
    await ensureSettings();
    await updateSettings({ language: 'uk' });

    await updateSettings({ language: null });

    expect((await read())?.language).toBeNull();
  });
});
