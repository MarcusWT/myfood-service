import type { Recipe } from './api';
import { recipeUses, sortByItem } from './match';

const recipe = (id: number, ...used: string[]): Recipe => ({
  id,
  title: `r${id}`,
  sourceUrl: '',
  readyInMinutes: 1,
  servings: 1,
  usedIngredients: used.map((name) => ({ name, amount: 1, unit: '' })),
  missedIngredients: [],
  matchScore: 1,
});

describe('recipe matching', () => {
  it.each([
    ['egg', 'Eggs', true],
    ['eggs', 'Egg', true],
    ['tomatoes', 'Tomato', true],
    ['whole milk', 'Milk', true],
    ['milk', 'Semi-skimmed milk', true],
    ['eggplant', 'Egg', false],
    ['salt', '', false],
  ])('%s against %s: %s', (ingredient, item, expected) => {
    expect(recipeUses(recipe(1, ingredient), item)).toBe(expected);
  });

  it('puts matches first and otherwise keeps the order', () => {
    const result = sortByItem(
      [recipe(1, 'rice'), recipe(2, 'milk'), recipe(3, 'oats'), recipe(4, 'milk')],
      'Milk',
    );
    expect(result.recipes.map((r) => r.id)).toEqual([2, 4, 1, 3]);
    expect(result.matches).toBe(2);
  });
});
