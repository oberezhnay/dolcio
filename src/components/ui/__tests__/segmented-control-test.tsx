import { fireEvent, render, screen } from '@testing-library/react-native';

import { SegmentedControl } from '../segmented-control';

const options = [
  { value: 'light', label: 'Світла' },
  { value: 'dark', label: 'Темна' },
] as const;

describe('<SegmentedControl />', () => {
  test('marks the current value as selected', async () => {
    await render(<SegmentedControl options={options} value="dark" onChange={() => {}} />);

    expect(screen.getByRole('tab', { name: 'Темна' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Світла' })).not.toBeSelected();
  });

  test('reports the tapped value', async () => {
    const onChange = jest.fn();
    await render(<SegmentedControl options={options} value="dark" onChange={onChange} />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Світла' }));

    expect(onChange).toHaveBeenCalledWith('light');
  });
});
