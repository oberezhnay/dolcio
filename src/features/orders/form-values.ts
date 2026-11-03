import { z } from 'zod';

import { recipeTargetQty, type YieldUnit } from '@/domain/assortment';
import { parseTime, withTime } from '@/domain/calendar';
import { orderDirectCost } from '@/domain/cost';
import { roundMinor } from '@/domain/money';
import { expandRecipe } from '@/domain/scaling';
import type { Id, IngredientPrice, Recipe } from '@/domain/types';
import type { Language } from '@/i18n/language';
import {
  formatDecimalInput,
  formatMoneyInput,
  parseDecimal,
  parseMoney,
} from '@/i18n/number-input';
import type { AssortmentItem } from '@/services/assortment-service';
import type { OrderDetails, OrderInput } from '@/services/order-service';

export interface OrderLineFormValue {
  assortmentItemId: Id;
  /** kg or pieces, as typed */
  amount: string;
  price: string;
  /** the order's own recipe copy, base units */
  ingredients: { ingredientId: Id; qty: string }[];
}

export interface OrderDecorFormValue {
  decorId: Id | null;
  name: string;
  qty: string;
  unitCost: string;
}

export interface OrderPackagingFormValue {
  packagingId: Id;
  name: string;
  qty: string;
  unitCost: string;
}

/** The form works with strings as typed; see toOrderInput for the conversion. */
export interface OrderFormValues {
  clientName: string;
  clientContact: string;
  /** the day; the time is typed separately */
  dueDate: Date | null;
  dueTime: string;
  lines: OrderLineFormValue[];
  decor: OrderDecorFormValue[];
  packaging: OrderPackagingFormValue[];
  packagingCost: string;
  price: string;
  /** true until the price is typed by hand: the price follows suggestedPrice() */
  priceAuto: boolean;
  prepayment: string;
  paid: boolean;
  notes: string;
}

/** Quantities in the copy keep two decimals: enough for grams, readable for pieces. */
function qtyText(qty: number, language: Language): string {
  return formatDecimalInput(Math.round(qty * 100) / 100, language);
}

/** A new line: the recipe scaled to `amount` and the default price × amount. */
export function newLine(
  item: AssortmentItem,
  recipe: { id: Id; yieldUnit: YieldUnit },
  amount: number,
  graph: ReadonlyMap<Id, Recipe>,
  language: Language,
): OrderLineFormValue {
  const target = recipeTargetQty(item, recipe.yieldUnit, amount);
  return {
    assortmentItemId: item.id,
    amount: formatDecimalInput(amount, language),
    price: formatMoneyInput(roundMinor(item.defaultPrice * amount), language),
    ingredients: [...expandRecipe(recipe.id, target, graph)].map(([ingredientId, qty]) => ({
      ingredientId,
      qty: qtyText(qty, language),
    })),
  };
}

/**
 * A new amount scales the current copy (hand edits stay in proportion) and
 * reprices the line from the default price.
 */
export function rescaleLine(
  line: OrderLineFormValue,
  amount: string,
  item: AssortmentItem,
  language: Language,
): OrderLineFormValue {
  const before = parseDecimal(line.amount);
  const after = parseDecimal(amount);
  if (before === null || after === null || before <= 0 || after <= 0) {
    return { ...line, amount };
  }
  const ratio = after / before;
  return {
    ...line,
    amount,
    price: formatMoneyInput(roundMinor(item.defaultPrice * after), language),
    ingredients: line.ingredients.map((ingredient) => {
      const qty = parseDecimal(ingredient.qty);
      return qty === null ? ingredient : { ...ingredient, qty: qtyText(qty * ratio, language) };
    }),
  };
}

/** "Скинути до рецепта": the template scaled to the line's current amount. */
export function resetLineRecipe(
  line: OrderLineFormValue,
  item: AssortmentItem,
  recipe: { id: Id; yieldUnit: YieldUnit },
  graph: ReadonlyMap<Id, Recipe>,
  language: Language,
): OrderLineFormValue {
  const amount = parseDecimal(line.amount);
  if (amount === null || amount <= 0) return line;
  return { ...newLine(item, recipe, amount, graph, language), amount: line.amount, price: line.price };
}

