import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from '../text-field';

describe('<TextField />', () => {
  test('is labelled and reports changes', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Клієнт" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Клієнт'), 'Олександра');

    expect(onChangeText).toHaveBeenCalledWith('Олександра');
  });

  test('shows the unit next to the value', async () => {
    await render(<TextField label="Кількість" value="625" unit="г" onChangeText={() => {}} />);

    expect(screen.getByText('г')).toBeOnTheScreen();
  });

  test('shows the error instead of the help text', async () => {
    await render(
      <TextField
        label="Ціна"
        value="0"
        help="Ціна для клієнта"
        error="Введіть суму більшу за 0"
        onChangeText={() => {}}
      />,
    );

    expect(screen.getByText('Введіть суму більшу за 0')).toBeOnTheScreen();
    expect(screen.queryByText('Ціна для клієнта')).toBeNull();
  });
});
