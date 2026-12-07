import { z } from 'zod';
import { boundedMemo } from './memo.js';
import { MealContextSchema } from './personalization.js';
import { ConcreteRecipeReferenceSchema } from './recipe-evaluation.js';
import { recipeSearchWords, recipeWordMatches } from './recipe-search.js';

/** Recipe library read by the server (PRP V11-03, sections 6 to 8): E1 and E2 fields. */
export const RECIPE_LIBRARY_PAGE_SIZE = 24;
/** Shorter words are no search (PRP V11-03, section 10). */
export const RECIPE_LIBRARY_MIN_WORD_LENGTH = 3;

export function librarySearchWords(query: string): string[] {
  return recipeSearchWords(query).filter(word => word.length >= RECIPE_LIBRARY_MIN_WORD_LENGTH);
}

/** E2 facets whose value can be unknown: such a recipe leaves the result, and the answer says how many. */
export const LIBRARY_UNKNOWN_FACETS = ['time', 'meal', 'difficulty', 'protein'] as const;
export type LibraryUnknownFacet = typeof LIBRARY_UNKNOWN_FACETS[number];
/** Protein families offered as a filter: `mixte` is a combination of them, not a choice. */
export const LIBRARY_PROTEINS = ['poulet', 'boeuf', 'agneau', 'poisson', 'fruits_de_mer', 'tofu', 'oeuf'] as const;

// Fields of later steps (collections, other sorts) are refused until delivered.
export const RecipeLibraryQuerySchema = z.object({
  q: MealContextSchema.shape.query,
  origin: z.enum(['all', 'personal', 'favorites']).default('all'),
  cuisine: z.string().trim().min(1).max(64).optional(),
  ingredient: z.object({
    product_id: z.string().trim().min(1).max(64).optional(),
    name: z.string().trim().min(1).max(200),
  }).strict().optional(),
  /** Total time in minutes; a total of 0 or a missing time is unknown. */
  max_minutes: z.number().int().min(5).max(600).optional(),
  /** The engine's meal groups: lunch and dinner dishes are one main meal (decision of 7 December 2026). */
  meal: z.enum(['breakfast', 'main', 'snack']).optional(),
  /** Difficulty 1–2, 3 and 4–5 (V11-03 E0); a 3 is real. */
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  protein: z.enum(LIBRARY_PROTEINS).optional(),
  diet: z.enum(['vegetarien', 'vegan']).optional(),
  /** Keeps the recipes an active facet cannot place. */
  include_unknown: z.literal(true).optional(),
  sort: z.enum(['relevance', 'added']).optional(),
  cursor: z.string().min(1).max(512).optional(),
}).strict().superRefine((query, context) => {
  if (query.sort === 'relevance' && !librarySearchWords(query.q ?? '').length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['sort'], message: 'A relevance order needs a searchable word.' });
  }
});
export type RecipeLibraryQuery = z.infer<typeof RecipeLibraryQuerySchema>;
export type RecipeLibraryQueryInput = z.input<typeof RecipeLibraryQuerySchema>;

export const RecipeLibraryItemSchema = z.object({
  reference: ConcreteRecipeReferenceSchema,
  /** Catalogue reference of a saved copy, used by « À cuisiner bientôt ». */
  queue_reference: ConcreteRecipeReferenceSchema.optional(),
  name: z.string().min(1),
  image: z.string().nullable(),
  image_origin: z.enum(['personal', 'catalog']).nullable(),
  duration_minutes: z.number().finite().nonnegative().nullable(),
  servings: z.number().finite().positive().nullable(),
  origin: z.enum(['mine', 'public', 'catalog']),
  can_save: z.boolean(),
  /** With a diet filter only: « verify » when the ingredients cannot tell (no ingredient at all). */
  diet_status: z.enum(['compatible', 'verify']).optional(),
}).strict();
export type RecipeLibraryItem = z.infer<typeof RecipeLibraryItemSchema>;

const count = z.number().int().nonnegative();
export const RecipeLibraryPageSchema = z.object({
  items: z.array(RecipeLibraryItemSchema).max(RECIPE_LIBRARY_PAGE_SIZE),
  total: count,
  next_cursor: z.string().nullable(),
  cuisines: z.array(z.object({ key: z.string().min(1), label: z.string().min(1) }).strict()),
  calculated_at: z.string().datetime(),
  /** With a time, meal, difficulty or protein filter only: recipes left out for an unknown value, each counted once. */
  hidden_unknown: z.object({
    count,
    by_facet: z.object({ time: count.optional(), meal: count.optional(), difficulty: count.optional(), protein: count.optional() }).strict(),
  }).strict().optional(),
}).strict();
export type RecipeLibraryPage = z.infer<typeof RecipeLibraryPageSchema>;

/** Search words of one text: the same title or ingredient comes back on every request. */
const textWords = boundedMemo(recipeSearchWords, 20_000, { maxKeyLength: 200 });
const unique = (texts: readonly string[]) => [...new Set(texts.flatMap(text => textWords(text)))];

export interface RecipeLibrarySearchIndex {
  /** Title words in order, padded with spaces, for the exact phrase. */
  readonly phrase: string;
  readonly title: readonly string[];
  readonly ingredients: readonly string[];
  readonly tags: readonly string[];
}
export function recipeLibraryIndex(fields: { name: string; ingredients: readonly string[]; tags: readonly string[] }): RecipeLibrarySearchIndex {
  const title = textWords(fields.name);
  return { phrase: ` ${title.join(' ')} `, title: [...new Set(title)], ingredients: unique(fields.ingredients), tags: unique(fields.tags) };
}

/** 4 exact title phrase, 3 title, 2 ingredient, 1 tag, 0 no match. */
export type RecipeLibraryMatchScore = 0 | 1 | 2 | 3 | 4;

/**
 * Every searched word must match a word of the title, the ingredients or the tags,
 * with the tolerance of `recipeWordMatches`. One matcher serves a whole request:
 * a word shared by many recipes (« sel », « oignon ») is compared once.
 */
export function recipeLibraryMatcher(words: readonly string[]): (index: RecipeLibrarySearchIndex) => RecipeLibraryMatchScore {
  const known = words.map(() => new Map<string, boolean>());
  const matches = (position: number, word: string) => {
    const cached = known[position].get(word);
    if (cached !== undefined) return cached;
    const hit = recipeWordMatches(word, words[position]);
    known[position].set(word, hit);
    return hit;
  };
  const phrase = ` ${words.join(' ')} `;
  return index => {
    if (!words.length) return 0;
    let level: RecipeLibraryMatchScore = 3;
    for (let position = 0; position < words.length; position++) {
      const found = (pool: readonly string[]) => pool.some(word => matches(position, word));
      if (found(index.title)) continue;
      if (found(index.ingredients)) level = Math.min(level, 2) as RecipeLibraryMatchScore;
      else if (found(index.tags)) level = 1;
      else return 0;
    }
    return level === 3 && index.phrase.includes(phrase) ? 4 : level;
  };
}
