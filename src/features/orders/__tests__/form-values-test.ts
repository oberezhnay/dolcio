import type { IngredientPrice, Recipe } from '@/domain/types';
import type { AssortmentItem } from '@/services/assortment-service';
import type { OrderDetails } from '@/services/order-service';

import {
  estimateOrder,
  newLine,
  orderFormSchema,
  rescaleLine,
  resetLineRecipe,
  suggestedPrice,
  toOrderFormValues,
  toOrderInput,
  type OrderFormValues,
} from '../form-values';

const graph = new Map<string, Recipe>([
  // 1 kg of honey cake: 500 g flour + 100 g honey
  [
    'honey',
    {
      id: 'honey',
      yieldQty: 1000,
      lines: [
        { kind: 'ingredient', ingredientId: 'flour', qty: 500 },
        { kind: 'ingredient', ingredientId: 'honey-i', qty: 100 },
      ],
    },
  ],
]);
const prices = new Map<string, IngredientPrice>([
  ['flour', { packageSize: 1000, packagePrice: 1000 }], // 1 / g
  ['honey-i', { packageSize: 1000, packagePrice: 3000 }], // 3 / g
]);
const cake: AssortmentItem = {
  id: 'cake',
  name: 'Торт «Медовик»',
  recipeId: 'honey',
  saleUnit: 'kg',
  unitWeight: null,
  defaultPrice: 18000,
  createdAt: new Date(),
  archivedAt: null,
};
const recipe = { id: 'honey', yieldUnit: 'g' as const };

describe('newLine', () => {
  test('copies the recipe scaled to the amount and prices the line', () => {
    expect(newLine(cake, recipe, 2.5, graph, 'uk')).toEqual({
      assortmentItemId: 'cake',
      amount: '2,5',
      price: '450,00',
      ingredients: [
        { ingredientId: 'flour', qty: '1250' },
        { ingredientId: 'honey-i', qty: '250' },
      ],
    });
  });
});

describe('rescaleLine', () => {
  test('scales the current copy, keeping hand edits, and reprices the line', () => {
    const edited = {
      ...newLine(cake, recipe, 2, graph, 'uk'),
      ingredients: [
        { ingredientId: 'flour', qty: '900' }, // edited from 1000
        { ingredientId: 'honey-i', qty: '200' },
      ],
    };

    expect(rescaleLine(edited, '3', cake, 'uk')).toEqual({
      assortmentItemId: 'cake',
      amount: '3',
      price: '540,00',
      ingredients: [
        { ingredientId: 'flour', qty: '1350' },
        { ingredientId: 'honey-i', qty: '300' },
      ],
    });
  });

  test('leaves the copy alone while the amount is not a valid number', () => {
    const line = newLine(cake, recipe, 2, graph, 'uk');

    expect(rescaleLine(line, '', cake, 'uk')).toEqual({ ...line, amount: '' });
  });
});

describe('resetLineRecipe', () => {
  test('replaces the copy with the template at the current amount', () => {
    const edited = { ...newLine(cake, recipe, 2, graph, 'uk'), ingredients: [] };

    expect(resetLineRecipe(edited, cake, recipe, graph, 'uk').ingredients).toEqual([
      { ingredientId: 'flour', qty: '1000' },
      { ingredientId: 'honey-i', qty: '200' },
    ]);
  });
});

function form(patch: Partial<OrderFormValues> = {}): OrderFormValues {
  return {
    clientName: 'Олександра',
    clientContact: '+380671234567',
    dueDate: new Date(2026, 10, 8),
    dueTime: '14:00',
    lines: [newLine(cake, recipe, 2, graph, 'uk')],
    decor: [{ decorId: null, name: 'Топер', qty: '1', unitCost: '25' }],
    packaging: [],
    packagingCost: '18',
    price: '',
    priceAuto: true,
    prepayment: '100',
    paid: false,
    notes: '',
    ...patch,
  };
}

describe('suggestedPrice', () => {
  test('is the sum of line prices, decor and packaging', () => {
    // 360,00 + 25,00 + 18,00
    expect(suggestedPrice(form())).toBe(40300);
  });

  test('suggestedPrice includes boxes', () => {
    const lines = [{ ...newLine(cake, recipe, 1, graph, 'uk'), price: '100' }];
    const box = { packagingId: 'b1', name: 'Коробка', qty: '2', unitCost: '12' };
    // 100,00 + 2 × 12,00
    expect(suggestedPrice(form({ lines, decor: [], packagingCost: '', packaging: [box] }))).toBe(12400);
  });
});

