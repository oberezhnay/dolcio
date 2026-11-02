/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { orderPackaging, orders } from '@/db/schema';
import { installTestDb } from '@/test/test-db';

import { createAssortmentItem } from '../assortment-service';
import { createIngredient, IngredientUnitInUseError, updateIngredient } from '../ingredient-service';
import {
  createOrder,
  getOrder,
  OrderLockedError,
  setOrderPaid,
  setOrderStatus,
  updateOrder,
  type OrderInput,
} from '../order-service';
import { closeOverheadMonth, saveOverheadMonth } from '../overhead-service';
import { archivePackagingItem, createPackagingItem, updatePackagingItem } from '../packaging-service';
import { createRecipe } from '../recipe-service';
import { ensureSettings } from '../settings-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

// flour costs 1 minor unit per gram
let flour: string;
let cake: string; // by kg, 500 g flour per kg of cake
let cupcakes: string; // by piece, 80 g each; 300 g flour per 12 pcs

const NOV_10 = new Date(2026, 10, 10, 14, 0);
const NOV_20 = new Date(2026, 10, 20, 12, 0);
const DEC_5 = new Date(2026, 11, 5, 10, 0);

beforeEach(async () => {
  await installTestDb();
  await ensureSettings();
  flour = await createIngredient({ name: 'Борошно', unit: 'g', packageSize: 1000, packagePrice: 1000 });
  const honey = await createRecipe({
    name: 'Медовик',
    yieldQty: 1000,
    yieldUnit: 'g',
    lines: [{ kind: 'ingredient', ingredientId: flour, qty: 500 }],
  });
  const vanilla = await createRecipe({
    name: 'Капкейки',
    yieldQty: 12,
    yieldUnit: 'pcs',
    lines: [{ kind: 'ingredient', ingredientId: flour, qty: 300 }],
  });
  cake = await createAssortmentItem({
    name: 'Торт «Медовик»',
    recipeId: honey,
    saleUnit: 'kg',
    unitWeight: null,
    defaultPrice: 18000,
  });
  cupcakes = await createAssortmentItem({
    name: 'Капкейки',
    recipeId: vanilla,
    saleUnit: 'pcs',
    unitWeight: 80,
    defaultPrice: 1200,
  });
});

/** 2 kg cake (1000 g flour), a 25 RON topper, 18 RON packaging: direct cost 1000 + 2500 + 1800. */
function cakeOrder(patch: Partial<OrderInput> = {}): OrderInput {
  return {
    clientName: 'Олександра Коваленко',
    clientContact: '+380671234567',
    dueAt: NOV_10,
    price: 40000,
    prepayment: 10000,
    paid: false,
    packagingCost: 1800,
    notes: '',
    lines: [{ assortmentItemId: cake, amount: 2, price: 36000, ingredients: [{ ingredientId: flour, qty: 1000 }] }],
    decor: [{ decorId: null, name: 'Топер', qty: 1, unitCost: 2500 }],
    ...patch,
  };
}

/** 12 cupcakes (960 g by weight), 300 g flour. */
function cupcakeOrder(patch: Partial<OrderInput> = {}): OrderInput {
  return cakeOrder({
    clientName: 'Марія',
    dueAt: NOV_20,
    price: 14400,
    prepayment: 0,
    packagingCost: 0,
    lines: [{ assortmentItemId: cupcakes, amount: 12, price: 14400, ingredients: [{ ingredientId: flour, qty: 300 }] }],
    decor: [],
    ...patch,
  });
}

const novemberByWeight = {
  distribution: 'by_weight' as const,
  percentBp: null,
  fixedAmount: null,
  lines: [{ name: 'Електрика', amount: 10000 }],
};

describe('createOrder', () => {
  test('stores the order as confirmed with its lines, recipe copy and decor', async () => {
    const id = await createOrder(cakeOrder());

    const order = await getOrder(id);
    expect(order).toMatchObject({
      clientName: 'Олександра Коваленко',
      status: 'confirmed',
      source: 'manual',
      price: 40000,
      prepayment: 10000,
      paid: false,
      packagingCost: 1800,
      directCost: 5300,
      directFrozen: false,
    });
    expect(order?.lines).toEqual([
      {
        assortmentItemId: cake,
        name: 'Торт «Медовик»',
        saleUnit: 'kg',
        unitWeight: null,
        amount: 2,
        price: 36000,
        ingredients: [{ ingredientId: flour, qty: 1000 }],
      },
    ]);
    expect(order?.decor).toEqual([{ decorId: null, name: 'Топер', qty: 1, unitCost: 2500 }]);
  });

  test.each<[string, Partial<OrderInput>]>([
    ['no client name', { clientName: ' ' }],
    ['no lines', { lines: [] }],
    ['a negative prepayment', { prepayment: -1 }],
    ['a line amount of 0', { lines: [{ assortmentItemId: 'x', amount: 0, price: 0, ingredients: [] }] }],
  ])('rejects %s', async (_case, patch) => {
    await expect(createOrder(cakeOrder(patch))).rejects.toThrow();
  });
});

