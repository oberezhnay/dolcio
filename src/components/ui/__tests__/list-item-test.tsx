import { fireEvent, render, screen } from '@testing-library/react-native';

import { ListItem } from '../list-item';

describe('<ListItem />', () => {
  test('shows title, subtitle and value', async () => {
    await render(<ListItem title="Борошно" subtitle="1 кг" value="4,50 RON" />);

    expect(screen.getByText('Борошно')).toBeOnTheScreen();
    expect(screen.getByText('1 кг')).toBeOnTheScreen();
    expect(screen.getByText('4,50 RON')).toBeOnTheScreen();
  });

  test('is a button only when it has onPress', async () => {
    const onPress = jest.fn();
    await render(<ListItem title="Борошно" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: /Борошно/ }));

    expect(onPress).toHaveBeenCalled();
  });
});
