import { formatDate, formatMoney, formatNumber } from '@smart/shared';
import { EXPIRY_HORIZON_DAYS, type StockInsights } from '@/lib/stockInsights';
import { knownCost, WASTE_WINDOW_DAYS, type WasteEvent, type WastePeriod, type WasteReason, type WasteSummary } from '@/lib/wasteSummary';

/**
 * Les mots de « Mes analyses » dans la nouvelle interface (PRP V11-06) : chaque chiffre avec sa période et ce
 * qu'il laisse de côté ; un chargement ou un échec ne s'écrit jamais comme un zéro, un zéro mesuré si.
 */

/** Le nom qui suit un nombre affiché en grand : « 1 lot », « 3 lots ». */
export const plural = (count: number, one: string, many: string) => (count > 1 ? many : one);
const lots = (count: number) => `${count} ${plural(count, 'lot', 'lots')}`;

export function stockHorizon({ horizon }: StockInsights): string {
  return `d’ici le ${formatDate(horizon, 'weekdayDayMonth')}`;
}

export const SOON_LABEL = `à utiliser sous ${EXPIRY_HORIZON_DAYS} jours`;

/** Ce que la fenêtre laisse de côté, pour que « 0 lot » ne se lise jamais comme « rien à utiliser ». */
export function stockCoverage({ undatedLots, expiredLots }: StockInsights): string {
  const parts: string[] = [];
  if (undatedLots > 0) parts.push(`${lots(undatedLots)} sans date`);
  if (expiredLots > 0) parts.push(`${lots(expiredLots)} à date dépassée`);
  if (parts.length === 0) return 'Tous tes lots ont une date à venir.';
  const counted = undatedLots + expiredLots > 1 ? 'comptés' : 'compté';
  return `${parts.join(' et ')} : ${counted} en stock, pas dans les 7 jours.`;
}

export const REASON_LABELS: Record<WasteReason, string> = { expired: 'Périmé', spoiled: 'Abîmé', leftover: 'Reste', other: 'Autre' };

/** La couleur de chaque motif, la même partout : barre, pastille. */
export const REASON_TONES: Record<WasteReason, string> = {
  expired: 'bg-amber-ink',
  spoiled: 'bg-rose-ink',
  leftover: 'bg-sky-ink',
  other: 'bg-lilac-ink',
};

export const PERIODS: ReadonlyArray<{ id: WastePeriod; label: string }> = [
  { id: 'last30', label: `${WASTE_WINDOW_DAYS} derniers jours` },
  { id: 'all', label: 'Depuis le début' },
];

const sinceLabel = (start: string, end: string) =>
  `depuis le ${formatDate(start, start.slice(0, 4) === end.slice(0, 4) ? 'dayMonth' : 'dayMonthYear')}`;

/** La période d'un total : « 30 derniers jours, depuis le 12 novembre », ou « depuis le 3 mars 2025 ». */
export function periodLabel(period: WastePeriod, summary: WasteSummary): string {
  if (summary.start === null) return 'Aucune déclaration datée';
  const since = sinceLabel(summary.start, summary.end);
  return period === 'last30' ? `${WASTE_WINDOW_DAYS} derniers jours, ${since}` : since.charAt(0).toUpperCase() + since.slice(1);
}

export function undatedLabel(count: number): string {
  return count > 1 ? `${count} déclarations sans date utilisable, non comptées.` : '1 déclaration sans date utilisable, non comptée.';
}

/** Le coût d'une période : la somme des coûts connus, et sur combien de pertes ; jamais un coût deviné. */
export function costLine(summary: WasteSummary): { amount: string | null; note: string } {
  if (summary.knownCostCount === 0) return { amount: null, note: 'Coût inconnu pour les pertes de la période.' };
  const pertes = plural(summary.knownCostCount, 'perte', 'pertes');
  return { amount: formatMoney(summary.knownCostTotal), note: `connu pour ${summary.knownCostCount} ${pertes} sur ${summary.count}` };
}

export function eventDay(event: WasteEvent): string {
  return formatDate(event.occurred_at, 'dayMonthYear') || 'Date inconnue';
}

function quantityLabel(event: WasteEvent): string | null {
  const amount = Number(event.quantity);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return `${formatNumber(amount, { maximumFractionDigits: 2 })}${event.unit_type ? ` ${event.unit_type}` : ''}`;
}

/** La ligne sous le nom d'une déclaration : date, motif, catégorie, quantité, coût connu. */
export function eventDetails(event: WasteEvent): string {
  const cost = knownCost(event.estimated_cost_eur);
  return [eventDay(event), REASON_LABELS[event.reason], event.category, quantityLabel(event), cost === null ? null : formatMoney(cost)]
    .filter(Boolean)
    .join(' · ');
}

export interface Bar {
  key: string;
  label: string;
  count: number;
  /** Classe de remplissage de la barre. */
  tone: string;
}

export function reasonBars(summary: WasteSummary): Bar[] {
  return summary.byReason.map(item => ({ key: item.reason, label: REASON_LABELS[item.reason], count: item.count, tone: REASON_TONES[item.reason] }));
}

export function categoryBars(summary: WasteSummary): Bar[] {
  const bars = summary.byCategory.map(item => ({ key: item.category, label: item.category, count: item.count, tone: 'bg-ink/70' }));
  if (summary.otherCategoriesCount > 0) bars.push({ key: '__autres', label: 'Autres catégories', count: summary.otherCategoriesCount, tone: 'bg-ink/35' });
  return bars;
}
