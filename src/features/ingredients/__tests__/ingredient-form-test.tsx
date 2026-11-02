import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import i18n from '@/i18n';

import { IngredientUnitInUseError } from '@/services/ingredient-service';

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
        stockQty: null,
      }),
    );
  });

  test('the stock field is optional: the form saves without it', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    expect(screen.getByLabelText('Є вдома')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Борошно');
    await fireEvent.changeText(screen.getByLabelText('Розмір упаковки'), '1');
    await fireEvent.changeText(screen.getByLabelText('Ціна упаковки'), '4');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ stockQty: null })));
  });

  test('stock is saved in base units of the chosen package unit', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Борошно');
    await fireEvent.changeText(screen.getByLabelText('Розмір упаковки'), '1');
    await fireEvent.press(screen.getByRole('tab', { name: 'кг' }));
    await fireEvent.changeText(screen.getByLabelText('Ціна упаковки'), '4');
    await fireEvent.changeText(screen.getByLabelText('Є вдома'), '0,4');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ stockQty: 400 })));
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

describe('<IngredientForm /> unit in use', () => {
  test('explains why the unit cannot change', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new IngredientUnitInUseError('used'));
    await render(
      <IngredientForm
        initialValues={{ name: 'Масло', packUnit: 'g', packageAmount: '200', price: '13', stock: '' }}
        currency="RON"
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );

    await fireEvent.press(screen.getByRole('tab', { name: 'шт' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(
      await screen.findByText('Інгредієнт уже є в рецептах, тому одиницю змінити не можна'),
    ).toBeOnTheScreen();
  });
});
