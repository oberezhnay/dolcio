import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { Recipe } from '@/domain/types';
import { renderWithSettings } from '@/test/render';
import type { Ingredient } from '@/services/ingredient-service';
import { RecipeCycleError, RecipeYieldUnitInUseError, type RecipeRow } from '@/services/recipe-service';

import { toRecipeFormValues } from '../form-values';
import { RecipeForm } from '../recipe-form';
import type { RecipeData } from '../use-recipe-data';


function ingredient(id: string, name: string, archived = false): Ingredient {
  return {
    id,
    name,
    unit: 'g',
    packageSize: 1000,
    packagePrice: 1000, // 1 minor unit per gram
    priceUpdatedAt: new Date(),
    stockQty: null,
    createdAt: new Date(),
    archivedAt: archived ? new Date() : null,
  };
}

function recipeRow(id: string, name: string, yieldQty: number): RecipeRow {
  return { id, name, yieldQty, yieldUnit: 'g', createdAt: new Date(), archivedAt: null };
}

// sponge (1000 g of flour) is used by cake
const ingredients = [ingredient('flour', 'Борошно'), ingredient('sugar', 'Цукор'), ingredient('old', 'Старе', true)];
const rows = [recipeRow('sponge', 'Бісквіт', 1000), recipeRow('cake', 'Торт', 1000)];
const graph = new Map<string, Recipe>([
  ['sponge', { id: 'sponge', yieldQty: 1000, lines: [{ kind: 'ingredient', ingredientId: 'flour', qty: 1000 }] }],
  ['cake', { id: 'cake', yieldQty: 1000, lines: [{ kind: 'recipe', recipeId: 'sponge', qty: 1000 }] }],
]);
const data: RecipeData = {
  loaded: true,
  recipes: rows,
  recipesById: new Map(rows.map((r) => [r.id, r])),
  graph,
  ingredientsById: new Map(ingredients.map((i) => [i.id, i])),
  prices: new Map(ingredients.map((i) => [i.id, i])),
};

function renderForm(props: Partial<React.ComponentProps<typeof RecipeForm>> = {}) {
  return renderWithSettings(
    <RecipeForm
      editedId={null}
      initialValues={toRecipeFormValues(undefined, 'uk')}
      data={data}
      onSubmit={jest.fn()}
      {...props}
    />,
  );
}

async function pick(kindTab: 'Інгредієнти' | 'Напівфабрикати', name: string) {
  await fireEvent.press(screen.getByRole('button', { name: '+ Додати рядок' }));
  await fireEvent.press(screen.getByRole('tab', { name: kindTab }));
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

describe('<RecipeForm />', () => {
  test('builds a recipe from picked components and submits it in base units', async () => {
    const onSubmit = jest.fn();
    await renderForm({ onSubmit });

    await fireEvent.changeText(screen.getByLabelText('Назва'), 'Торт медовий');
    await fireEvent.changeText(screen.getByLabelText('Вихід'), '1,5');
    await fireEvent.press(screen.getByRole('tab', { name: 'кг' }));
    await pick('Інгредієнти', 'Цукор');
    await fireEvent.changeText(screen.getByLabelText('Цукор'), '200');
    await pick('Напівфабрикати', 'Бісквіт');
    await fireEvent.changeText(screen.getByLabelText('Бісквіт'), '500');
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: 'Торт медовий',
        yieldQty: 1500,
        yieldUnit: 'g',
        lines: [
          { kind: 'ingredient', ingredientId: 'sugar', qty: 200 },
          { kind: 'recipe', recipeId: 'sponge', qty: 500 },
        ],
      }),
    );
  });

  test('shows the live cost as lines are typed', async () => {
    await renderForm();

    await fireEvent.changeText(screen.getByLabelText('Вихід'), '1000');
    await pick('Інгредієнти', 'Цукор');
    await fireEvent.changeText(screen.getByLabelText('Цукор'), '250');

    // 250 g × 1 = 250 minor units; per 100 g = 25
    expect(screen.getByText(/^2,50\sRON$/)).toBeOnTheScreen();
    expect(screen.getByText(/^0,25\sRON$/)).toBeOnTheScreen();
  });

  test('removes a line', async () => {
    await renderForm();
    await pick('Інгредієнти', 'Цукор');

    await fireEvent.press(screen.getByRole('button', { name: 'Прибрати Цукор' }));

    expect(screen.queryByLabelText('Цукор')).toBeNull();
  });

  test('the picker hides archived ingredients', async () => {
    await renderForm();
    await fireEvent.press(screen.getByRole('button', { name: '+ Додати рядок' }));

    expect(screen.getByRole('button', { name: /^Борошно/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Старе/ })).toBeNull();
  });

  test('the picker hides the recipe itself and recipes that already contain it', async () => {
    const sponge = { ...rows[0], lines: graph.get('sponge')!.lines };
    await renderForm({ editedId: 'sponge', initialValues: toRecipeFormValues(sponge, 'uk') });

    await fireEvent.press(screen.getByRole('button', { name: '+ Додати рядок' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Напівфабрикати' }));

    expect(screen.queryByRole('button', { name: /^Бісквіт/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Торт/ })).toBeNull();
    expect(screen.getByText('Нічого не знайдено')).toBeOnTheScreen();
  });

  test('shows a semi-finished line with its yield and cost', async () => {
    const cake = { ...rows[1], lines: graph.get('cake')!.lines };
    await renderForm({ editedId: 'cake', initialValues: toRecipeFormValues(cake, 'uk') });

    expect(screen.getByText('Напівфабрикат')).toBeOnTheScreen();
    expect(screen.getByText(/Вихід 1 кг · собівартість 10,00\sRON/)).toBeOnTheScreen();
  });

  test('shows errors for an empty form and does not submit', async () => {
    const onSubmit = jest.fn();
    await renderForm({ onSubmit });

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText('Введіть назву')).toBeOnTheScreen();
    expect(screen.getByText('Введіть вихід більший за 0')).toBeOnTheScreen();
    expect(screen.getByText('Додайте хоча б одну складову')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('shows the cycle error reported by the service', async () => {
    const cake = { ...rows[1], lines: graph.get('cake')!.lines };
    const onSubmit = jest.fn().mockRejectedValue(new RecipeCycleError('cycle'));
    await renderForm({ editedId: 'cake', initialValues: toRecipeFormValues(cake, 'uk'), onSubmit });

    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText('Рецепт не може містити сам себе')).toBeOnTheScreen();
  });
});


describe('<RecipeForm /> yield unit in use', () => {
  test('explains why the yield unit cannot change', async () => {
    const sponge = { ...rows[0], lines: graph.get('sponge')!.lines };
    const onSubmit = jest.fn().mockRejectedValue(new RecipeYieldUnitInUseError('used'));
    await renderForm({ editedId: 'sponge', initialValues: toRecipeFormValues(sponge, 'uk'), onSubmit });

    await fireEvent.press(screen.getByRole('tab', { name: 'шт' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));

    expect(
      await screen.findByText('Рецепт уже використовується, тому одиницю виходу змінити не можна'),
    ).toBeOnTheScreen();
  });
});
