import type { RecipeLibraryItem } from '@smart/shared';

/** L'ancre d'une carte de la bibliothèque, pour revenir à sa place après la fiche (useRecipeListReturn). */
export const libraryAnchor = (item: RecipeLibraryItem): string => `recipe-card-${item.reference.source}-${item.reference.id}`;

/** Le « + » de Recettes, où revient le focus quand la feuille d'ajout se ferme sans choix. */
export const ADD_BUTTON_ID = 'recipes-add';
