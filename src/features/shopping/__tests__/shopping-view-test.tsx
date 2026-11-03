import { act, fireEvent, screen, within } from '@testing-library/react-native';

import type { ShoppingOrder } from '@/domain/shopping';
import type { OrderStatus } from '@/domain/types';
import { renderWithSettings } from '@/test/render';

import { ShoppingView } from '../shopping-view';
import { useShoppingData, type ShoppingData } from '../use-shopping-data';

jest.mock('../use-shopping-data');

let focusCallback: (() => void) | undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => {
    focusCallback = callback;
  },
}));

// Wednesday; this week is Nov 2 - Nov 8, next week Nov 9 - Nov 15
const NOW = new Date(2026, 10, 4, 12, 0);

function ingredient(id: string, name: string, stockQty: number | null, archivedAt: Date | null = null) {
  return { id, name, unit: 'g', stockQty, archivedAt };
}

function order(
  dueAt: Date,
  lines: [string, number][][],
  status: OrderStatus = 'confirmed',
  packaging: { packagingId: string; qty: number }[] = [],
): ShoppingOrder {
  return {
    status,
    dueAt,
    lines: lines.map((line) => new Map(line)),
    decor: [],
    packaging,
  };
}

function setData(overrides: Partial<ShoppingData> & { ingredients?: ReturnType<typeof ingredient>[] }) {
  const { ingredients = [], ...rest } = overrides;
  (useShoppingData as jest.Mock).mockReturnValue({
    loaded: true,
    orders: [],
    decorSpecs: new Map(),
    recipeData: {
      graph: new Map(),
      ingredientsById: new Map(ingredients.map((i) => [i.id, i])),
    },
    packaging: [],
    packagingById: new Map(),
    ...rest,
  });
}

