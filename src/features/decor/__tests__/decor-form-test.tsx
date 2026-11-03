import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { Recipe } from '@/domain/types';
import type { RecipeData } from '@/features/recipes/use-recipe-data';
import type { Ingredient } from '@/services/ingredient-service';
import type { RecipeRow } from '@/services/recipe-service';
import { renderWithSettings } from '@/test/render';

import { DecorForm } from '../decor-form';
import { toDecorFormValues } from '../form-values';

const sugar: Ingredient = {
  id: 'sugar',
  name: 'Цукор',
  unit: 'g',
  packageSize: 1000,
  packagePrice: 800,
  priceUpdatedAt: new Date(),
  stockQty: null,
  createdAt: new Date(),
  archivedAt: null,
};
const meringue: RecipeRow = {
  id: 'meringue',
  name: 'Безе',
  yieldQty: 20,
  yieldUnit: 'pcs',
  createdAt: new Date(),
  archivedAt: null,
};
const graph = new Map<string, Recipe>([
  // 500 g × 0.8 = 400 for 20 pcs → 20 per piece
  ['meringue', { id: 'meringue', yieldQty: 20, lines: [{ kind: 'ingredient', ingredientId: 'sugar', qty: 500 }] }],
]);
const data: RecipeData = {
  loaded: true,
  recipes: [meringue],
  recipesById: new Map([[meringue.id, meringue]]),
  graph,
  ingredientsById: new Map([[sugar.id, sugar]]),
  prices: new Map([[sugar.id, sugar]]),
};

function renderForm(onSubmit = jest.fn()) {
  return renderWithSettings(
    <DecorForm
      initialValues={toDecorFormValues(undefined, 'uk')}
      data={data}
      currency="RON"
      onSubmit={onSubmit}
      onCancel={() => {}}
    />,
  );
}

describe('<DecorForm />', () => {
  test('homemade decor: recipe amount in the recipe unit, live cost, submit', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Безе на торт');
    await fireEvent.press(screen.getByRole('button', { name: /^Рецепт:/ }));
    await fireEvent.press(screen.getByRole('button', { name: /^Безе/ }));
    await fireEvent.changeText(screen.getByLabelText('Скільки рецепта на 1 шт'), '2');

    expect(screen.getByText('шт')).toBeOnTheScreen(); // the recipe is made in pieces
    expect(screen.getByText(/^0,40\sRON$/)).toBeOnTheScreen(); // 2 × 0,20

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: 'Безе на торт',
        kind: 'recipe',
        recipeId: 'meringue',
        recipeQty: 2,
      }),
    );
  });

  test('bought decor: only a cost', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Топер');
    await fireEvent.press(screen.getByRole('tab', { name: 'Куплений' }));
    expect(screen.queryByRole('button', { name: /^Рецепт:/ })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Вартість 1 шт'), '25');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ name: 'Топер', kind: 'manual', manualCost: 2500 }),
    );
  });

  test('shows errors for an empty homemade form', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText('Введіть назву')).toBeOnTheScreen();
    expect(screen.getByText('Оберіть рецепт зі списку')).toBeOnTheScreen();
    expect(screen.getByText('Введіть кількість більшу за 0')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
