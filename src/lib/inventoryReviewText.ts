/**
 * V11-05 E8 — the words of the inventory review, and the fields of one lot read into its choice.
 * Pure: the page and its tests share them.
 */
import { formatNumber, type WasteReason } from '@smart/shared';
import type { ReviewChoice, ReviewSegment } from './inventoryReview';

export const lotsText = (count: number): string => `${count} ${count > 1 ? 'lots' : 'lot'}`;
const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

/** « Lots 1 à 20 » within a location of several segments, « 12 lots » for a location of one. */
export function segmentRange(segment: ReviewSegment, size: number): string {
  if (segment.count <= segment.lots.length) return lotsText(segment.count);
  const first = segment.index * size + 1;
  return `Lots ${first} à ${first + segment.lots.length - 1}`;
}

/** « Placard · lots 1 à 20 sur 45 », or « Frigo · 2 lots » for a location of one segment. */
export function segmentTitle(segment: ReviewSegment, size: number): string {
  if (segment.count <= segment.lots.length) return `${segment.label} · ${lotsText(segment.count)}`;
  const first = segment.index * size + 1;
  return `${segment.label} · lots ${first} à ${first + segment.lots.length - 1} sur ${segment.count}`;
}

/** The id of a segment's button on the overview, to come back to it. */
export const segmentButtonId = (key: string): string => `review-segment-${key.replace(/[^a-z0-9-]/gi, '-')}`;
export const reviewedText = (reviewed: number, total: number): string => `${plural(reviewed, 'lot revu', 'lots revus')} sur ${total}`;
export const chosenText = (chosen: number, total: number): string => `${plural(chosen, 'lot choisi', 'lots choisis')} sur ${total}`;
export const confirmText = (count: number): string => count > 1 ? `Confirmer ces ${count} lots` : 'Confirmer ce lot';

export const WASTE_REASONS: ReadonlyArray<{ value: WasteReason; label: string }> = [
  { value: 'expired', label: 'Périmé' }, { value: 'spoiled', label: 'Abîmé / moisi' },
  { value: 'leftover', label: 'Reste de repas' }, { value: 'other', label: 'Autre' },
];

/** What a confirmed segment did: « 17 gardés, 1 corrigé, 1 consommé, 1 perte. 2 lots rangés. » */
export function choiceSummary(choices: readonly ReviewChoice[]): string {
  const count = (action: ReviewChoice['action']) => choices.filter(choice => choice.action === action).length;
  const parts = [
    [count('keep'), 'gardé', 'gardés'], [count('set_quantity'), 'corrigé', 'corrigés'],
    [count('consumed'), 'consommé', 'consommés'], [count('waste'), 'perte', 'pertes'],
  ] as const;
  const placed = choices.filter(choice => 'location' in choice && choice.location).length;
  const done = parts.filter(([value]) => value > 0).map(([value, one, many]) => plural(value, one, many)).join(', ');
  return `${done}.${placed ? ` ${plural(placed, 'lot rangé', 'lots rangés')}.` : ''}`;
}

const reasonLabel = (reason: WasteReason) => WASTE_REASONS.find(item => item.value === reason)?.label ?? 'Autre';

/** What was chosen for a lot, as a confirmed segment shows it. */
export function choiceLabel(choice: ReviewChoice): string {
  const placed = 'location' in choice && choice.location ? ` · rangé dans ${choice.location}` : '';
  switch (choice.action) {
    case 'keep': return `J’en ai encore${placed}`;
    case 'set_quantity': return `Nouvelle quantité : ${formatNumber(choice.quantity)} ${choice.unit}${placed}`;
    case 'consumed': return 'Tout consommé';
    case 'waste': return 'whole_lot' in choice
      ? `Perte : tout le lot (${reasonLabel(choice.reason)})`
      : `Perte : ${formatNumber(choice.quantity)} ${choice.unit} (${reasonLabel(choice.reason)})`;
  }
}

