/**
 * A kind of dish the person names (« un gâteau », « une tarte »), so a library recipe of another
 * kind does not answer it: a mousse is a dessert, not a cake (blind spots 2026-12-08, semaine.03).
 * With nothing of that kind left in the lists, the chef proposes one of its own, as for any
 * request the library does not cover.
 */
export interface DishKind {
  /** As the reply would name it. */
  label: string;
  /** In the person's words. */
  asked: RegExp;
  /** In a recipe's name or tags. */
  matches: RegExp;
}

const KINDS: readonly DishKind[] = [
  {
    label: 'gâteau',
    asked: /\bgateaux?\b/u,
    matches: /\b(?:gateaux?|cakes?|brownies?|fondants?|moelleux|quatre quarts|madeleines?|financiers?|muffins?|cupcakes?|cheesecakes?|genoises?|clafoutis|charlottes?|bavarois)\b/u,
  },
  { label: 'tarte', asked: /\btart(?:es?|elettes?)\b/u, matches: /\btart(?:es?|elettes?|e tatin)\b/u },
  { label: 'cake', asked: /\bcakes?\b/u, matches: /\bcakes?\b/u },
  { label: 'biscuits', asked: /\b(?:biscuits?|cookies?|sables?)\b/u, matches: /\b(?:biscuits?|cookies?|sables?|palets?)\b/u },
  { label: 'crêpes', asked: /\bcrepes?\b/u, matches: /\bcrepes?\b/u },
];

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’'-]/g, ' ');
}

/** The first kind of dish the request names, or null. */
export function askedDishKind(text: string | undefined): DishKind | null {
  if (!text) return null;
  const words = plain(text);
  return KINDS.find(kind => kind.asked.test(words)) ?? null;
}

/** The kind a recipe lookup keeps: none for a main or a starter, where « une tarte » may be named in passing. */
export function dishKindFor(requestText: string | undefined, course: unknown): DishKind | null {
  return course === 'main' || course === 'starter' ? null : askedDishKind(requestText);
}

interface NamedRecipe {
  name?: unknown;
  tags?: unknown;
}

function isOfKind(recipe: NamedRecipe, kind: DishKind): boolean {
  const tags = Array.isArray(recipe.tags) ? recipe.tags.filter((tag): tag is string => typeof tag === 'string') : [];
  return kind.matches.test(plain([typeof recipe.name === 'string' ? recipe.name : '', ...tags].join(' ')));
}

interface RecipeLists<T extends NamedRecipe> {
  cookable_now: T[];
  almost_cookable: T[];
  recent_suggestions: T[];
  verify_suggestions?: T[];
}

/**
 * The lists keep only the recipes of the kind asked. The excluded ones stay as they are: they
 * say why a recipe was set aside, never what answers.
 */
export function onlyDishKind<T extends NamedRecipe, R extends RecipeLists<T>>(result: R, kind: DishKind): R & { dish_type: string } {
  const keep = (recipes: T[]) => recipes.filter(recipe => isOfKind(recipe, kind));
  return {
    ...result,
    cookable_now: keep(result.cookable_now),
    almost_cookable: keep(result.almost_cookable),
    recent_suggestions: keep(result.recent_suggestions),
    ...(result.verify_suggestions ? { verify_suggestions: keep(result.verify_suggestions) } : {}),
    dish_type: kind.label,
  };
}
