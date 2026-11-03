import { fireEvent, screen, within } from '@testing-library/react-native';

import type { ProfitOrder } from '@/domain/profit';
import { formatMoney } from '@/i18n/format';
import { DEFAULT_SETTINGS } from '@/providers/settings-context';
import { renderWithSettings } from '@/test/render';
import { colors } from '@/theme/tokens';

import { ProfitView } from '../profit-view';
import { useProfitData, type ProfitData } from '../use-profit-data';

jest.mock('../use-profit-data');

// the 4th of November 2026
const NOW = new Date(2026, 10, 4, 12, 0);
const money = (minor: number) => formatMoney(minor, DEFAULT_SETTINGS.currency, 'uk');

function order(
  id: string,
  clientName: string,
  dueAt: Date,
  price: number,
  directCost: number,
  overheadShare: number,
  status: ProfitOrder['status'] = 'done',
): ProfitOrder {
  return { id, clientName, status, dueAt, price, directCost, overheadShare };
}

// profit 50 000 (50 %) and 15 000 (30 %): revenue 150 000, cost 85 000, overhead 15 000, profit 65 000 (43 %)
const anna = order('a', 'Анна', new Date(2026, 10, 3, 10), 100000, 40000, 10000);
const bohdan = order('b', 'Богдан', new Date(2026, 10, 20, 10), 50000, 30000, 5000);

function setData(overrides: Partial<ProfitData> = {}) {
  (useProfitData as jest.Mock).mockReturnValue({
    loaded: true,
    orders: [],
    closedMonths: new Set<string>(['2026-11']),
    ...overrides,
  });
}

const handlers = () => ({ onOpenOrder: jest.fn(), onOpenOverhead: jest.fn() });

async function renderView(props = handlers()) {
  await renderWithSettings(<ProfitView {...props} />);
  return props;
}

function statRows() {
  return within(screen.getByTestId('profit-card')).getAllByTestId('profit-stat');
}

