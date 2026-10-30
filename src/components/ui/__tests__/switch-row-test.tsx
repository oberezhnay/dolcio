import { fireEvent, render, screen } from '@testing-library/react-native';

import { SwitchRow } from '../switch-row';

describe('<SwitchRow />', () => {
  test('is a labelled switch that reports the new value', async () => {
    const onChange = jest.fn();
    await render(<SwitchRow label="Оплачено повністю" value={false} onChange={onChange} />);

    const control = screen.getByRole('switch', { name: 'Оплачено повністю' });
    expect(control).not.toBeChecked();

    await fireEvent(control, 'valueChange', true);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
