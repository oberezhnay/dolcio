import { randomUUID } from 'expo-crypto';

/** New record id (UUID v4), PLAN.md §2, IDs. */
export function newId(): string {
  return randomUUID();
}
