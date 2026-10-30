import { fireEvent, render, screen } from '@testing-library/react-native';

import { IconButton } from '../icon-button';

describe('<IconButton />', () => {
  test('is a button named by its label, not its icon', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="✕" label="Прибрати Борошно" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Прибрати Борошно' }));

    expect(onPress).toHaveBeenCalled();
  });
});
