import { calendarDaysUntil } from '@smart/shared';
import type { FrequentView, RestockView } from '@/hooks/useShoppingSuggestions';
import { formatShoppingQuantity } from './shoppingChanges';

/** « 0,75 kg ». */
export const suggestionAmount = (quantity: number, unit: string | null) => `${formatShoppingQuantity(quantity)} ${unit ?? ''}`.trim();

/** Food words whose « h » is aspirated: no elision before them (« de haricots », « de homard »). */
const ASPIRATED_H = /^h(aricot|ach|areng|omard|oublon|amburger|ot[- ]dog|addock|alloumi|ampe|ari)/i;
/** « de Riz », « d’Œufs », « d’Huile », « de Yaourts », « de Haricots ». */
export const ofProduct = (name: string) =>
  (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) || (/^h/i.test(name) && !ASPIRATED_H.test(name)) ? `d’${name}` : `de ${name}`);

/** Why a product is proposed to restock (D5), in words. */
export function restockReason(item: RestockView): string {
  const unit = item.unit ?? '';
  if (item.kind === 'verify') {
    if (item.reason === 'past_date') return 'Date dépassée : vérifie ce qu’il en reste dans ton stock.';
    return item.counted ? `Au moins ${suggestionAmount(item.counted, unit)} en stock ; le reste n’est pas compté en ${unit}.`
      : `Quantité à vérifier : ton stock n’est pas compté en ${unit}.`;
  }
  if (item.kind === 'missing' || !item.threshold) return 'Il n’en reste plus.';
  return item.counted ? `Il en reste ${suggestionAmount(item.counted, unit)} sur ${suggestionAmount(item.threshold.quantity, unit)}.`
    : `Il n’en reste plus (à garder : ${suggestionAmount(item.threshold.quantity, unit)}).`;
}

/** What the count leaves aside: unverified quantities counted, lots past their use-by date. */
export function restockNotes(item: Pick<RestockView, 'unverified' | 'expiredUseBy'>): string[] {
  return [
    ...(item.unverified ? ['D’après des quantités non vérifiées.'] : []),
    ...(item.expiredUseBy === 1 ? ['1 lot à DLC dépassée n’est pas compté.'] : item.expiredUseBy > 1 ? [`${item.expiredUseBy} lots à DLC dépassée ne sont pas comptés.`] : []),
  ];
}

/** Why a product is a frequent purchase (D10). */
export function frequentReason(item: FrequentView, now: Date): string {
  const days = Math.max(0, -(calendarDaysUntil(item.lastStoredAt, now) ?? 0));
  const last = days === 0 ? 'aujourd’hui' : `il y a ${days} ${days === 1 ? 'jour' : 'jours'}`;
  return `Rangé ${item.count} fois en 60 jours, la dernière ${last}.`;
}
