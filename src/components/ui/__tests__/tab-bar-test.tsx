import { fireEvent, render, screen } from '@testing-library/react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { TabBar } from '../tab-bar';

function renderBar(index = 0) {
  const navigateToTab = jest.fn();
  const routes = [
    { key: 'index-1', name: 'index' },
    { key: 'more-1', name: 'more' },
  ];
  const props = {
    state: { index, routes },
    descriptors: {
      'index-1': { options: { title: 'Календар' } },
      'more-1': { options: { title: 'Більше' } },
    },
    emitter: { emit: () => ({ defaultPrevented: false }) },
    navigateToTab,
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
  } as unknown as BottomTabBarProps;

  return { navigateToTab, result: render(<TabBar {...props} />) };
}

describe('<TabBar />', () => {
  test('marks the current tab as selected', async () => {
    const { result } = renderBar(0);
    await result;

    expect(screen.getByRole('tab', { name: 'Календар' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Більше' })).not.toBeSelected();
  });

  test('switches to a tapped tab', async () => {
    const { navigateToTab, result } = renderBar(0);
    await result;

    await fireEvent.press(screen.getByRole('tab', { name: 'Більше' }));

    expect(navigateToTab).toHaveBeenCalledWith('more-1');
  });

  test('does nothing when the current tab is tapped again', async () => {
    const { navigateToTab, result } = renderBar(0);
    await result;

    await fireEvent.press(screen.getByRole('tab', { name: 'Календар' }));

    expect(navigateToTab).not.toHaveBeenCalled();
  });
});
