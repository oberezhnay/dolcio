import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithSettings } from '@/test/render';

import { Stepper } from '../stepper';

function renderStepper(value: string, onChange = jest.fn(), step = 0.5) {
  return renderWithSettings(
    <Stepper label="Кількість" value={value} onChange={onChange} step={step} unit="кг" />,
  );
}

describe('<Stepper />', () => {
  test('adds and removes one step', async () => {
    const onChange = jest.fn();
    await renderStepper('2,5', onChange);

    await fireEvent.press(screen.getByRole('button', { name: 'Більше: Кількість' }));
    expect(onChange).toHaveBeenLastCalledWith('3');

    await fireEvent.press(screen.getByRole('button', { name: 'Менше: Кількість' }));
    expect(onChange).toHaveBeenLastCalledWith('2');
  });

  test('does not go below one step', async () => {
    const onChange = jest.fn();
    await renderStepper('0,5', onChange);

    await fireEvent.press(screen.getByRole('button', { name: 'Менше: Кількість' }));

    expect(onChange).toHaveBeenLastCalledWith('0,5');
  });

  test('accepts a typed amount', async () => {
    const onChange = jest.fn();
    await renderStepper('2,5', onChange);

    await fireEvent.changeText(screen.getByLabelText('Кількість'), '2,3');

    expect(onChange).toHaveBeenLastCalledWith('2,3');
  });

  test('shows the unit', async () => {
    await renderStepper('12', jest.fn(), 1);

    expect(screen.getByText('кг')).toBeOnTheScreen();
  });
});