describe('overhead share', () => {
  test('is 0 while the month has no saved overhead', async () => {
    const id = await createOrder(cakeOrder());

    expect((await getOrder(id))?.overheadShare).toBe(0);
  });

  test('saving the month splits it over its orders, by weight', async () => {
    const a = await createOrder(cakeOrder()); // 2000 g
    const b = await createOrder(cupcakeOrder()); // 960 g

    await saveOverheadMonth('2026-11', novemberByWeight);

    // 10000 × 2000/2960 = 6756.76…, × 960/2960 = 3243.24… → largest remainder
    expect((await getOrder(a))?.overheadShare).toBe(6757);
    expect((await getOrder(b))?.overheadShare).toBe(3243);
  });

  test('a new order in the month changes the others’ shares', async () => {
    await saveOverheadMonth('2026-11', novemberByWeight);
    const a = await createOrder(cakeOrder());
    expect((await getOrder(a))?.overheadShare).toBe(10000);

    await createOrder(cupcakeOrder());

    expect((await getOrder(a))?.overheadShare).toBe(6757);
  });

  test('a cancelled order drops out of the split', async () => {
    await saveOverheadMonth('2026-11', novemberByWeight);
    const a = await createOrder(cakeOrder());
    const b = await createOrder(cupcakeOrder());

    await setOrderStatus(b, 'cancelled');

    expect((await getOrder(a))?.overheadShare).toBe(10000);
    expect((await getOrder(b))?.overheadShare).toBe(0);
  });

  test('moving an order to another month recalculates both months', async () => {
    await saveOverheadMonth('2026-11', novemberByWeight);
    await saveOverheadMonth('2026-12', { ...novemberByWeight, lines: [{ name: 'Газ', amount: 5000 }] });
    const a = await createOrder(cakeOrder());
    const b = await createOrder(cupcakeOrder());

    await updateOrder(b, cupcakeOrder({ dueAt: DEC_5 }));

    expect((await getOrder(a))?.overheadShare).toBe(10000);
    expect((await getOrder(b))?.overheadShare).toBe(5000);
  });

  test('a price change moves shares when splitting by price', async () => {
    await saveOverheadMonth('2026-11', { ...novemberByWeight, distribution: 'by_price' });
    const a = await createOrder(cakeOrder({ price: 30000 }));
    const b = await createOrder(cupcakeOrder({ price: 10000 }));
    expect((await getOrder(a))?.overheadShare).toBe(7500);

    await updateOrder(b, cupcakeOrder({ price: 30000 }));

    expect((await getOrder(a))?.overheadShare).toBe(5000);
  });

  test('a closed month keeps its shares', async () => {
    await saveOverheadMonth('2026-11', novemberByWeight);
    const a = await createOrder(cakeOrder());
    await closeOverheadMonth('2026-11');

    await createOrder(cupcakeOrder());

    expect((await getOrder(a))?.overheadShare).toBe(10000);
  });
});

describe('direct cost', () => {
  test('is recalculated with current prices when the order is edited', async () => {
    const id = await createOrder(cakeOrder());
    await updateIngredient(flour, { name: 'Борошно', unit: 'g', packageSize: 1000, packagePrice: 2000 });

    await updateOrder(id, cakeOrder());

    expect((await getOrder(id))?.directCost).toBe(2000 + 2500 + 1800);
  });

  test('is frozen once the order is done', async () => {
    const id = await createOrder(cakeOrder());
    await setOrderStatus(id, 'in_progress');
    await setOrderStatus(id, 'done');
    await updateIngredient(flour, { name: 'Борошно', unit: 'g', packageSize: 1000, packagePrice: 2000 });

    expect(await getOrder(id)).toMatchObject({ directCost: 5300, directFrozen: true });
    await expect(updateOrder(id, cakeOrder())).rejects.toBeInstanceOf(OrderLockedError);
  });

  test('is unfrozen and recalculated when a done order goes back to work', async () => {
    const id = await createOrder(cakeOrder());
    await setOrderStatus(id, 'in_progress');
    await setOrderStatus(id, 'done');
    await updateIngredient(flour, { name: 'Борошно', unit: 'g', packageSize: 1000, packagePrice: 2000 });

    await setOrderStatus(id, 'in_progress');

    expect(await getOrder(id)).toMatchObject({ directCost: 6300, directFrozen: false });
  });
});

