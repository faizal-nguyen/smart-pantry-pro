/**
 * PRP-239 PR3 — RecipeFacetExtractor. Moved to `packages/shared/src/recipe-facets.ts`
 * by V11-03 E2, so that the recipe library applies the same protein rule in the API
 * and on the fixture bench. Kept here for the existing imports.
 */
export {
  extractRecipeFacets,
  type BeefCut, type ChickenCut, type DietaryFlag, type ExtractorOptions, type LambCut, type ProteinCut,
  type ProteinFamily, type RecipeFacetsOutput, type RecipeIngredientInput, type SeafoodCut,
} from '@smart/shared';
