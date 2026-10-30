/**
 * @jest-environment node
 */
import { installTestDb } from '@/test/test-db';

import {
  closeOverheadMonth,
  getOverheadMonth,
  MonthClosedError,
  overheadConfig,
  reopenOverheadMonth,
  saveOverheadMonth,
  type OverheadMonthInput,
} from '../overhead-service';
import { ensureSettings, updateSettings } from '../settings-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

beforeEach(async () => {
  await installTestDb();
  await ensureSettings();
});

const october: OverheadMonthInput = {
  distribution: 'by_weight',
  percentBp: null,
  fixedAmount: null,
  lines: [
    { name: 'Електрика', amount: 18000 },
    { name: 'Газ', amount: 9000 },
  ],
};

describe('getOverheadMonth', () => {
  test('a month never saved starts empty with the default split from settings', async () => {
    await updateSettings({ defaultDistribution: 'by_price' });

    expect(await getOverheadMonth('2026-10')).toEqual({
      month: '2026-10',
      distribution: 'by_price',
      percentBp: null,
      fixedAmount: null,
      lines: [],
      closedAt: null,
      saved: false,
      copiedFrom: null,
    });
  });

  test('a new month is filled in from the latest earlier saved month', async () => {
    await saveOverheadMonth('2026-08', { ...october, lines: [{ name: 'Старе', amount: 1 }] });
    await saveOverheadMonth('2026-10', { ...october, distribution: 'percent', percentBp: 1250 });

    expect(await getOverheadMonth('2026-12')).toMatchObject({
      distribution: 'percent',
      percentBp: 1250,
      lines: october.lines,
      saved: false,
      copiedFrom: '2026-10',
    });
  });

  test('never copies from a later month', async () => {
    await saveOverheadMonth('2026-12', october);

    expect(await getOverheadMonth('2026-11')).toMatchObject({ lines: [], copiedFrom: null });
  });
});

describe('saveOverheadMonth', () => {
  test('stores the month with its lines in order', async () => {
    const now = new Date('2026-10-30T10:00:00Z');
    await saveOverheadMonth('2026-10', october, now);

    expect(await getOverheadMonth('2026-10')).toEqual({
      month: '2026-10',
      ...october,
      closedAt: null,
      saved: true,
      copiedFrom: null,
    });
  });

  test('replaces the lines on a second save', async () => {
    await saveOverheadMonth('2026-10', october);
    await saveOverheadMonth('2026-10', { ...october, lines: [{ name: 'Інтернет', amount: 5000 }] });

    expect((await getOverheadMonth('2026-10')).lines).toEqual([{ name: 'Інтернет', amount: 5000 }]);
  });

  test.each<[string, Partial<OverheadMonthInput>]>([
    ['a line without a name', { lines: [{ name: ' ', amount: 1 }] }],
    ['a negative amount', { lines: [{ name: 'Газ', amount: -1 }] }],
    ['percent mode without a percent', { distribution: 'percent', percentBp: null }],
    ['fixed mode without an amount', { distribution: 'fixed_per_order', fixedAmount: null }],
  ])('rejects %s', async (_case, patch) => {
    await expect(saveOverheadMonth('2026-10', { ...october, ...patch })).rejects.toThrow();
  });

  test('rejects a malformed month key', async () => {
    await expect(saveOverheadMonth('2026-13', october)).rejects.toThrow();
  });
});

describe('closing a month', () => {
  test('a closed month cannot be edited until reopened', async () => {
    await saveOverheadMonth('2026-10', october);
    const closedAt = new Date('2026-11-01T09:00:00Z');

    await closeOverheadMonth('2026-10', closedAt);
    expect((await getOverheadMonth('2026-10')).closedAt).toEqual(closedAt);
    await expect(saveOverheadMonth('2026-10', october)).rejects.toBeInstanceOf(MonthClosedError);

    await reopenOverheadMonth('2026-10');
    await saveOverheadMonth('2026-10', { ...october, lines: [] });
    expect((await getOverheadMonth('2026-10')).lines).toEqual([]);
  });

  test('a month must be saved before it is closed', async () => {
    await expect(closeOverheadMonth('2026-10')).rejects.toThrow(/2026-10/);
  });
});

describe('overheadConfig', () => {
  test('weight and price splits use the total of the lines', () => {
    expect(overheadConfig(october)).toEqual({ distribution: 'by_weight', totalAmount: 27000 });
    expect(overheadConfig({ ...october, distribution: 'by_price' })).toEqual({
      distribution: 'by_price',
      totalAmount: 27000,
    });
  });

  test('percent converts basis points to a percent', () => {
    expect(overheadConfig({ ...october, distribution: 'percent', percentBp: 1250 })).toEqual({
      distribution: 'percent',
      percent: 12.5,
    });
  });

  test('fixed per order', () => {
    expect(overheadConfig({ ...october, distribution: 'fixed_per_order', fixedAmount: 1500 })).toEqual({
      distribution: 'fixed_per_order',
      fixedAmount: 1500,
    });
  });
});
