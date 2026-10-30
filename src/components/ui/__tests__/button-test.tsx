import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '../button';

describe('<Button />', () => {
  test('calls onPress when tapped', async () => {
    const onPress = jest.fn();
    await render(<Button label="Зберегти" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Зберегти" onPress={onPress} disabled />);

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Зберегти' })).toBeDisabled();
  });

  test('is busy and not pressable while loading', async () => {
    const onPress = jest.fn();
    await render(<Button label="Зберегти" onPress={onPress} loading />);

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Зберегти' })).toBeBusy();
  });
});
