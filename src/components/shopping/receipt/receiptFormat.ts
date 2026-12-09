import { formatMoney, formatNumber, formatDate, type ReceiptLine } from '@smart/shared';
import type { ReceiptTarget, ReviewLine } from '@/lib/receiptMatching';

// V11-01 E5b — how a receipt reads on screen: a day, an amount.

/** « 20 novembre », from a calendar day (AAAA-MM-JJ) or an instant. */
export function receiptDay(value: string | null): string | null {
  if (!value) return null;
  return formatDate(value, 'dayMonth') || null;
}

/** « 12,40 € » with the receipt's currency; a bare amount when the currency was not read. */
export function receiptAmount(value: number | null, currency: string | null): string | null {
  if (value === null) return null;
  return currency ? formatMoney(value, currency) : formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Why a line deserves a second look, in words (never by colour only). */
export function checkReasons(line: ReviewLine, read: ReceiptLine): string[] {
  return [
    read.confidence === 'low' && 'lecture incertaine',
    line.match === 'close' && 'produit seulement proche',
    !line.quantityEdited && line.quantitySource === 'list' && 'quantité de ta liste',
    !line.quantityEdited && line.quantitySource === 'assumed' && line.target.kind !== 'skip' && (read.quantity === null ? '1 pièce supposée' : 'unité supposée'),
  ].filter((reason): reason is string => !!reason);
}

/** A target as a value of a native select (« list:<id> », « new », « skip »), and back. */
export const targetValue = (target: ReceiptTarget): string => target.kind === 'list' ? `list:${target.shoppingId}` : target.kind;
export const toTarget = (value: string): ReceiptTarget => value.startsWith('list:') ? { kind: 'list', shoppingId: value.slice(5) } : { kind: value === 'skip' ? 'skip' : 'new' };
