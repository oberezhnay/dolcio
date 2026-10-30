import { fireEvent, render, screen } from '@testing-library/react-native';

import { SelectField } from '../select-field';

describe('<SelectField />', () => {
  test('announces label and value, and opens on press', async () => {
    const onPress = jest.fn();
    await render(<SelectField label="Рецепт" value="Медовик" placeholder="Оберіть рецепт" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Рецепт: Медовик' }));

    expect(onPress).toHaveBeenCalled();
  });

  test('shows the placeholder without a value', async () => {
    await render(<SelectField label="Рецепт" placeholder="Оберіть рецепт" onPress={() => {}} />);

    expect(screen.getByRole('button', { name: 'Рецепт: Оберіть рецепт' })).toBeOnTheScreen();
  });

  test('shows an error', async () => {
    await render(
      <SelectField label="Рецепт" placeholder="Оберіть рецепт" error="Оберіть рецепт!" onPress={() => {}} />,
    );

    expect(screen.getByText('Оберіть рецепт!')).toBeOnTheScreen();
  });
});