beforeEach(() => {
  jest.useFakeTimers({
    now: NOW,
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask'],
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('<ProfitView />', () => {
  test('opens on the current month', async () => {
    setData({ orders: [anna, bohdan] });
    await renderView();

    expect(screen.getByText('листопад 2026')).toBeOnTheScreen();
    expect(screen.getByText('Анна')).toBeOnTheScreen();
  });

  test('the arrows change the month and the figures', async () => {
    setData({
      orders: [anna, order('c', 'Сергій', new Date(2026, 9, 15, 10), 80000, 30000, 0)],
      closedMonths: new Set(['2026-10', '2026-11']),
    });
    await renderView();

    await fireEvent.press(screen.getByRole('button', { name: 'Попередній місяць' }));
    expect(screen.getByText('жовтень 2026')).toBeOnTheScreen();
    expect(screen.getByText('Сергій')).toBeOnTheScreen();
    expect(screen.queryByText('Анна')).toBeNull();
    expect(within(statRows()[1]).getByText(money(80000))).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Наступний місяць' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Наступний місяць' }));
    expect(screen.getByText('грудень 2026')).toBeOnTheScreen();
    expect(screen.getByText('У цьому місяці немає виконаних замовлень')).toBeOnTheScreen();
  });

  test('the card shows the five rows in order with the month figures', async () => {
    setData({ orders: [anna, bohdan] });
    await renderView();

    expect(within(screen.getByTestId('profit-card')).getByTestId('profit-total')).toHaveTextContent(money(65000));
    const texts = statRows().map((row) =>
      within(row)
        .getAllByText(/./)
        .map((node) => node.props.children),
    );
    expect(texts).toEqual([
      ['Маржа', '43%'],
      ['Виручка', money(150000)],
      ['Собівартість', money(85000)],
      ['Накладні', money(15000)],
      ['Виконано', '2'],
    ]);
  });

  test('leaves out a done order of another month and a cancelled one', async () => {
    setData({
      orders: [
        anna,
        order('x', 'Інший місяць', new Date(2026, 9, 31, 10), 90000, 1000, 0),
        order('y', 'Скасоване', new Date(2026, 10, 5, 10), 70000, 1000, 0, 'cancelled'),
      ],
    });
    await renderView();

    expect(screen.queryByText('Інший місяць')).toBeNull();
    expect(screen.queryByText('Скасоване')).toBeNull();
    const rows = statRows();
    expect(within(rows[1]).getByText(money(100000))).toBeOnTheScreen();
    expect(within(rows[4]).getByText('1')).toBeOnTheScreen();
  });

  test('a row shows client, date, price, profit and margin, and opens the order', async () => {
    setData({ orders: [anna] });
    const { onOpenOrder } = await renderView();

    const row = screen.getByTestId('profit-row-a');
    expect(within(row).getByText('Анна')).toBeOnTheScreen();
    expect(within(row).getByText('3 листопада')).toBeOnTheScreen();
    expect(within(row).getByText(money(100000))).toBeOnTheScreen();
    expect(within(row).getByText(money(50000))).toBeOnTheScreen();
    expect(within(row).getByText('50%')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Анна'));
    expect(onOpenOrder).toHaveBeenCalledWith('a');
  });

  test('a loss has a minus sign and the danger color, a profit the success color', async () => {
    setData({ orders: [anna, order('l', 'Збиток', new Date(2026, 10, 10, 10), 20000, 25000, 0)] });
    await renderView();

    const loss = screen.getByTestId('profit-row-l');
    expect(within(loss).getByText('−' + money(5000))).toHaveStyle({ color: colors.light.danger });
    expect(within(loss).getByText('−25%')).toHaveStyle({ color: colors.light.danger });
    expect(within(screen.getByTestId('profit-row-a')).getByText(money(50000))).toHaveStyle({
      color: colors.light.success,
    });
  });

  test('a negative month profit is shown in the danger color with a minus sign', async () => {
    setData({ orders: [order('l', 'Збиток', new Date(2026, 10, 10, 10), 20000, 25000, 0)] });
    await renderView();

    const total = screen.getByTestId('profit-total');
    expect(total).toHaveTextContent('−' + money(5000));
    expect(total).toHaveStyle({ color: colors.light.danger });
    expect(within(statRows()[0]).getByText('−25%')).toHaveStyle({ color: colors.light.danger });
  });

  test('zero revenue shows a dash for the margin', async () => {
    setData({ orders: [order('z', 'Подарунок', new Date(2026, 10, 10, 10), 0, 1000, 0)] });
    await renderView();

    expect(within(statRows()[0]).getByText('–')).toBeOnTheScreen();
    expect(within(screen.getByTestId('profit-row-z')).getByText('–')).toBeOnTheScreen();
  });

  test('an empty month shows the empty state and no list', async () => {
    setData({ orders: [] });
    await renderView();

    expect(screen.getByText('У цьому місяці немає виконаних замовлень')).toBeOnTheScreen();
    expect(screen.queryByTestId('profit-list')).toBeNull();
  });

  test('a month that is not closed shows the banner, whose button opens the overhead', async () => {
    setData({ orders: [anna], closedMonths: new Set() });
    const { onOpenOverhead } = await renderView();

    expect(screen.getByText('Місяць не закрито, цифри попередні')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Закрити місяць' }));
    expect(onOpenOverhead).toHaveBeenCalledWith('2026-11');
  });

  test('a month without done orders shows no banner', async () => {
    setData({ orders: [], closedMonths: new Set() });
    await renderView();

    expect(screen.queryByText('Місяць не закрито, цифри попередні')).toBeNull();
  });

  test('a closed month shows no banner', async () => {
    setData({ orders: [anna], closedMonths: new Set(['2026-11']) });
    await renderView();

    expect(screen.queryByText('Місяць не закрито, цифри попередні')).toBeNull();
  });

  test('shows nothing until the data has loaded', async () => {
    setData({ loaded: false, orders: [anna], closedMonths: new Set() });
    await renderView();

    expect(screen.queryByText('листопад 2026')).toBeNull();
    expect(screen.queryByText('Анна')).toBeNull();
  });
});
