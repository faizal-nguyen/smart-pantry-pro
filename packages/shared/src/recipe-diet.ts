import { ANIMAL_BYPRODUCT_TOKENS, FLESH_FAMILIES, extractRecipeFacets, facetText, facetTextHasToken, type ProteinFamily } from './recipe-facets.js';

/** Diets the library filters by (PRP V11-03, section 6). */
export type LibraryDiet = 'vegetarien' | 'vegan';
export type LibraryDietStatus = 'compatible' | 'verify' | 'incompatible';

/** Version of the word lists below: a change of list is a change of rule. */
export const LIBRARY_DIET_RULES_VERSION = 'v11-03-e2-2';

// Meat the protein families do not name (pork stays out of their taxonomy by policy), and sauces made of fish.
const OTHER_FLESH_TOKENS: readonly string[] = [
  'viande', 'porc', 'jambon', 'lard', 'lardon', 'bacon', 'pancetta', 'coppa', 'prosciutto', 'saucisse', 'saucisson',
  'chorizo', 'merguez', 'chipolata', 'mortadelle', 'salami', 'charcuterie', 'poitrine fumee', 'veau', 'lapin', 'gibier',
  'cerf', 'chevreuil', 'sanglier', 'foie gras', 'boudin', 'andouille', 'andouillette', 'rillettes', 'saindoux', 'gelatine',
  'abats', 'rognon', 'tripes', 'grenouille', 'escargot', 'worcestershire', 'nuoc mam', 'dashi',
];
// Animal products a vegan recipe leaves out, beyond the egg family and the extractor's byproducts.
const OTHER_BYPRODUCT_TOKENS: readonly string[] = [
  'emmental', 'emmenthal', 'chevre', 'roquefort', 'camembert', 'brie', 'burrata', 'paneer', 'parmigiano', 'pecorino',
  'gouda', 'mimolette', 'reblochon', 'cantal', 'raclette', 'munster', 'maroilles', 'beaufort', 'tomme', 'morbier',
  'saint nectaire', 'gorgonzola', 'fourme', 'skyr', 'kefir', 'babeurre', 'faisselle', 'petit suisse', 'chantilly',
  'mayonnaise', 'presure', 'lactoserum', 'caseine',
];
// A line that names a plant product is no meat, egg nor dairy, whatever its other words:
// « steak de soja », « saucisse végétale », « lait de coco », « beurre de cacahuète ».
const PLANT_TOKENS: readonly string[] = [
  'vegetal', 'vegetale', 'vegetaux', 'vegetales', 'vegan', 'vegane', 'vegetalien', 'vegetalienne', 'vegetarien',
  'vegetarienne', 'a base de plantes', 'de soja', 'de tofu', 'de seitan',
  'lait de coco', 'creme de coco', 'beurre de coco', 'lait d amande', 'creme d amande', 'beurre d amande', 'lait d avoine',
  'creme d avoine', 'lait de riz', 'creme de riz', 'lait de noisette', 'beurre de noisette', 'lait de cajou', 'creme de cajou',
  'creme de noix de cajou', 'creme de marron', 'beurre de cacahuete', 'beurre d arachide', 'beurre de cacao', 'beurre de karite',
];

/** What the library reads in the ingredients of a recipe: protein families and diet. */
export interface LibraryIngredientFacets {
  families: readonly ProteinFamily[];
  diet: Readonly<Record<LibraryDiet, LibraryDietStatus>>;
}

const families = (lines: readonly { name: string }[]) => (lines.length ? extractRecipeFacets(lines, { generatedAt: '' }).protein_families : []);

/**
 * Protein families and diet of a library recipe, for this search only (decision of 7 December
 * 2026, gap to D4). A recipe is hidden only when an ingredient word names meat, poultry, fish or
 * seafood (with the protein rule, so « blanc de poulet » counts), plus eggs, dairy and honey for
 * a vegan diet. Unrecognised words do not make it uncertain: `evaluateConstraints` reads exact
 * names only, and nearly every card would stay « à vérifier ». A recipe without any named
 * ingredient is never vegetarian nor vegan: it stays to check. A line naming a plant product
 * keeps only the tofu family: « steak de soja » is no beef.
 */
export function libraryIngredientFacets(ingredients: readonly { name: string }[]): LibraryIngredientFacets {
  const named = ingredients.filter(line => line.name.trim()).map(line => ({ line, text: facetText(line.name) }));
  if (!named.length) return { families: [], diet: { vegetarien: 'verify', vegan: 'verify' } };
  const isPlant = (text: string) => facetTextHasToken(text, PLANT_TOKENS);
  const animal = named.filter(({ text }) => !isPlant(text));
  const plant = named.filter(({ text }) => isPlant(text));
  const animalFamilies = families(animal.map(({ line }) => line));
  const plantFamilies = families(plant.map(({ line }) => line)).filter(family => family === 'tofu');
  const flesh = animalFamilies.some(family => FLESH_FAMILIES.includes(family))
    || animal.some(({ text }) => facetTextHasToken(text, OTHER_FLESH_TOKENS));
  const byproduct = animalFamilies.includes('oeuf')
    || animal.some(({ text }) => facetTextHasToken(text, ANIMAL_BYPRODUCT_TOKENS) || facetTextHasToken(text, OTHER_BYPRODUCT_TOKENS));
  return {
    families: [...new Set([...animalFamilies, ...plantFamilies])].sort(),
    diet: { vegetarien: flesh ? 'incompatible' : 'compatible', vegan: flesh || byproduct ? 'incompatible' : 'compatible' },
  };
}

/** Diet of a library recipe (see `libraryIngredientFacets`). */
export function recipeDietStatus(ingredients: readonly { name: string }[], diet: LibraryDiet): LibraryDietStatus {
  return libraryIngredientFacets(ingredients).diet[diet];
}
