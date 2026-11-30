/**
 * Shaping of a recipe read by a model into an `ImportedRecipeDraft`, shared by the link import
 * (PRP-220.13) and the recipe page scan (V11-06 S3). Pure, no I/O:
 * - `shapeDraft`: defensive normalisation of the model's JSON before Zod validation;
 * - `withConfidence`: the confidence of a validated draft and the warnings shown in the editor.
 */
import type { ExtractionMethod, ImportedRecipeDraft, SocialPlatform } from '@smart/shared';

import type { PlatformContextMetadata } from './platforms/types.js';

/** What a draft records of its source. A `PlatformContext` is one; a scanned page has no address. */
export interface DraftContext {
  platform: SocialPlatform;
  extractionMethod: ExtractionMethod;
  sourceUrl?: string;
  canonicalUrl?: string;
  metadata: PlatformContextMetadata;
}

/** Title of a draft when neither the model nor the source gives one (the schema requires a title). */
export const DEFAULT_DRAFT_TITLE = 'Recette importee';

const NAME_MAX = 200;
const UNIT_MAX = 50;
const NOTES_MAX = 500;
const STEP_MAX = 2000;
const TITLE_MAX = 300;
const DESCRIPTION_MAX = 3000;
const LABEL_MAX = 100;
const TAGS_MAX = 20;
const MINUTES_MAX = 1440;
const SERVINGS_MAX = 50;

type Fields = Record<string, unknown>;
const fields = (value: unknown): Fields => (value && typeof value === 'object' ? value as Fields : {});
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** A whole number from 0, rounded and capped at `max`; anything else is left out. */
export function positiveInt(value: unknown, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const n = Math.round(value);
  if (n < 0) return undefined;
  return n > max ? max : n;
}

function ingredient(raw: unknown): Fields | null {
  if (!raw || typeof raw !== 'object') return null;
  const { name, quantity, unit, notes } = raw as Fields;
  const named = text(name);
  if (!named) return null;
  return {
    name: named.slice(0, NAME_MAX),
    ...(typeof quantity === 'number' && Number.isFinite(quantity) ? { quantity: Math.max(0, quantity) } : {}),
    ...(text(unit) ? { unit: text(unit).slice(0, UNIT_MAX) } : {}),
    ...(text(notes) ? { notes: text(notes).slice(0, NOTES_MAX) } : {}),
  };
}

function instruction(raw: unknown, index: number): Fields | null {
  const { description, step, durationSeconds } = fields(raw);
  const said = text(description) || text(raw);
  if (!said) return null;
  return {
    step: typeof step === 'number' && step >= 1 ? step : index + 1,
    description: said.slice(0, STEP_MAX),
    ...(typeof durationSeconds === 'number' && durationSeconds >= 0 ? { durationSeconds: Math.round(durationSeconds) } : {}),
  };
}

const present = <T>(item: T | null): item is T => item !== null;

/** The model's answer, shaped for `ImportedRecipeDraftSchema`; the confidence is set by `withConfidence`. */
export function shapeDraft(input: unknown, context: DraftContext, fallbackTitle: string = DEFAULT_DRAFT_TITLE): unknown {
  const answer = fields(input);
  const { metadata } = context;
  const ingredients = Array.isArray(answer.ingredients) ? answer.ingredients.map(ingredient).filter(present) : [];
  const instructions = Array.isArray(answer.instructions) ? answer.instructions.map(instruction).filter(present) : [];
  const tags = Array.isArray(answer.tags)
    ? answer.tags.filter((tag): tag is string => typeof tag === 'string').map(tag => tag.trim()).filter(Boolean).slice(0, TAGS_MAX)
    : [];

  return {
    title: text(answer.title).slice(0, TITLE_MAX) || (metadata.title?.slice(0, TITLE_MAX) ?? fallbackTitle),
    description: typeof answer.description === 'string' ? answer.description.slice(0, DESCRIPTION_MAX) : undefined,
    ingredients,
    instructions,
    prepTimeMinutes: positiveInt(answer.prepTimeMinutes, MINUTES_MAX),
    cookTimeMinutes: positiveInt(answer.cookTimeMinutes, MINUTES_MAX),
    restTimeMinutes: positiveInt(answer.restTimeMinutes, MINUTES_MAX),
    servings: positiveInt(answer.servings, SERVINGS_MAX),
    cuisineCategory: typeof answer.cuisineCategory === 'string' ? answer.cuisineCategory.slice(0, LABEL_MAX) : undefined,
    mealType: typeof answer.mealType === 'string' ? answer.mealType.slice(0, LABEL_MAX) : undefined,
    tags,
    imageUrl: metadata.thumbnailUrl,
    // Overwritten by withConfidence; the schema requires the field before it.
    confidence: 0,
    extractionWarnings: [],
    source: {
      platform: context.platform,
      sourceUrl: context.sourceUrl,
      canonicalUrl: context.canonicalUrl,
      authorName: metadata.authorName,
      authorHandle: metadata.authorHandle,
      authorUrl: metadata.authorUrl,
      thumbnailUrl: metadata.thumbnailUrl,
      originalTitle: metadata.title,
      originalDescription: metadata.description,
      importedAt: new Date().toISOString(),
      extractionMethod: context.extractionMethod,
    },
  };
}

