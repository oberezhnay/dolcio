import { render, screen } from '@testing-library/react-native';

import i18n from '@/i18n';

import { StatusBadge } from '../status-badge';

describe('<StatusBadge />', () => {
  beforeAll(() => i18n.changeLanguage('uk'));

  test('shows the translated status', async () => {
    await render(<StatusBadge status="in_progress" />);

    expect(screen.getByText('В роботі')).toBeOnTheScreen();
  });
});
