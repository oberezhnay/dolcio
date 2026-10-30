import type { OrderStatus } from './types';

/**
 * PLAN.md §5, order statuses: pending → confirmed → in_progress → done, or cancelled.
 * A done order may go back to work; a cancelled one may be restored.
 */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['in_progress', 'cancelled'],
  in_progress: ['done', 'cancelled'],
  done: ['in_progress'],
  cancelled: ['confirmed'],
};

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: 'confirmed',
  confirmed: 'in_progress',
  in_progress: 'done',
};

export function allowedTransitions(from: OrderStatus): OrderStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** The forward step offered as the main action on the order card. */
export function nextStep(status: OrderStatus): OrderStatus | null {
  return NEXT[status] ?? null;
}

/** Done and cancelled orders are read-only; their direct cost stays as it was. */
export function isEditable(status: OrderStatus): boolean {
  return status !== 'done' && status !== 'cancelled';
}
