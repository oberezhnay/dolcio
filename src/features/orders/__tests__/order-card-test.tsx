import { fireEvent, screen } from '@testing-library/react-native';

import type { OrderDetails } from '@/services/order-service';
import { renderWithSettings } from '@/test/render';

import { OrderCard } from '../order-card';

function order(patch: Partial<OrderDetails> = {}): OrderDetails {
  return {
    id: 'o1',
    clientName: 'Олександра Коваленко',
    clientContact: '+380 67 123 45 67',
    dueAt: new Date(2026, 10, 8, 14, 0),
    status: 'confirmed',
    source: 'manual',
    price: 65000,
    prepayment: 20000,
    paid: false,
    packagingCost: 1800,
    notes: 'Без горіхів',
    directCost: 30230,
    directFrozen: false,
    overheadShare: 4215,
    costCalculatedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    packaging: [],
    lines: [
      {
        assortmentItemId: 'cake',
        name: 'Торт «Медовик»',
        saleUnit: 'kg',
        unitWeight: null,
        amount: 2.5,
        price: 45000,
        ingredients: [],
      },
      {
        assortmentItemId: 'cupcakes',
        name: 'Капкейки ванільні',
        saleUnit: 'pcs',
        unitWeight: 80,
        amount: 12,
        price: 11200,
        ingredients: [],
      },
    ],
    decor: [{ decorId: null, name: 'Ягоди свіжі', qty: 1, unitCost: 4500 }],
    ...patch,
  };
}

function renderCard(o: OrderDetails, handlers: Partial<React.ComponentProps<typeof OrderCard>> = {}) {
  return renderWithSettings(
    <OrderCard
      order={o}
      onEdit={jest.fn()}
      onStatus={jest.fn()}
      onPaid={jest.fn()}
      {...handlers}
    />,
  );
}

describe('<OrderCard />', () => {
  test('shows status, pickup, client, contents and totals', async () => {
    await renderCard(order());

    expect(screen.getByText('Підтверджено')).toBeOnTheScreen();
    expect(screen.getByText('8 листопада, 14:00')).toBeOnTheScreen();
    expect(screen.getByText('Олександра Коваленко')).toBeOnTheScreen();
    expect(screen.getByText('2,5 кг')).toBeOnTheScreen();
    expect(screen.getByText('12 шт')).toBeOnTheScreen();
    expect(screen.getByText('Ягоди свіжі ×1')).toBeOnTheScreen();
    expect(screen.getByText('Без горіхів')).toBeOnTheScreen();
    // cost 302,30 + 42,15 = 344,45; profit 305,55; margin 47 %
    expect(screen.getByText(/^344,45\sRON$/)).toBeOnTheScreen();
    expect(screen.getByText(/^305,55\sRON$/)).toBeOnTheScreen();
    expect(screen.getByText(' · маржа 47%')).toBeOnTheScreen();
  });

  test('lists the boxes in the composition', async () => {
    await renderCard(
      order({ packaging: [{ packagingId: 'b1', name: 'Коробка 20×20', qty: 2, unitCost: 1200 }] }),
    );

    expect(screen.getByText('Коробка 20×20 ×2')).toBeOnTheScreen();
    expect(screen.getByText(/^24,00\sRON$/)).toBeOnTheScreen();
    expect(screen.getByText('Інша упаковка')).toBeOnTheScreen();
  });

  test('breaks the cost into direct cost and overhead', async () => {
    await renderCard(order());

    expect(screen.getByText('Пряма собівартість')).toBeOnTheScreen();
    expect(screen.getByText(/^302,30\sRON$/)).toBeOnTheScreen();
    expect(screen.getByText('Накладні')).toBeOnTheScreen();
    expect(screen.getByText(/^42,15\sRON$/)).toBeOnTheScreen();
  });

  test('a loss is shown as negative profit', async () => {
    await renderCard(order({ price: 20000 }));

    // 200,00 − 344,45
    expect(screen.getByText(/^[−-]144,45\sRON$/)).toBeOnTheScreen();
  });

  test('shows what is left to pay and marks the order paid', async () => {
    const onPaid = jest.fn();
    // 650,00 − 150,00 (a balance of 450,00 would clash with the cake's line price)
    await renderCard(order({ prepayment: 15000 }), { onPaid });

    expect(screen.getByText(/^500,00\sRON$/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Оплачено' }));

    expect(onPaid).toHaveBeenCalledWith(true);
  });

  test('a paid order says so and can be unmarked', async () => {
    const onPaid = jest.fn();
    await renderCard(order({ paid: true }), { onPaid });

    expect(screen.getByText('Оплачено повністю')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Позначити як неоплачене' }));

    expect(onPaid).toHaveBeenCalledWith(false);
  });

  test.each([
    ['pending', 'Підтвердити', 'confirmed'],
    ['confirmed', 'В роботу', 'in_progress'],
    ['in_progress', 'Готово', 'done'],
  ] as const)('a %s order offers “%s”', async (status, label, next) => {
    const onStatus = jest.fn();
    await renderCard(order({ status }), { onStatus });

    await fireEvent.press(screen.getByRole('button', { name: label }));

    expect(onStatus).toHaveBeenCalledWith(next);
  });

  test('cancelling asks first', async () => {
    const onStatus = jest.fn();
    await renderCard(order(), { onStatus });

    await fireEvent.press(screen.getByRole('button', { name: 'Скасувати замовлення' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Скасувати замовлення' }).at(-1)!);

    expect(onStatus).toHaveBeenCalledWith('cancelled');
  });

  test('a done order cannot be edited but can go back to work', async () => {
    const onStatus = jest.fn();
    await renderCard(order({ status: 'done' }), { onStatus });

    expect(screen.queryByRole('button', { name: 'Редагувати' })).toBeNull();
    expect(screen.getByText('Готове замовлення не редагується: його собівартість зафіксовано.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Повернути в роботу' }));

    expect(onStatus).toHaveBeenCalledWith('in_progress');
  });

  test('a cancelled order can be restored', async () => {
    const onStatus = jest.fn();
    await renderCard(order({ status: 'cancelled' }), { onStatus });

    await fireEvent.press(screen.getByRole('button', { name: 'Відновити' }));

    expect(onStatus).toHaveBeenCalledWith('confirmed');
  });

  test('offers a call for a phone number', async () => {
    await renderCard(order());

    expect(screen.getByRole('button', { name: 'Подзвонити' })).toBeOnTheScreen();
  });

  test('offers no call for a messenger handle', async () => {
    await renderCard(order({ clientContact: '@olexandra' }));

    expect(screen.queryByRole('button', { name: 'Подзвонити' })).toBeNull();
    expect(screen.getByText('@olexandra')).toBeOnTheScreen();
  });
});
