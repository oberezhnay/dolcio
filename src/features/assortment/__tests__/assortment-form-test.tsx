import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { Recipe } from '@/domain/types';
import type { RecipeData } from '@/features/recipes/use-recipe-data';
import type { Ingredient } from '@/services/ingredient-service';
import type { RecipeRow } from '@/services/recipe-service';
import { renderWithSettings } from '@/test/render';

import { AssortmentForm } from '../assortment-form';
import { toAssortmentFormValues } from '../form-values';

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

function recipeRow(id: string, name: string, yieldQty: number, yieldUnit: 'g' | 'pcs', archived = false): RecipeRow {
  return { id, name, yieldQty, yieldUnit, createdAt: new Date(), archivedAt: archived ? new Date() : null };
}

const ingredients = [ingredient('flour', 'Борошно', 500), ingredient('honey-i', 'Мед', 3000)];
const rows = [
  recipeRow('honey', 'Медовик', 1000, 'g'),
  recipeRow('cupcakes', 'Капкейки', 12, 'pcs'),
  recipeRow('old', 'Старий рецепт', 1000, 'g', true),
];
const graph = new Map<string, Recipe>([
  [
    'honey',
    {
      id: 'honey',
      yieldQty: 1000,
      lines: [
        { kind: 'ingredient', ingredientId: 'flour', qty: 400 }, // 200
        { kind: 'ingredient', ingredientId: 'honey-i', qty: 100 }, // 300
      ],
    },
  ],
  ['cupcakes', { id: 'cupcakes', yieldQty: 12, lines: [{ kind: 'ingredient', ingredientId: 'flour', qty: 600 }] }],
  ['old', { id: 'old', yieldQty: 1000, lines: [] }],
]);
const data: RecipeData = {
  loaded: true,
  recipes: rows,
  recipesById: new Map(rows.map((r) => [r.id, r])),
  graph,
  ingredientsById: new Map(ingredients.map((i) => [i.id, i])),
  prices: new Map(ingredients.map((i) => [i.id, i])),
};

function renderForm(props: Partial<React.ComponentProps<typeof AssortmentForm>> = {}) {
  return renderWithSettings(
    <AssortmentForm
      initialValues={toAssortmentFormValues(undefined, 'uk')}
      data={data}
      currency="RON"
      onSubmit={jest.fn()}
      onCancel={() => {}}
      {...props}
    />,
  );
}

async function chooseRecipe(name: string) {
  await fireEvent.press(screen.getByRole('button', { name: /^Рецепт:/ }));
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

describe('<AssortmentForm />', () => {
  test('submits an item sold by kg', async () => {
    const onSubmit = jest.fn();
    await renderForm({ onSubmit });

    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Торт «Медовик»');
    await chooseRecipe('Медовик');
    await fireEvent.changeText(screen.getByLabelText('Ціна за кг'), '180');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: 'Торт «Медовик»',
        recipeId: 'honey',
        saleUnit: 'kg',
        unitWeight: null,
        defaultPrice: 18000,
      }),
    );
  });

  test('asks for the piece weight only when selling by pieces', async () => {
    await renderForm();
    expect(screen.queryByLabelText('Вага однієї штуки')).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'Поштучно' }));

    expect(screen.getByLabelText('Вага однієї штуки')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ціна за штуку')).toBeOnTheScreen();
  });

  test('shows cost, profit and margin per kg as you type', async () => {
    await renderForm();
    await chooseRecipe('Медовик');

    await fireEvent.changeText(screen.getByLabelText('Ціна за кг'), '180');

    // cost of 1 kg, also the total of the scaling check, which starts at 1 kg
    expect(screen.getAllByText(/^5,00\sRON$/)).toHaveLength(2);
    expect(screen.getByText(/^175,00\sRON$/)).toBeOnTheScreen(); // profit per kg
    expect(screen.getByText('маржа 97%')).toBeOnTheScreen();
  });

  test('scales the recipe to the amount to check', async () => {
    await renderForm();
    await chooseRecipe('Медовик');

    await fireEvent.changeText(screen.getByLabelText('Кількість'), '2,5');

    expect(screen.getByText('1 кг')).toBeOnTheScreen(); // flour 400 g × 2,5
    expect(screen.getByText('250 г')).toBeOnTheScreen(); // honey 100 g × 2,5
    expect(screen.getByText(/^12,50\sRON$/)).toBeOnTheScreen(); // total
  });

  test('refuses selling by kg a recipe made in pieces', async () => {
    await renderForm();
    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Капкейки');
    await chooseRecipe('Капкейки');
    await fireEvent.changeText(screen.getByLabelText('Ціна за кг'), '12');

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText('Рецепт у штуках можна продавати лише поштучно')).toBeOnTheScreen();
  });

  test('does not offer archived recipes', async () => {
    await renderForm();

    await fireEvent.press(screen.getByRole('button', { name: /^Рецепт:/ }));

    expect(screen.getByRole('button', { name: /^Медовик/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Старий рецепт/ })).toBeNull();
  });
});
