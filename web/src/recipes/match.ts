import type { Recipe } from './api';

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const sameWord = (a: string, b: string) =>
  a === b || a === `${b}s` || a === `${b}es` || b === `${a}s` || b === `${a}es`;

const containsPhrase = (text: string[], phrase: string[]) =>
  phrase.length > 0 &&
  text.some((_, start) => phrase.every((w, i) => sameWord(text[start + i] ?? '', w)));

/** Whole-word match either way round, so "egg" matches "eggs" but not "eggplant". */
export function recipeUses(recipe: Recipe, itemName: string): boolean {
  const item = words(itemName);
  return [...recipe.usedIngredients.map((i) => i.name), ...(recipe.expiringSoon ?? [])].some(
    (name) => {
      const ingredient = words(name);
      return containsPhrase(ingredient, item) || containsPhrase(item, ingredient);
    },
  );
}

export function sortByItem(recipes: Recipe[], itemName: string) {
  const using = recipes.filter((r) => recipeUses(r, itemName));
  return {
    recipes: [...using, ...recipes.filter((r) => !using.includes(r))],
    matches: using.length,
  };
}