// ---- Confidence (mirror of client/helpers/confidence.ts) ------------

export interface ConfidenceInput {
  hasTitle: boolean;
  ingredientCount: number;
  ingredientWithQuantityCount: number;
  instructionCount: number;
  hasImage: boolean;
  hasTimes: boolean;
  hasServings: boolean;
  hasOversizedIngredient: boolean;
  extractionMethod: ExtractionMethod;
}

export function computeConfidence(input: ConfidenceInput): { confidence: number; warnings: string[] } {
  const warnings: string[] = [];
  let score = 0;

  if (input.hasTitle) score += 0.15;
  else warnings.push('Titre manquant');

  if (input.ingredientCount >= 3) score += 0.25;
  else if (input.ingredientCount > 0) {
    score += 0.1;
    warnings.push("Peu d'ingredients detectes (< 3)");
  } else {
    warnings.push('Aucun ingredient detecte');
  }

  if (input.ingredientCount > 0) {
    const ratio = input.ingredientWithQuantityCount / input.ingredientCount;
    if (ratio >= 0.5) score += 0.15;
    else warnings.push('Quantites souvent absentes');
  }

  if (input.instructionCount >= 2) score += 0.2;
  else if (input.instructionCount > 0) {
    score += 0.05;
    warnings.push('Peu d\'etapes detectees (< 2)');
  } else {
    warnings.push('Aucune etape detectee');
  }

  if (input.hasImage) score += 0.05;
  if (input.hasTimes) score += 0.1;
  if (input.hasServings) score += 0.05;

  if (input.hasOversizedIngredient) {
    score -= 0.1;
    warnings.push('Un ingredient semble suspicieusement long');
  }

  // Method ceiling: pure metadata cannot reach high confidence.
  const ceiling = input.extractionMethod === 'oembed' || input.extractionMethod === 'metadata' ? 0.6 : 1;
  if (score > ceiling) {
    score = ceiling;
    warnings.push('Extraction basee sur metadonnees seulement');
  }

  const confidence = Math.max(0, Math.min(1, Number(score.toFixed(3))));
  return { confidence, warnings };
}

/** The draft with its confidence and warnings, for the way its source was read. */
export function withConfidence(draft: ImportedRecipeDraft, extractionMethod: ExtractionMethod): ImportedRecipeDraft {
  const { confidence, warnings } = computeConfidence({
    hasTitle: draft.title.trim().length > 0,
    ingredientCount: draft.ingredients.length,
    ingredientWithQuantityCount: draft.ingredients.filter(item => item.quantity !== undefined).length,
    instructionCount: draft.instructions.length,
    hasImage: !!draft.imageUrl,
    hasTimes: draft.prepTimeMinutes !== undefined || draft.cookTimeMinutes !== undefined,
    hasServings: draft.servings !== undefined,
    hasOversizedIngredient: draft.ingredients.some(item => item.name.length > 150),
    extractionMethod,
  });
  return { ...draft, confidence, extractionWarnings: warnings };
}
