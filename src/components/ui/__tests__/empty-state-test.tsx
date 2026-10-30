import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyState } from '../empty-state';

describe('<EmptyState />', () => {
  test('shows the message and runs the action', async () => {
    const onAction = jest.fn();
    await render(
      <EmptyState title="Ще немає інгредієнтів" actionLabel="Додати" onAction={onAction} />,
    );

    expect(screen.getByText('Ще немає інгредієнтів')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Додати' }));
    expect(onAction).toHaveBeenCalled();
  });
});
