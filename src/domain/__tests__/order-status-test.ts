import { allowedTransitions, canTransition, isEditable, nextStep } from '../order-status';

describe('nextStep', () => {
  test('moves an order forward one step', () => {
    expect(nextStep('pending')).toBe('confirmed');
    expect(nextStep('confirmed')).toBe('in_progress');
    expect(nextStep('in_progress')).toBe('done');
  });

  test('has no next step for finished orders', () => {
    expect(nextStep('done')).toBeNull();
    expect(nextStep('cancelled')).toBeNull();
  });
});

describe('canTransition', () => {
  test('any unfinished order can be cancelled', () => {
    for (const status of ['pending', 'confirmed', 'in_progress'] as const) {
      expect(canTransition(status, 'cancelled')).toBe(true);
    }
  });

  test('a done order can go back to work (undo), not be cancelled', () => {
    expect(canTransition('done', 'in_progress')).toBe(true);
    expect(canTransition('done', 'cancelled')).toBe(false);
  });

  test('a cancelled order can be restored as confirmed', () => {
    expect(allowedTransitions('cancelled')).toEqual(['confirmed']);
  });

  test('steps cannot be skipped', () => {
    expect(canTransition('pending', 'done')).toBe(false);
    expect(canTransition('confirmed', 'done')).toBe(false);
  });
});

describe('isEditable', () => {
  test('only unfinished orders can be edited', () => {
    expect(isEditable('pending')).toBe(true);
    expect(isEditable('in_progress')).toBe(true);
    expect(isEditable('done')).toBe(false);
    expect(isEditable('cancelled')).toBe(false);
  });
});
