import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConfirmSheet } from '../confirm-sheet';

function renderSheet(props: Partial<React.ComponentProps<typeof ConfirmSheet>> = {}) {
  return render(
    <ConfirmSheet
      visible
      title="Архівувати інгредієнт?"
      message="Історію замовлень буде збережено."
      confirmLabel="Архівувати"
      cancelLabel="Скасувати"
      onConfirm={() => {}}
      onCancel={() => {}}
      {...props}
    />,
  );
}

describe('<ConfirmSheet />', () => {
  test('confirms', async () => {
    const onConfirm = jest.fn();
    await renderSheet({ onConfirm });

    await fireEvent.press(screen.getByRole('button', { name: 'Архівувати' }));

    expect(onConfirm).toHaveBeenCalled();
  });

  test('cancels', async () => {
    const onCancel = jest.fn();
    await renderSheet({ onCancel });

    await fireEvent.press(screen.getByRole('button', { name: 'Скасувати' }));

    expect(onCancel).toHaveBeenCalled();
  });

  test('renders nothing when hidden', async () => {
    await renderSheet({ visible: false });

    expect(screen.queryByText('Архівувати інгредієнт?')).toBeNull();
  });
});
