import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { OverheadMonthData } from '@/services/overhead-service';
import { renderWithSettings } from '@/test/render';

import { OverheadEditor } from '../overhead-editor';

const draft: OverheadMonthData = {
  month: '2026-11',
  distribution: 'by_weight',
  percentBp: null,
  fixedAmount: null,
  lines: [
    { name: 'Електрика', amount: 18000 },
    { name: 'Газ', amount: 9000 },
  ],
  closedAt: null,
  saved: false,
  copiedFrom: '2026-10',
};

function renderEditor(data: OverheadMonthData, handlers: Partial<React.ComponentProps<typeof OverheadEditor>> = {}) {
  return renderWithSettings(
    <OverheadEditor
      data={data}
      currency="RON"
      onSave={jest.fn()}
      onCloseMonth={jest.fn()}
      onReopenMonth={jest.fn()}
      {...handlers}
    />,
  );
}

describe('<OverheadEditor />', () => {
  test('a draft says where it was copied from and shows the copied costs', async () => {
    await renderEditor(draft);

    expect(screen.getByText('Статті скопійовано з: жовтень 2026. Перевірте й збережіть.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Стаття 1')).toHaveDisplayValue('Електрика');
    expect(screen.getByText(/^270,00\sRON$/)).toBeOnTheScreen();
  });

  test('adds a cost and updates the total', async () => {
    await renderEditor(draft);

    await fireEvent.press(screen.getByRole('button', { name: '+ Додати статтю' }));
    await fireEvent.changeText(screen.getByLabelText('Стаття 3'), 'Інтернет');
    await fireEvent.changeText(screen.getByLabelText('Сума 3'), '50');

    expect(screen.getByText(/^320,00\sRON$/)).toBeOnTheScreen();
  });

  test('removes a cost', async () => {
    await renderEditor(draft);

    await fireEvent.press(screen.getByRole('button', { name: 'Прибрати Газ' }));

    expect(screen.getByText(/^180,00\sRON$/)).toBeOnTheScreen();
  });

  test('saves a percent split in basis points', async () => {
    const onSave = jest.fn();
    await renderEditor(draft, { onSave });

    await fireEvent.press(screen.getByRole('radio', { name: 'Відсоток від прямої собівартості' }));
    expect(screen.getByText('За такого розподілу щомісячні витрати лише для довідки.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Відсоток'), '12,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        distribution: 'percent',
        percentBp: 1250,
        fixedAmount: null,
        lines: [
          { name: 'Електрика', amount: 18000 },
          { name: 'Газ', amount: 9000 },
        ],
      }),
    );
  });

  test('closes a saved month after confirmation', async () => {
    const onCloseMonth = jest.fn();
    await renderEditor({ ...draft, saved: true, copiedFrom: null }, { onCloseMonth });

    await fireEvent.press(screen.getByRole('button', { name: 'Закрити місяць' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Закрити місяць' }).at(-1)!);

    expect(onCloseMonth).toHaveBeenCalled();
  });

  test('a draft cannot be closed', async () => {
    await renderEditor(draft);

    expect(screen.queryByRole('button', { name: 'Закрити місяць' })).toBeNull();
  });

  test('a closed month is read-only and can be reopened', async () => {
    const onReopenMonth = jest.fn();
    await renderEditor({ ...draft, saved: true, copiedFrom: null, closedAt: new Date() }, { onReopenMonth });

    expect(screen.queryByLabelText('Стаття 1')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Зберегти' })).toBeNull();
    expect(screen.getByText('Електрика')).toBeOnTheScreen();
    expect(screen.getByText('Пропорційно вазі замовлень')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Відкрити місяць знову' }));
    expect(onReopenMonth).toHaveBeenCalled();
  });
});