const flour = ingredient('flour', 'Борошно', null);
const sugar = ingredient('sugar', 'Цукор', 100);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask'] });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('<ShoppingView />', () => {
  test('shows totals of counted orders for this week', async () => {
    setData({
      ingredients: [flour],
      orders: [
        order(new Date(2026, 10, 4, 10), [[['flour', 500]]]),
        order(new Date(2026, 10, 8, 18), [[['flour', 400]]], 'in_progress'),
        order(new Date(2026, 10, 10, 10), [[['flour', 300]]]),
      ],
    });
    await renderWithSettings(<ShoppingView />);

    expect(screen.getByText('Замовлень: 2')).toBeOnTheScreen();
    expect(screen.getByText('Борошно')).toBeOnTheScreen();
    expect(screen.getByText('900 г')).toBeOnTheScreen();
  });

  test('follows the clock: a later focus moves this week on', async () => {
    setData({
      ingredients: [flour],
      orders: [
        order(new Date(2026, 10, 4, 10), [[['flour', 500]]]),
        order(new Date(2026, 10, 11, 10), [[['flour', 300]]]),
      ],
    });
    await renderWithSettings(<ShoppingView />);
    expect(screen.getByText('500 г')).toBeOnTheScreen();

    jest.setSystemTime(new Date(2026, 10, 11, 9, 0));
    await act(async () => focusCallback?.());

    expect(screen.getByText('300 г')).toBeOnTheScreen();
    expect(screen.queryByText('500 г')).toBeNull();
  });

  test('shows nothing until the data has loaded', async () => {
    setData({ loaded: false, ingredients: [flour], orders: [] });
    await renderWithSettings(<ShoppingView />);

    expect(screen.queryByText('Немає замовлень за цей період')).toBeNull();
  });

  test('leaves out a done order', async () => {
    setData({
      ingredients: [flour],
      orders: [
        order(new Date(2026, 10, 4, 10), [[['flour', 500]]]),
        order(new Date(2026, 10, 5, 10), [[['flour', 700]]], 'done'),
      ],
    });
    await renderWithSettings(<ShoppingView />);

    expect(screen.getByText('Замовлень: 1')).toBeOnTheScreen();
    expect(screen.getByText('500 г')).toBeOnTheScreen();
  });

  test('shows need, have and buy for an ingredient with stock and a plain total without', async () => {
    setData({
      ingredients: [flour, sugar],
      orders: [order(new Date(2026, 10, 4, 10), [[['flour', 2400], ['sugar', 400]]])],
    });
    await renderWithSettings(<ShoppingView />);

    expect(screen.getByText('2,4 кг')).toBeOnTheScreen();
    expect(screen.getByText('потрібно 400 г · є 100 г')).toBeOnTheScreen();
    expect(screen.getByText('докупити 300 г')).toBeOnTheScreen();
  });

  test('shows "enough" when stock covers the need', async () => {
    setData({
      ingredients: [ingredient('sugar', 'Цукор', 0), ingredient('salt', 'Сіль', 50)],
      orders: [order(new Date(2026, 10, 4, 10), [[['sugar', 200], ['salt', 30]]])],
    });
    await renderWithSettings(<ShoppingView />);

    expect(screen.getByText('докупити 200 г')).toBeOnTheScreen();
    expect(screen.getByText('вистачає')).toBeOnTheScreen();
  });

  test('switches to next week', async () => {
    setData({
      ingredients: [flour],
      orders: [
        order(new Date(2026, 10, 4, 10), [[['flour', 500]]]),
        order(new Date(2026, 10, 10, 10), [[['flour', 300]]]),
      ],
    });
    await renderWithSettings(<ShoppingView />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Наступний тиждень' }));

    expect(screen.getByText('Замовлень: 1')).toBeOnTheScreen();
    expect(screen.getByText('300 г')).toBeOnTheScreen();
    expect(screen.queryByText('500 г')).toBeNull();
  });

  test('shows the invalid-period hint when From is after To', async () => {
    setData({
      ingredients: [flour],
      orders: [order(new Date(2026, 10, 4, 10), [[['flour', 500]]])],
    });
    await renderWithSettings(<ShoppingView />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Свої дати' }));
    await fireEvent.press(screen.getByRole('button', { name: /^З:/ }));
    await fireEvent.press(screen.getByRole('button', { name: '10 листопада 2026' }));

    expect(screen.getByText('Кінцева дата раніше за початкову')).toBeOnTheScreen();
    expect(screen.queryByText('Борошно')).toBeNull();
  });

  test('shows the empty state when nothing is due', async () => {
    setData({ ingredients: [flour], orders: [order(new Date(2026, 10, 20, 10), [[['flour', 500]]])] });
    await renderWithSettings(<ShoppingView />);

    expect(screen.getByText('Немає замовлень за цей період')).toBeOnTheScreen();
    expect(screen.queryByText('Інгредієнти')).toBeNull();
  });

  test('lists boxes with stock', async () => {
    setData({
      orders: [
        order(new Date(2026, 10, 4, 10), [], 'confirmed', [{ packagingId: 'box', qty: 3 }]),
        order(new Date(2026, 10, 5, 10), [], 'confirmed', [{ packagingId: 'box', qty: 2 }]),
      ],
      packagingById: new Map([['box', { id: 'box', name: 'Коробка', stockQty: 4 }]]) as never,
    });
    await renderWithSettings(<ShoppingView />);

    expect(screen.getByText('Упаковка')).toBeOnTheScreen();
    expect(screen.queryByText('Інгредієнти')).toBeNull();
    expect(screen.getByText('Коробка')).toBeOnTheScreen();
    expect(screen.getByText('потрібно 5 шт · є 4 шт')).toBeOnTheScreen();
    expect(screen.getByText('докупити 1 шт')).toBeOnTheScreen();
  });

  test('an archived ingredient used by an order still shows', async () => {
    setData({
      ingredients: [ingredient('old', 'Старий мед', null, new Date(2026, 0, 1))],
      orders: [order(new Date(2026, 10, 4, 10), [[['old', 1500]]])],
    });
    await renderWithSettings(<ShoppingView />);

    const list = screen.getByText('Інгредієнти');
    expect(list).toBeOnTheScreen();
    expect(screen.getByText('Старий мед')).toBeOnTheScreen();
    expect(screen.getByText('1,5 кг')).toBeOnTheScreen();
    expect(within(screen.getByText('Старий мед').parent!.parent!).queryByText('1,5 кг')).not.toBeNull();
  });
});
