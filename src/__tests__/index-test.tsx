import { render, screen } from '@testing-library/react-native';

import Index from '@/app/index';

describe('<Index />', () => {
  test('renders the app name', async () => {
    await render(<Index />);

    expect(screen.getByText('Dolcio')).toBeTruthy();
  });
});