describe('status and payment', () => {
  test('refuses skipping a step', async () => {
    const id = await createOrder(cakeOrder());

    await expect(setOrderStatus(id, 'done')).rejects.toThrow(/confirmed.*done/);
  });

  test('marks an order as paid and back', async () => {
    const id = await createOrder(cakeOrder());

    await setOrderPaid(id, true);
    expect((await getOrder(id))?.paid).toBe(true);

    await setOrderPaid(id, false);
    expect((await getOrder(id))?.paid).toBe(false);
  });

  test('a cancelled order cannot be edited', async () => {
    const id = await createOrder(cakeOrder());
    await setOrderStatus(id, 'cancelled');

    await expect(updateOrder(id, cakeOrder())).rejects.toBeInstanceOf(OrderLockedError);
  });
});

describe('ingredient used in an order', () => {
  test('keeps its unit, because the order copy is stored in it', async () => {
    const sugar = await createIngredient({ name: 'Цукор', unit: 'g', packageSize: 1000, packagePrice: 800 });
    await createOrder(
      cakeOrder({
        lines: [
          {
            assortmentItemId: cake,
            amount: 2,
            price: 36000,
            ingredients: [{ ingredientId: sugar, qty: 100 }],
          },
        ],
      }),
    );

    await expect(
      updateIngredient(sugar, { name: 'Цукор', unit: 'pcs', packageSize: 10, packagePrice: 800 }),
    ).rejects.toBeInstanceOf(IngredientUnitInUseError);
  });
});

describe('boxes', () => {
  let box: string;
  beforeEach(async () => {
    box = await createPackagingItem({ name: 'Коробка 20 см', unitCost: 1200 });
  });
  const boxLine = (qty = 2) => ({ packagingId: box, qty, unitCost: 1200 });

  test('createOrder adds box lines to the direct cost', async () => {
    const id = await createOrder(cakeOrder({ packaging: [boxLine()] }));

    expect((await getOrder(id))?.directCost).toBe(5300 + 2400);
  });

  test('createOrder rejects a fractional box quantity', async () => {
    await expect(createOrder(cakeOrder({ packaging: [boxLine(1.5)] }))).rejects.toThrow();
  });

  test('getOrder returns the box lines with the copied name', async () => {
    const id = await createOrder(cakeOrder({ packaging: [boxLine()] }));

    expect((await getOrder(id))?.packaging).toEqual([
      { packagingId: box, name: 'Коробка 20 см', qty: 2, unitCost: 1200 },
    ]);
  });

  test('updateOrder replaces the box lines', async () => {
    const other = await createPackagingItem({ name: 'Стрічка', unitCost: 300 });
    const id = await createOrder(cakeOrder({ packaging: [boxLine()] }));

    await updateOrder(id, cakeOrder({ packaging: [{ packagingId: other, qty: 3, unitCost: 300 }] }));

    const order = await getOrder(id);
    expect(order?.packaging).toEqual([{ packagingId: other, name: 'Стрічка', qty: 3, unitCost: 300 }]);
    expect(order?.directCost).toBe(5300 + 900);
  });

  test('renaming a box and changing its price later does not change the saved order', async () => {
    const id = await createOrder(cakeOrder({ packaging: [boxLine()] }));

    await updatePackagingItem(box, { name: 'Нова коробка', unitCost: 5000 });

    expect((await getOrder(id))?.packaging).toEqual([
      { packagingId: box, name: 'Коробка 20 см', qty: 2, unitCost: 1200 },
    ]);
  });

  test('a done order keeps its direct cost when the box price changes later', async () => {
    const id = await createOrder(cakeOrder({ packaging: [boxLine()] }));
    await setOrderStatus(id, 'in_progress');
    await setOrderStatus(id, 'done');

    await updatePackagingItem(box, { name: 'Коробка 20 см', unitCost: 5000 });

    expect(await getOrder(id)).toMatchObject({ directCost: 7700, directFrozen: true });
  });

  test('an archived box is still shown on an order that uses it', async () => {
    const id = await createOrder(cakeOrder({ packaging: [boxLine()] }));

    await archivePackagingItem(box);

    expect((await getOrder(id))?.packaging).toHaveLength(1);
  });

  test('rejects an unknown box', async () => {
    await expect(
      createOrder(cakeOrder({ packaging: [{ packagingId: 'nope', qty: 1, unitCost: 100 }] })),
    ).rejects.toThrow('Unknown packaging item: nope');
  });

  test('deleting the order cascades to its box lines', async () => {
    const id = await createOrder(cakeOrder({ packaging: [boxLine()] }));

    await db.delete(orders).where(eq(orders.id, id));

    expect(await db.select().from(orderPackaging)).toEqual([]);
  });
});
