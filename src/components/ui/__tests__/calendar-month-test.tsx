import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithSettings } from '@/test/render';

import { CalendarMonth } from '../calendar-month';

function renderCalendar(props: Partial<React.ComponentProps<typeof CalendarMonth>> = {}) {
  return renderWithSettings(
    <CalendarMonth month="2026-11" selected={null} onSelect={() => {}} onMonthChange={() => {}} {...props} />,
  );
}

describe('<CalendarMonth />', () => {
  test('shows the month, weekdays from Monday and every day', async () => {
    await renderCalendar();

    expect(screen.getByText('листопад 2026')).toBeOnTheScreen();
    expect(screen.getAllByText(/^(пн|вт|ср|чт|пт|сб|нд)$/).map((n) => n.props.children)).toEqual([
      'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд',
    ]);
    expect(screen.getByRole('button', { name: '30 листопада 2026' })).toBeOnTheScreen();
  });

  test('reports the tapped day', async () => {
    const onSelect = jest.fn();
    await renderCalendar({ onSelect });

    await fireEvent.press(screen.getByRole('button', { name: '8 листопада 2026' }));

    expect(onSelect).toHaveBeenCalledWith(new Date(2026, 10, 8));
  });

  test('marks the selected day', async () => {
    await renderCalendar({ selected: new Date(2026, 10, 8, 14, 0) });

    expect(screen.getByRole('button', { name: '8 листопада 2026' })).toBeSelected();
    expect(screen.getByRole('button', { name: '9 листопада 2026' })).not.toBeSelected();
  });

  test('moves between months', async () => {
    const onMonthChange = jest.fn();
    await renderCalendar({ onMonthChange });

    await fireEvent.press(screen.getByRole('button', { name: 'Наступний місяць' }));
    expect(onMonthChange).toHaveBeenLastCalledWith('2026-12');

    await fireEvent.press(screen.getByRole('button', { name: 'Попередній місяць' }));
    expect(onMonthChange).toHaveBeenLastCalledWith('2026-10');
  });
});
