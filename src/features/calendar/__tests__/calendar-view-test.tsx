import { fireEvent, screen, within } from '@testing-library/react-native';

import type { OrderStatus } from '@/domain/types';
import type { OrderRow } from '@/services/order-service';
import { renderWithSettings } from '@/test/render';

import { CalendarView, type OrderItemSummary } from '../calendar-view';

function order(id: string, client: string, dueAt: Date, status: OrderStatus = 'confirmed'): OrderRow {
  return {
    id,
    clientName: client,
    clientContact: '',
    dueAt,
    status,
    source: 'manual',
    price: 10000,
    prepayment: 0,
    paid: false,
    packagingCost: 0,
    notes: '',
    directCost: 0,
    directFrozen: false,
    overheadShare: 0,
    costCalculatedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

const NOV_8 = new Date(2026, 10, 8);
const orders = [
  order('a', 'Олександра Коваленко', new Date(2026, 10, 8, 14, 0)),
  order('b', 'Марина Ткачук', new Date(2026, 10, 8, 10, 30), 'in_progress'),
  order('c', 'Скасована Клієнтка', new Date(2026, 10, 8, 12, 0), 'cancelled'),
  order('d', 'Інна', new Date(2026, 10, 9, 9, 0)),
];
const items = new Map<string, OrderItemSummary[]>([
  [
    'a',
    [
      { name: 'Медовик', amount: 2.5, saleUnit: 'kg' },
      { name: 'Капкейки', amount: 12, saleUnit: 'pcs' },
    ],
  ],
  ['b', [{ name: 'Пташка', amount: 1, saleUnit: 'kg' }]],
]);

function renderView(props: Partial<React.ComponentProps<typeof CalendarView>> = {}) {
  return renderWithSettings(
    <CalendarView
      orders={orders}
      itemsByOrder={items}
      selected={NOV_8}
      mode="month"
      onSelect={jest.fn()}
      onModeChange={jest.fn()}
      onOpenOrder={jest.fn()}
      onNewOrder={jest.fn()}
      {...props}
    />,
  );
}

describe('<CalendarView />', () => {
  test('lists what to prepare on the chosen day, by time, without cancelled orders', async () => {
    await renderView();

    expect(screen.getByText('Що готувати · 8 листопада')).toBeOnTheScreen();
    const rows = screen.getAllByRole('button', { name: /^(10:30|14:00)/ });
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Марина Т.')).toBeOnTheScreen();
    expect(within(rows[0]).getByText('В роботі')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('Олександра К.')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('Медовик 2,5 кг · Капкейки 12 шт')).toBeOnTheScreen();
    expect(screen.queryByText('Скасована К.')).toBeNull();
  });

  test('opens an order from the list', async () => {
    const onOpenOrder = jest.fn();
    await renderView({ onOpenOrder });

    await fireEvent.press(screen.getByRole('button', { name: /^14:00/ }));

    expect(onOpenOrder).toHaveBeenCalledWith('a');
  });

  test('says when nothing is planned', async () => {
    await renderView({ selected: new Date(2026, 10, 20) });

    expect(screen.getByText('Нічого не заплановано')).toBeOnTheScreen();
  });

  test('the month grid selects a day', async () => {
    const onSelect = jest.fn();
    await renderView({ onSelect });

    await fireEvent.press(screen.getByRole('button', { name: '9 листопада 2026' }));

    expect(onSelect).toHaveBeenCalledWith(new Date(2026, 10, 9));
  });

  test('the week view shows the seven days of the chosen week', async () => {
    const onSelect = jest.fn();
    await renderView({ mode: 'week', onSelect });

    expect(screen.queryByRole('button', { name: '20 листопада 2026' })).toBeNull();
    expect(screen.getByRole('button', { name: '8 листопада 2026' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: '2 листопада 2026' }));

    expect(onSelect).toHaveBeenCalledWith(new Date(2026, 10, 2));
  });

  test('switches between month and week', async () => {
    const onModeChange = jest.fn();
    await renderView({ onModeChange });

    await fireEvent.press(screen.getByRole('tab', { name: 'Тиждень' }));

    expect(onModeChange).toHaveBeenCalledWith('week');
  });

  test('a new order starts on the chosen day', async () => {
    const onNewOrder = jest.fn();
    await renderView({ onNewOrder });

    await fireEvent.press(screen.getByRole('button', { name: '+ Замовлення' }));

    expect(onNewOrder).toHaveBeenCalledWith(NOV_8);
  });
});
