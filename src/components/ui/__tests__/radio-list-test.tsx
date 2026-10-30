import { fireEvent, render, screen } from '@testing-library/react-native';

import { RadioList } from '../radio-list';

const options = [
  { value: 'by_weight', label: 'Пропорційно вазі замовлень' },
  { value: 'percent', label: 'Відсоток від прямої собівартості' },
] as const;

describe('<RadioList />', () => {
  test('marks the chosen option as checked', async () => {
    await render(<RadioList label="Як розподіляти" options={options} value="percent" onChange={() => {}} />);

    expect(screen.getByRole('radio', { name: 'Відсоток від прямої собівартості' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Пропорційно вазі замовлень' })).not.toBeChecked();
  });

  test('reports the tapped option', async () => {
    const onChange = jest.fn();
    await render(<RadioList label="Як розподіляти" options={options} value="percent" onChange={onChange} />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Пропорційно вазі замовлень' }));

    expect(onChange).toHaveBeenCalledWith('by_weight');
  });

  test('is a labelled group', async () => {
    await render(<RadioList label="Як розподіляти" options={options} value="percent" onChange={() => {}} />);

    // Not `accessible`, so native screen readers still reach each radio; getByRole skips
    // such containers, hence the lookup by label.
    expect(screen.getByLabelText('Як розподіляти')).toHaveProp('accessibilityRole', 'radiogroup');
  });
});