function moneyOrZero(text: string): number {
  const value = parseMoney(text);
  return value !== null && value >= 0 ? value : 0;
}

function decorCost(decor: OrderDecorFormValue[]): number {
  return decor.reduce((sum, item) => {
    const qty = parseDecimal(item.qty);
    return qty !== null && qty > 0 ? sum + qty * moneyOrZero(item.unitCost) : sum;
  }, 0);
}

function boxesCost(packaging: OrderPackagingFormValue[]): number {
  return packaging.reduce((sum, item) => {
    const qty = parseDecimal(item.qty);
    return qty !== null && qty > 0 ? sum + qty * moneyOrZero(item.unitCost) : sum;
  }, 0);
}

/** Line prices + decor + boxes + other packaging, minor units. */
export function suggestedPrice(values: OrderFormValues): number {
  const lines = values.lines.reduce((sum, line) => sum + moneyOrZero(line.price), 0);
  return roundMinor(lines + decorCost(values.decor) + boxesCost(values.packaging) + moneyOrZero(values.packagingCost));
}

function positive(text: string) {
  const value = parseDecimal(text);
  return value !== null && value > 0;
}

function positiveInteger(text: string) {
  const value = parseDecimal(text);
  return value !== null && Number.isInteger(value) && value > 0;
}

function nonNegativeMoney(text: string) {
  const value = parseMoney(text);
  return value !== null && value >= 0;
}

function optionalMoney(text: string) {
  return text.trim() === '' || nonNegativeMoney(text);
}

// Messages are i18n keys, translated where they are shown.
export const orderFormSchema = z
  .object({
    clientName: z.string().trim().min(1, 'orders.errors.client'),
    clientContact: z.string(),
    dueDate: z.date().nullable(),
    dueTime: z.string(),
    lines: z
      .array(
        z.object({
          assortmentItemId: z.string(),
          amount: z.string().refine(positive, 'orders.errors.amount'),
          price: z.string().refine(nonNegativeMoney, 'orders.errors.price'),
          ingredients: z.array(
            z.object({
              ingredientId: z.string(),
              qty: z.string().refine((text) => (parseDecimal(text) ?? -1) >= 0, 'orders.errors.qty'),
            }),
          ),
        }),
      )
      .min(1, 'orders.errors.lines'),
    decor: z.array(
      z.object({
        decorId: z.string().nullable(),
        name: z.string().trim().min(1, 'orders.errors.decorName'),
        qty: z.string().refine(positive, 'orders.errors.amount'),
        unitCost: z.string().refine(nonNegativeMoney, 'orders.errors.price'),
      }),
    ),
    packaging: z.array(
      z.object({
        packagingId: z.string(),
        name: z.string(),
        qty: z.string().refine(positiveInteger, 'orders.errors.amount'),
        unitCost: z.string().refine(nonNegativeMoney, 'orders.errors.price'),
      }),
    ),
    packagingCost: z.string().refine(optionalMoney, 'orders.errors.price'),
    price: z.string(),
    priceAuto: z.boolean(),
    prepayment: z.string().refine(optionalMoney, 'orders.errors.prepayment'),
    paid: z.boolean(),
    notes: z.string(),
  })
  .superRefine((values, ctx) => {
    if (!values.dueDate) {
      ctx.addIssue({ code: 'custom', path: ['dueDate'], message: 'orders.errors.date' });
    }
    if (!parseTime(values.dueTime)) {
      ctx.addIssue({ code: 'custom', path: ['dueTime'], message: 'orders.errors.time' });
    }
    if (!values.priceAuto && !nonNegativeMoney(values.price)) {
      ctx.addIssue({ code: 'custom', path: ['price'], message: 'orders.errors.price' });
    }
  });

/** The price the order will be saved with. */
export function effectivePrice(values: OrderFormValues): number {
  return values.priceAuto ? suggestedPrice(values) : moneyOrZero(values.price);
}

