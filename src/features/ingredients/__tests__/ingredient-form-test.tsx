import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import i18n from '@/i18n';

import { toFormValues } from '../form-values';
import { IngredientForm } from '../ingredient-form';

beforeAll(() => i18n.changeLanguage('uk'));

function renderForm(onSubmit = jest.fn()) {
  return render(
    <IngredientForm
      initialValues={toFormValues(undefined, 'uk')}
      currency="RON"
      onSubmit={onSubmit}
      onCancel={() => {}}
    />,
  );
}

describe('<IngredientForm />', () => {
  test('submits the converted values', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Борошно');
    await fireEvent.changeText(screen.getByLabelText('Розмір упаковки'), '1');
    await fireEvent.press(screen.getByRole('tab', { name: 'кг' }));
    await fireEvent.changeText(screen.getByLabelText('Ціна упаковки'), '4,50');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: 'Борошно',
        unit: 'g',
        packageSize: 1000,
        packagePrice: 450,
      }),
    );
  });

  test('shows translated errors and does not submit invalid values', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText('Введіть назву')).toBeOnTheScreen();
    expect(screen.getByText('Введіть кількість більшу за 0')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('shows the currency next to the price', async () => {
    await renderForm();

    expect(screen.getByText('RON')).toBeOnTheScreen();
  });
});
