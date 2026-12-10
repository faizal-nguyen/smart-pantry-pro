import type { RecipeStockPreview } from '@smart/shared';

/** Données fictives partagées par les tests du mode cuisine de la nouvelle interface. */
export const OWNER = '00000000-0000-4000-8000-000000000001';
export const SESSION = '40000000-0000-4000-8000-000000000001';
export const RECIPE = '30000000-0000-4000-8000-000000000001';
export const LOT = '20000000-0000-4000-8000-000000000001';
export const TIMER = '50000000-0000-4000-8000-000000000009';

export const PREVIEW: RecipeStockPreview = {
  recipe: { id: RECIPE, canonicalId: RECIPE, source: 'recipes', name: 'Pain', servings: 4, version: 'v1', ingredients: [{ ingredient_name: 'Farine', quantity: 200, unit: 'g' }] },
  servings: 4,
  lots: [{ id: LOT, product_id: LOT, product_name: 'Farine', quantity: 1, unit: 'kg', stock_version: 0 }],
  allocations: [], missing: [],
} as RecipeStockPreview;

export const CONFIRMED = { command_id: SESSION, command_type: 'consume_recipe' as const, status: 'confirmed' as const, journal_id: SESSION, affected_tables: ['inventory', 'cooking_journal'] };
export const REVIEW_KEY = `v10-routine:${OWNER}:cooking-review:${SESSION}`;
