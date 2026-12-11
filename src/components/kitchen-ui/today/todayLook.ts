/**
 * Refonte 2026-12-09 — ce que montre le nouvel « Aujourd'hui » : la part d'une recette que le stock
 * couvre, ce qu'il reste à acheter et le moment du repas. Pur : les données viennent des hooks.
 */
import { APP_LOCALE, needsPurchase, type StockAllocation, type StockMissing } from '@smart/shared';
import type { MenuMealType } from '@/hooks/useWeeklyMenu';
import { cn } from '@/lib/utils';

export interface StockCoverage {
  /** Les ingrédients que le stock couvre… */
  have: number;
  /** …sur ceux que la recette demande. */
  total: number;
  /** Ce qu'il faut acheter : absent ou en quantité insuffisante. */
  toBuy: StockMissing[];
}

interface Availability { missing: readonly StockMissing[]; allocations: readonly StockAllocation[] }

/**
 * La couverture d'une recette par le stock, d'après l'évaluation du serveur : chaque ingrédient compte
 * une fois, qu'il soit pris dans un lot, manquant, ou les deux (quantité insuffisante). Un ingrédient à
 * vérifier (quantité ou unité inconnue) n'est pas « à acheter ». Null sans ingrédient évalué.
 */
export function stockCoverage(availability: Availability | null | undefined): StockCoverage | null {
  if (!availability) return null;
  const indexes = new Set([...availability.allocations, ...availability.missing].map(item => item.ingredient_index));
  if (indexes.size === 0) return null;
  const toBuy = availability.missing.filter(needsPurchase);
  const buying = new Set(toBuy.map(item => item.ingredient_index));
  return { have: indexes.size - buying.size, total: indexes.size, toBuy };
}

/** « ce soir », « ce midi »… : le moment du repas, après « pour » dans une phrase. */
export const MEAL_MOMENT: Record<MenuMealType, string> = { breakfast: 'ce matin', lunch: 'ce midi', dinner: 'ce soir', snack: 'ta pause' };
/** « Ce soir » : la pastille posée sur la photo du repas. */
export const MEAL_BADGE: Record<MenuMealType, string> = { breakfast: 'Ce matin', lunch: 'Ce midi', dinner: 'Ce soir', snack: 'Ta pause' };
/** L'icône de la pastille : la lune le soir, le soleil le jour. */
export const MEAL_EMOJI: Record<MenuMealType, string> = { breakfast: 'sun', lunch: 'sun', dinner: 'moon', snack: 'sparkles' };

/** « Œufs » → « oeuf » : sans accents, ligatures ni pluriel simple, pour rapprocher deux noms. */
export function nameKey(text: string): string {
  return text.toLocaleLowerCase(APP_LOCALE).replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '')
    .trim().replace(/\s+/g, ' ').replace(/[sx]$/, '');
}

/** « Échalotes, crème et 2 autres » : les noms à acheter, en une ligne courte. */
export function namesLine(names: readonly string[], shown = 2): string {
  const clean = names.map(name => name.trim()).filter(Boolean);
  if (clean.length <= shown + 1) {
    return clean.length < 2 ? clean.join('') : `${clean.slice(0, -1).join(', ')} et ${clean[clean.length - 1]}`;
  }
  const rest = clean.length - shown;
  return `${clean.slice(0, shown).join(', ')} et ${rest} ${rest > 1 ? 'autres' : 'autre'}`;
}

/** Des portions utilisables : la page de la recette refuse le stock sans elles (`canUseStock`). */
export function validServings(count: number | null | undefined): count is number {
  return count != null && Number.isFinite(count) && count > 0 && count <= 100;
}

/** « 25 min », ou rien sans durée connue. */
export function minutesLabel(minutes: number | null | undefined): string | null {
  return minutes != null && Number.isFinite(minutes) && minutes > 0 ? `${Math.round(minutes)} min` : null;
}

/** « 2 personnes », ou rien sans portions connues. */
export function servingsLabel(servings: number | null | undefined): string | null {
  return servings != null && Number.isFinite(servings) && servings > 0 ? `${servings} ${servings === 1 ? 'personne' : 'personnes'}` : null;
}

/** « échalotes » → « Échalotes ». */
export function capitalized(text: string): string {
  const clean = text.trim();
  return clean ? clean.charAt(0).toLocaleUpperCase(APP_LOCALE) + clean.slice(1) : clean;
}

/** Le bouton blanc plein de la carte : « Cuisiner », ou le lien vers la recette ou les menus. */
export const heroActionClass = cn(
  'flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-elevated px-5 text-k17 font-bold text-ink',
  'outline-none focus-visible:ring-4 focus-visible:ring-white/60 disabled:opacity-70',
);
