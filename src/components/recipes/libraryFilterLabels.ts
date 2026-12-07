import { cuisineLabel, type LibraryDiet, type LibraryUnknownFacet } from '@smart/shared';
import { readLibraryFilterDraft, showsUnknown, type LibraryDifficulty, type LibraryMeal, type LibraryProtein, type LibraryTime } from './libraryFilterParams';

/** V11-03 E2: what the filter sheet, its chips and the hidden-recipe notice say. */
export const TIME_LABELS: Record<LibraryTime, string> = { 15: '15 min', 20: '20 min', 30: '30 min', 60: '1 h' };
export const MEAL_LABELS: Record<LibraryMeal, string> = { breakfast: 'Petit-déjeuner', main: 'Plat principal', snack: 'Entrée, dessert, en-cas' };
export const DIFFICULTY_LABELS: Record<LibraryDifficulty, string> = { easy: 'Facile', medium: 'Moyenne', hard: 'Difficile' };
// As in the profile editor.
export const DIET_LABELS: Record<LibraryDiet, string> = { vegetarien: 'Végétarien', vegan: 'Végétalien' };
export const PROTEIN_LABELS: Record<LibraryProtein, string> = {
  poulet: 'Poulet et volaille', boeuf: 'Bœuf', agneau: 'Agneau', poisson: 'Poisson', fruits_de_mer: 'Fruits de mer', tofu: 'Tofu, tempeh, seitan', oeuf: 'Œufs',
};
export const UNKNOWN_LABELS: Record<LibraryUnknownFacet, string> = {
  time: 'durée inconnue', meal: 'type de repas inconnu', difficulty: 'difficulté inconnue', protein: 'ingrédients inconnus',
};
// A chip stands alone: « Moyenne » needs its group.
const DIFFICULTY_CHIPS: Record<LibraryDifficulty, string> = { easy: 'Facile', medium: 'Difficulté moyenne', hard: 'Difficile' };

/** « 0 recette », « 1 recette », « 2 recettes »: the singular below two, as French counts. */
export const recipeCount = (n: number): string => `${n} ${n < 2 ? 'recette' : 'recettes'}`;

export interface LibraryFilterChip {
  key: string;
  label: string;
  /** URL keys its removal clears. */
  remove: string[];
}
type CuisineOption = { key: string; label: string };

/** One chip per active filter, in the order of the sheet, then the ingredient and the incomplete recipes. */
export function libraryFilterChips(params: URLSearchParams, cuisines: readonly CuisineOption[]): LibraryFilterChip[] {
  const { time, meal, difficulty, diet, protein, cuisine } = readLibraryFilterDraft(params);
  const ingredient = (params.get('ingredient') ?? '').trim();
  const chips: (LibraryFilterChip | null)[] = [
    time ? { key: 'time', label: `Jusqu’à ${TIME_LABELS[time]}`, remove: ['time'] } : null,
    meal ? { key: 'meal', label: MEAL_LABELS[meal], remove: ['meal'] } : null,
    difficulty ? { key: 'difficulty', label: DIFFICULTY_CHIPS[difficulty], remove: ['difficulty'] } : null,
    diet ? { key: 'diet', label: DIET_LABELS[diet], remove: ['diet'] } : null,
    protein ? { key: 'protein', label: PROTEIN_LABELS[protein], remove: ['protein'] } : null,
    cuisine ? { key: 'cuisine', label: cuisines.find(option => option.key === cuisine)?.label ?? cuisineLabel(cuisine), remove: ['cuisine'] } : null,
    ingredient ? { key: 'ingredient', label: `Ingrédient : ${(params.get('ingredient_name') ?? '').trim() || 'produit sélectionné'}`, remove: ['ingredient', 'ingredient_name'] } : null,
    showsUnknown(params) ? { key: 'unknown', label: 'Recettes incomplètes incluses', remove: ['unknown'] } : null,
  ];
  return chips.filter((chip): chip is LibraryFilterChip => chip !== null);
}

/** « 3 recettes masquées : durée inconnue (2), type de repas inconnu (2) ». */
export function hiddenUnknownText(hidden: { count: number; by_facet: Partial<Record<LibraryUnknownFacet, number>> }): string {
  const facets = (Object.keys(UNKNOWN_LABELS) as LibraryUnknownFacet[])
    .filter(facet => hidden.by_facet[facet]).map(facet => `${UNKNOWN_LABELS[facet]} (${hidden.by_facet[facet]})`);
  return `${hidden.count} ${hidden.count < 2 ? 'recette masquée' : 'recettes masquées'} : ${facets.join(', ')}`;
}
