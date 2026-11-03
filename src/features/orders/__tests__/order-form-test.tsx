import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { Recipe } from '@/domain/types';
import type { AssortmentItem } from '@/services/assortment-service';
import type { DecorItem } from '@/services/decor-service';
import type { PackagingItem } from '@/services/packaging-service';
import type { Ingredient } from '@/services/ingredient-service';
import type { RecipeRow } from '@/services/recipe-service';
import { renderWithSettings } from '@/test/render';

import { toOrderFormValues } from '../form-values';
import { OrderForm } from '../order-form';
import type { OrderData } from '../use-order-data';

function ingredient(id: string, name: string, packagePrice: number): Ingredient {
  return {
    id,
    name,
    unit: 'g',
    packageSize: 1000,
    packagePrice,
    priceUpdatedAt: new Date(),
    stockQty: null,
    createdAt: new Date(),
    archivedAt: null,
  };
}

const ingredients = [ingredient('flour', 'Борошно', 1000), ingredient('honey-i', 'Мед', 3000)];
const honey: RecipeRow = {
  id: 'honey',
  name: 'Медовик',
  yieldQty: 1000,
  yieldUnit: 'g',
  createdAt: new Date(),
  archivedAt: null,
};
const graph = new Map<string, Recipe>([
  [
    'honey',
    {
      id: 'honey',
      yieldQty: 1000,
      lines: [
        { kind: 'ingredient', ingredientId: 'flour', qty: 500 }, // 5,00 RON per kg
        { kind: 'ingredient', ingredientId: 'honey-i', qty: 100 }, // 3,00 RON per kg
      ],
    },
  ],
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
const topper: DecorItem = {
  id: 'topper',
  name: 'Топер',
  kind: 'manual',
  recipeId: null,
  recipeQty: null,
  manualCost: 2500,
  createdAt: new Date(),
  archivedAt: null,
};
function box(id: string, name: string, unitCost: number, archivedAt: Date | null = null): PackagingItem {
  return { id, name, unitCost, stockQty: null, createdAt: new Date(), archivedAt };
}
const data: OrderData = {
  loaded: true,
  recipes: [honey],
  recipesById: new Map([[honey.id, honey]]),
  graph,
  ingredientsById: new Map(ingredients.map((i) => [i.id, i])),
  prices: new Map(ingredients.map((i) => [i.id, i])),
  assortment: [cake],
  assortmentById: new Map([[cake.id, cake]]),
  decor: [topper],
  packaging: [box('b1', 'Коробка 20×20', 1200), box('b2', 'Стара коробка', 500, new Date())],
};

function renderForm(props: Partial<React.ComponentProps<typeof OrderForm>> = {}) {
  return renderWithSettings(
    <OrderForm
      initialValues={toOrderFormValues(undefined, 'uk')}
      data={data}
      currency="RON"
      overheadShare={null}
      onSubmit={jest.fn()}
      onCancel={() => {}}
      {...props}
    />,
  );
}

async function addCake() {
  await fireEvent.press(screen.getAllByRole('button', { name: '+ Додати' })[0]);
  await fireEvent.press(screen.getByRole('button', { name: /^Торт «Медовик»/ }));
}

describe('<OrderForm />', () => {
  test('a picked item starts at 1 kg with its price and recipe cost', async () => {
    await renderForm();

    await addCake();

    expect(screen.getByLabelText('Кількість: Торт «Медовик»')).toHaveDisplayValue('1');
    expect(screen.getByLabelText('Ціна: Торт «Медовик»')).toHaveDisplayValue('180,00');
    expect(screen.getByText(/Собівартість 8,00\sRON · інгредієнтів: 2/)).toBeOnTheScreen();
  });

  test('the stepper scales the line price and the recipe copy', async () => {
    await renderForm();
    await addCake();

    await fireEvent.press(screen.getByRole('button', { name: 'Більше: Кількість: Торт «Медовик»' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Рецепт ▾' }));

    expect(screen.getByLabelText('Ціна: Торт «Медовик»')).toHaveDisplayValue('270,00');
    expect(screen.getByLabelText('Борошно')).toHaveDisplayValue('750');
    expect(screen.getByLabelText('Мед')).toHaveDisplayValue('150');
  });

  test('a hand edit of the copy survives a new amount; reset brings the recipe back', async () => {
    await renderForm();
    await addCake();
    await fireEvent.press(screen.getByRole('button', { name: 'Рецепт ▾' }));

    await fireEvent.changeText(screen.getByLabelText('Борошно'), '400');
    await fireEvent.press(screen.getByRole('button', { name: 'Більше: Кількість: Торт «Медовик»' }));
    expect(screen.getByLabelText('Борошно')).toHaveDisplayValue('600');

    await fireEvent.press(screen.getByRole('button', { name: 'Скинути до рецепта' }));
    expect(screen.getByLabelText('Борошно')).toHaveDisplayValue('750');
  });

  test('the price follows the sum until typed by hand', async () => {
    await renderForm();
    await addCake();
    await fireEvent.changeText(screen.getByLabelText('Інша упаковка'), '18');
    expect(screen.getByLabelText('Ціна')).toHaveDisplayValue('198,00');

    await fireEvent.changeText(screen.getByLabelText('Ціна'), '250');
    await fireEvent.press(screen.getByRole('button', { name: 'Більше: Кількість: Торт «Медовик»' }));
    expect(screen.getByLabelText('Ціна')).toHaveDisplayValue('250');

    await fireEvent.press(screen.getByRole('button', { name: /^Підставити суму/ }));
    expect(screen.getByLabelText('Ціна')).toHaveDisplayValue('288,00');
  });

  test('decor from the list carries its cost; decor typed by hand gets a name', async () => {
    await renderForm();
    await addCake();

    await fireEvent.press(screen.getAllByRole('button', { name: '+ Додати' })[1]);
    await fireEvent.press(screen.getByRole('button', { name: /^Топер/ }));
    expect(screen.getByLabelText('Вартість 1 шт: Топер')).toHaveDisplayValue('25,00');

    await fireEvent.press(screen.getAllByRole('button', { name: '+ Додати' })[1]);
    await fireEvent.press(screen.getByRole('button', { name: /^Вписати вручну/ }));
    expect(screen.getByLabelText('Декор 2')).toHaveDisplayValue('');
  });

  test('choosing a box adds a row with the box price and quantity 1', async () => {
    await renderForm();
    await addCake();

    await fireEvent.press(screen.getAllByRole('button', { name: '+ Додати' })[2]);
    await fireEvent.press(screen.getByRole('button', { name: /^Коробка 20×20/ }));

    expect(screen.getByLabelText('Кількість: Коробка 20×20')).toHaveDisplayValue('1');
    expect(screen.getByLabelText('Ціна 1 шт: Коробка 20×20')).toHaveDisplayValue('12,00');
    expect(screen.getByLabelText('Ціна')).toHaveDisplayValue('192,00');
  });

  test('the picker offers only active boxes', async () => {
    await renderForm();

    await fireEvent.press(screen.getAllByRole('button', { name: '+ Додати' })[2]);

    expect(screen.getByRole('button', { name: /^Коробка 20×20/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Стара коробка/ })).toBeNull();
  });

  test('shows live cost and profit; overhead comes after saving', async () => {
    await renderForm();
    await addCake();

    // price 180,00; direct cost 8,00
    expect(screen.getByText(/^172,00\sRON$/)).toBeOnTheScreen();
    expect(screen.getByText('після збереження')).toBeOnTheScreen();
  });

  test('submits the order', async () => {
    const onSubmit = jest.fn();
    await renderForm({ onSubmit });

    await fireEvent.changeText(screen.getByLabelText('Ім’я'), 'Олександра');
    await fireEvent.press(screen.getByRole('button', { name: /^Дата видачі:/ }));
    await fireEvent.press(screen.getByRole('button', { name: /^Наступний місяць/ }));
    await fireEvent.press(screen.getAllByRole('button', { name: /^8 / })[0]);
    await fireEvent.changeText(screen.getByLabelText('Час'), '14:00');
    await addCake();
    await fireEvent.changeText(screen.getByLabelText('Передоплата'), '50');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    const input = onSubmit.mock.calls[0][0];
    expect(input).toMatchObject({
      clientName: 'Олександра',
      price: 18000,
      prepayment: 5000,
      lines: [
        {
          assortmentItemId: 'cake',
          amount: 1,
          price: 18000,
          ingredients: [
            { ingredientId: 'flour', qty: 500 },
            { ingredientId: 'honey-i', qty: 100 },
          ],
        },
      ],
    });
    expect(input.dueAt.getDate()).toBe(8);
    expect(input.dueAt.getHours()).toBe(14);
  });

  test('shows errors for an empty form', async () => {
    const onSubmit = jest.fn();
    await renderForm({ onSubmit });

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText('Введіть ім’я клієнта')).toBeOnTheScreen();
    expect(screen.getByText('Оберіть дату видачі')).toBeOnTheScreen();
    expect(screen.getByText('Введіть час, наприклад 14:00')).toBeOnTheScreen();
    expect(screen.getByText('Додайте хоча б одну позицію')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
