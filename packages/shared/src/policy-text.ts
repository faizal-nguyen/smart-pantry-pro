/**
 * PRP-239 PR1a — comparison form of recipe text for policy and facet rules
 * (moved from `apps/api/src/services/recipeQuality/normalizePolicyText.ts`
 * by V11-03 E2, so that the recipe library applies the same rules in the
 * API and on the fixture bench).
 *
 * Pipeline:
 *   1. NFD-decompose (`é` → `e` + combining acute)
 *   2. Strip combining marks (`\p{Diacritic}`)
 *   3. Lowercase
 *   4. Trim + collapse interior whitespace runs
 *
 * Postgres equivalent: `lower(unaccent(trim(value)))` (see migration
 * `20260508120000_products_augmentation_assistant.sql`, `products.normalized_name`).
 */
export function normalizePolicyText(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}
