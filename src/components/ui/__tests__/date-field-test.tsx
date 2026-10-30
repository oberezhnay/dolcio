import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithSettings } from '@/test/render';

import { DateField } from '../date-field';

describe('<DateField />', () => {
  test('opens a month grid on the chosen date and returns the tapped day', async () => {
    const onChange = jest.fn();
    await renderWithSettings(
      <DateField label="Дата видачі" value={new Date(2026, 10, 8)} onChange={onChange} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Дата видачі: 8 листопада 2026' }));
    expect(screen.getByText('листопад 2026')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '12 листопада 2026' }));

    expect(onChange).toHaveBeenCalledWith(new Date(2026, 10, 12));
    expect(screen.queryByText('листопад 2026')).toBeNull();
  });

  test('shows a placeholder without a date', async () => {
    await renderWithSettings(<DateField label="Дата видачі" value={null} onChange={() => {}} />);

    expect(screen.getByRole('button', { name: 'Дата видачі: Оберіть дату' })).toBeOnTheScreen();
  });
});
