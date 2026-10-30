import { render, screen } from '@testing-library/react-native';

import CalendarTab from '@/app/(tabs)/index';
import i18n from '@/i18n';

beforeAll(() => i18n.changeLanguage('en'));

describe('<CalendarTab />', () => {
  test('shows the placeholder until the calendar is built', async () => {
    await render(<CalendarTab />);

    expect(screen.getByText('Coming soon')).toBeOnTheScreen();
  });
});