/** Validated form values → service input (minor units, base units). */
export function toOrderInput(values: OrderFormValues): OrderInput {
  return {
    clientName: values.clientName.trim(),
    clientContact: values.clientContact.trim(),
    dueAt: withTime(values.dueDate!, parseTime(values.dueTime)!),
    price: effectivePrice(values),
    prepayment: moneyOrZero(values.prepayment),
    paid: values.paid,
    packagingCost: moneyOrZero(values.packagingCost),
    notes: values.notes.trim(),
    lines: values.lines.map((line) => ({
      assortmentItemId: line.assortmentItemId,
      amount: parseDecimal(line.amount) ?? 0,
      price: moneyOrZero(line.price),
      ingredients: line.ingredients.map((i) => ({ ingredientId: i.ingredientId, qty: parseDecimal(i.qty) ?? 0 })),
    })),
    decor: values.decor.map((item) => ({
      decorId: item.decorId,
      name: item.name.trim(),
      qty: parseDecimal(item.qty) ?? 0,
      unitCost: moneyOrZero(item.unitCost),
    })),
    packaging: values.packaging.map((item) => ({
      packagingId: item.packagingId,
      qty: parseDecimal(item.qty) ?? 0,
      unitCost: moneyOrZero(item.unitCost),
    })),
  };
}

export function toOrderFormValues(order: OrderDetails | undefined, language: Language): OrderFormValues {
  if (!order) {
    return {
      clientName: '',
      clientContact: '',
      dueDate: null,
      dueTime: '',
      lines: [],
      decor: [],
      packaging: [],
      packagingCost: '',
      price: '',
      priceAuto: true,
      prepayment: '',
      paid: false,
      notes: '',
    };
  }
  const due = order.dueAt;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    clientName: order.clientName,
    clientContact: order.clientContact,
    dueDate: new Date(due.getFullYear(), due.getMonth(), due.getDate()),
    dueTime: `${pad(due.getHours())}:${pad(due.getMinutes())}`,
    lines: order.lines.map((line) => ({
      assortmentItemId: line.assortmentItemId,
      amount: formatDecimalInput(line.amount, language),
      price: formatMoneyInput(line.price, language),
      ingredients: line.ingredients.map((i) => ({ ingredientId: i.ingredientId, qty: qtyText(i.qty, language) })),
    })),
    decor: order.decor.map((item) => ({
      decorId: item.decorId,
      name: item.name,
      qty: formatDecimalInput(item.qty, language),
      unitCost: formatMoneyInput(item.unitCost, language),
    })),
    packaging: order.packaging.map((item) => ({
      packagingId: item.packagingId,
      name: item.name,
      qty: formatDecimalInput(item.qty, language),
      unitCost: formatMoneyInput(item.unitCost, language),
    })),
    packagingCost: order.packagingCost ? formatMoneyInput(order.packagingCost, language) : '',
    // a saved price was agreed with the client: it no longer follows the lines
    price: formatMoneyInput(order.price, language),
    priceAuto: false,
    prepayment: order.prepayment ? formatMoneyInput(order.prepayment, language) : '',
    paid: order.paid,
    notes: order.notes,
  };
}

export interface OrderEstimate {
  price: number;
  direct: number;
  overhead: number;
  cost: number;
  profit: number;
  marginPercent: number | null;
}

/** Live cost and profit of the form as typed; values not typed yet are skipped. */
export function estimateOrder(
  values: OrderFormValues,
  prices: ReadonlyMap<Id, IngredientPrice>,
  overhead: number,
): OrderEstimate {
  const lines = values.lines.map(
    (line) =>
      new Map(
        line.ingredients.flatMap((i) => {
          const qty = parseDecimal(i.qty);
          return qty !== null && qty >= 0 && prices.has(i.ingredientId) ? [[i.ingredientId, qty] as const] : [];
        }),
      ),
  );
  const direct = orderDirectCost({
    lines,
    prices,
    decor: [{ unitCost: decorCost(values.decor), qty: 1 }],
    boxes: values.packaging.flatMap((item) => {
      const qty = parseDecimal(item.qty);
      return qty !== null && qty > 0 ? [{ unitCost: moneyOrZero(item.unitCost), qty }] : [];
    }),
    packagingCost: moneyOrZero(values.packagingCost),
  });
  const price = effectivePrice(values);
  const cost = direct + overhead;
  const profit = price - cost;
  return {
    price,
    direct,
    overhead,
    cost,
    profit,
    marginPercent: price > 0 ? Math.round((profit / price) * 100) : null,
  };
}