describe('orderFormSchema', () => {
  function errors(patch: Partial<OrderFormValues>) {
    const result = orderFormSchema.safeParse(form(patch));
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  }

  test('accepts a valid order; an auto price needs no typing', () => {
    expect(errors({})).toEqual([]);
  });

  test('a box with quantity 0 is invalid', () => {
    const box = { packagingId: 'b1', name: 'Коробка', qty: '0', unitCost: '12' };
    expect(errors({ packaging: [box] })).toEqual(['orders.errors.amount']);
    expect(errors({ packaging: [{ ...box, qty: '1', unitCost: '-1' }] })).toEqual(['orders.errors.price']);
  });

  test('a box with a fractional quantity is invalid', () => {
    const box = { packagingId: 'b1', name: 'Коробка', qty: '1,5', unitCost: '12' };
    expect(errors({ packaging: [box] })).toEqual(['orders.errors.amount']);
    expect(errors({ packaging: [{ ...box, qty: '2' }] })).toEqual([]);
  });

  test('requires a client, a date and a valid time', () => {
    expect(errors({ clientName: '', dueDate: null, dueTime: '25:00' })).toEqual([
      'orders.errors.client',
      'orders.errors.date',
      'orders.errors.time',
    ]);
  });

  test('requires at least one line with a positive amount', () => {
    expect(errors({ lines: [] })).toEqual(['orders.errors.lines']);
    expect(errors({ lines: [{ ...form().lines[0], amount: '0' }] })).toEqual(['orders.errors.amount']);
  });

  test('a manual price must be a valid amount', () => {
    expect(errors({ priceAuto: false, price: 'abc' })).toEqual(['orders.errors.price']);
  });

  test('prepayment cannot be negative', () => {
    expect(errors({ prepayment: '-1' })).toEqual(['orders.errors.prepayment']);
  });
});

describe('toOrderInput', () => {
  test('converts to service input; an auto price uses the suggestion', () => {
    expect(toOrderInput(form())).toEqual({
      clientName: 'Олександра',
      clientContact: '+380671234567',
      dueAt: new Date(2026, 10, 8, 14, 0),
      price: 40300,
      prepayment: 10000,
      paid: false,
      packagingCost: 1800,
      notes: '',
      lines: [
        {
          assortmentItemId: 'cake',
          amount: 2,
          price: 36000,
          ingredients: [
            { ingredientId: 'flour', qty: 1000 },
            { ingredientId: 'honey-i', qty: 200 },
          ],
        },
      ],
      decor: [{ decorId: null, name: 'Топер', qty: 1, unitCost: 2500 }],
      packaging: [],
    });
  });

  test('toOrderInput maps boxes without the name', () => {
    const box = { packagingId: 'b1', name: 'Коробка', qty: '2', unitCost: '12' };
    expect(toOrderInput(form({ packaging: [box] })).packaging).toEqual([
      { packagingId: 'b1', qty: 2, unitCost: 1200 },
    ]);
  });

  test('a manual price is kept', () => {
    expect(toOrderInput(form({ priceAuto: false, price: '650' })).price).toBe(65000);
  });
});

describe('toOrderFormValues', () => {
  test('a new order starts empty with an auto price', () => {
    expect(toOrderFormValues(undefined, 'uk')).toEqual({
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
    });
  });

  test('toOrderFormValues restores boxes with their saved name and price', () => {
    const saved = {
      clientName: 'О',
      clientContact: '',
      dueAt: new Date(2026, 10, 8, 9, 5),
      price: 0,
      prepayment: 0,
      paid: false,
      packagingCost: 0,
      notes: '',
      lines: [],
      decor: [],
      packaging: [{ packagingId: 'b1', name: 'Коробка', qty: 2, unitCost: 1200 }],
    } as unknown as OrderDetails;

    expect(toOrderFormValues(saved, 'uk').packaging).toEqual([
      { packagingId: 'b1', name: 'Коробка', qty: '2', unitCost: '12,00' },
    ]);
  });

  test('a saved order keeps its price as typed (not auto)', () => {
    const saved = {
      clientName: 'Олександра',
      clientContact: '',
      dueAt: new Date(2026, 10, 8, 9, 5),
      price: 65000,
      prepayment: 0,
      paid: true,
      packagingCost: 0,
      notes: 'Без горіхів',
      lines: [
        {
          assortmentItemId: 'cake',
          name: 'Торт',
          saleUnit: 'kg',
          unitWeight: null,
          amount: 2,
          price: 36000,
          ingredients: [{ ingredientId: 'flour', qty: 1000 }],
        },
      ],
      decor: [],
      packaging: [],
    } as unknown as OrderDetails;

    expect(toOrderFormValues(saved, 'uk')).toMatchObject({
      dueDate: new Date(2026, 10, 8),
      dueTime: '09:05',
      price: '650,00',
      priceAuto: false,
      paid: true,
      notes: 'Без горіхів',
      lines: [{ amount: '2', price: '360,00', ingredients: [{ ingredientId: 'flour', qty: '1000' }] }],
    });
  });
});

describe('estimateOrder', () => {
  test('direct cost from the copy, decor and packaging; profit after overhead', () => {
    // flour 1000 + honey 600 + topper 2500 + packaging 1800 = 5900
    expect(estimateOrder(form(), prices, 1000)).toEqual({
      price: 40300,
      direct: 5900,
      overhead: 1000,
      cost: 6900,
      profit: 33400,
      marginPercent: 83,
    });
  });

  test('estimateOrder counts boxes in the direct cost', () => {
    const box = { packagingId: 'b1', name: 'Коробка', qty: '2', unitCost: '12' };
    // 5900 + 2 × 1200
    expect(estimateOrder(form({ packaging: [box] }), prices, 0).direct).toBe(8300);
  });

  test('skips values not typed yet', () => {
    expect(estimateOrder(form({ decor: [{ decorId: null, name: 'X', qty: '', unitCost: '' }] }), prices, 0).direct).toBe(3400);
  });
});
