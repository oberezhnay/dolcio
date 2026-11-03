/** Units stored in the database (PLAN.md §2, Units). */
export type BaseUnit = 'g' | 'ml' | 'pcs';
/** Units the user may type a quantity in. */
export type PackUnit = 'g' | 'kg' | 'ml' | 'l' | 'pcs';

const TO_BASE: Record<PackUnit, { unit: BaseUnit; factor: number }> = {
  g: { unit: 'g', factor: 1 },
  kg: { unit: 'g', factor: 1000 },
  ml: { unit: 'ml', factor: 1 },
  l: { unit: 'ml', factor: 1000 },
  pcs: { unit: 'pcs', factor: 1 },
};

const LARGE: Partial<Record<BaseUnit, PackUnit>> = { g: 'kg', ml: 'l' };

/** Base quantities are kept to 1/1000 of a unit, enough for a gram or a millilitre. */
export function roundQty(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** 1.5 kg → 1500 g. Converted on save. */
export function toBaseQuantity(amount: number, packUnit: PackUnit): { unit: BaseUnit; qty: number } {
  const { unit, factor } = TO_BASE[packUnit];
  return { unit, qty: roundQty(amount * factor) };
}

/** 1500 g → 1.5 kg, 750 g → 750 g. Pieces are never converted. */
export function toDisplayQuantity(unit: BaseUnit, qty: number): { amount: number; packUnit: PackUnit } {
  const large = LARGE[unit];
  if (large && qty >= 1000) {
    return { amount: roundQty(qty / 1000), packUnit: large };
  }
  return { amount: qty, packUnit: unit };
}