export interface DriftView { kind: 'changed' | 'moved' | 'gone'; quantity?: number; unit?: string | null; location?: string | null }

/** Why a lot is asked again. */
export function driftText(drift: DriftView): string {
  if (drift.kind === 'gone') return 'Ce lot n’est plus dans ton stock : il est laissé de côté.';
  if (drift.kind === 'moved') return drift.location ? `Déplacé vers ${drift.location} depuis le début de l’inventaire.` : 'Retiré de son emplacement depuis le début de l’inventaire.';
  const left = drift.quantity === undefined ? '' : ` : il en reste ${formatNumber(drift.quantity)}${drift.unit ? ` ${drift.unit}` : ''}`;
  return `A changé depuis le début de l’inventaire${left}.`;
}

export type ReviewMode = ReviewChoice['action'];
/** The fields of one lot as typed; read into its choice, or null while one is missing or wrong. */
export interface LotDraft { mode: ReviewMode | null; quantity: string; wholeLot: boolean; wasted: string; reason: WasteReason; location: string | null }

export const emptyDraft = (): LotDraft => ({ mode: null, quantity: '', wholeLot: true, wasted: '', reason: 'expired', location: null });

/** The fields of a choice made before, to show it again. */
export function draftFrom(choice: ReviewChoice | undefined): LotDraft {
  const draft = emptyDraft();
  if (!choice) return draft;
  switch (choice.action) {
    case 'keep': return { ...draft, mode: 'keep', location: choice.location ?? null };
    case 'set_quantity': return { ...draft, mode: 'set_quantity', quantity: formatNumber(choice.quantity, { useGrouping: false }), location: choice.location ?? null };
    case 'consumed': return { ...draft, mode: 'consumed' };
    case 'waste': return 'whole_lot' in choice
      ? { ...draft, mode: 'waste', reason: choice.reason }
      : { ...draft, mode: 'waste', reason: choice.reason, wholeLot: false, wasted: formatNumber(choice.quantity, { useGrouping: false }) };
  }
}

/** A number typed with a comma or a point; null when it is not one. */
export function parseAmount(text: string): number | null {
  const trimmed = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export interface DraftCheck { choice: ReviewChoice | null; error: string | null }

/** The choice of the fields, with the error to show beside them (none while a field is still empty). */
const NO_UNIT = 'Ce lot n’a pas d’unité : choisis une autre action, ou corrige-le dans « Mon stock ».';

export function checkDraft(draft: LotDraft, unit: string, left: number, canPlace: boolean): DraftCheck {
  const location = canPlace && draft.location ? { location: draft.location } : {};
  switch (draft.mode) {
    case null: return { choice: null, error: null };
    case 'keep': return { choice: { action: 'keep', ...location }, error: null };
    case 'consumed': return { choice: { action: 'consumed' }, error: null };
    case 'set_quantity': {
      if (!draft.quantity.trim()) return { choice: null, error: null };
      if (!unit) return { choice: null, error: NO_UNIT };
      const quantity = parseAmount(draft.quantity);
      if (quantity === null) return { choice: null, error: 'Indique une quantité de 0 ou plus.' };
      return { choice: { action: 'set_quantity', quantity, unit, ...location }, error: null };
    }
    case 'waste': {
      if (draft.wholeLot) return { choice: { action: 'waste', reason: draft.reason, whole_lot: true }, error: null };
      if (!draft.wasted.trim()) return { choice: null, error: null };
      if (!unit) return { choice: null, error: NO_UNIT };
      const quantity = parseAmount(draft.wasted);
      if (quantity === null || quantity <= 0) return { choice: null, error: 'Indique la quantité jetée, plus de 0.' };
      if (quantity > left) return { choice: null, error: `Il n’en reste que ${formatNumber(left)} ${unit} : choisis « Tout le lot » ou une quantité plus petite.` };
      return { choice: { action: 'waste', reason: draft.reason, quantity, unit }, error: null };
    }
  }
}
