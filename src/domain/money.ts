/**
 * Money is stored as integers in minor units (bani / kopiyky).
 * Intermediate calculations stay unrounded; only final amounts go through
 * roundMinor (PLAN.md §2, Rounding).
 */

// Absorbs IEEE 754 error such as 1.005 * 100 === 100.49999999999999.
const EPSILON = 1e-9;

/** Rounds to a whole minor unit, half away from zero. */
export function roundMinor(amount: number): number {
  const rounded = Math.sign(amount) * Math.round(Math.abs(amount) + EPSILON);
  return rounded === 0 ? 0 : rounded;
}
