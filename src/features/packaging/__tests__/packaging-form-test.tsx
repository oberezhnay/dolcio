import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderWithSettings } from '@/test/render';

import { toPackagingFormValues } from '../form-values';
import { PackagingForm } from '../packaging-form';

describe('<PackagingForm />', () => {
  test('submits the typed values', async () => {
    const onSubmit = jest.fn();
    await renderWithSettings(
      <PackagingForm
        initialValues={toPackagingFormValues(undefined, 'uk')}
        currency="RON"
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Коробка 20x20');
    await fireEvent.changeText(screen.getByLabelText('Ціна 1 шт'), '12,5');
    await fireEvent.changeText(screen.getByLabelText('Є в наявності'), '5');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ name: 'Коробка 20x20', unitCost: 1250, stockQty: 5 }),
    );
  });

  test('sends a null stock when it is left empty', async () => {
    const onSubmit = jest.fn();
    await renderWithSettings(
      <PackagingForm
        initialValues={toPackagingFormValues(undefined, 'uk')}
        currency="RON"
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Стрічка');
    await fireEvent.changeText(screen.getByLabelText('Ціна 1 шт'), '3');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ name: 'Стрічка', unitCost: 300, stockQty: null }),
    );
  });
});
