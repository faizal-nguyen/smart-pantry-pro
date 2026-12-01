/**
 * V11-05 E4 — the words of the conservation marker. It always says « estimation », never « périmé »:
 * a marker past its range reads « à vérifier ». Pure.
 */
import { calendarDate, calendarDaysUntil, type ConservationHint, type ConservationPlace } from '@smart/shared';

const PLACE: Record<ConservationPlace, string> = { fridge: 'au réfrigérateur', freezer: 'au congélateur', pantry: 'au placard' };
const UNIT: Record<ConservationHint['duration']['unit'], [string, string]> = { day: ['jour', 'jours'], week: ['semaine', 'semaines'], month: ['mois', 'mois'] };

/** 05/12, with the year when it is not this one (05/12/2027). */
export function shortDay(day: string, now: Date): string {
  const [year, month, date] = day.split('-');
  return year === calendarDate(now)?.slice(0, 4) ? `${date}/${month}` : `${date}/${month}/${year}`;
}
const longDay = (day: string) => day.split('-').reverse().join('/');

/** A marker whose range is over: to check now, never « périmé », never worded like a written date past. */
export const hintPast = (hint: ConservationHint, now: Date): boolean => (calendarDaysUntil(hint.to, now) ?? 0) < 0;

/** The line of a lot without a date: « Repère : du 05/12 au 07/12 · estimation ». */
export function hintLabel(hint: ConservationHint, now: Date): string {
  const name = hint.state === 'if_unopened' ? 'Repère si non ouvert' : 'Repère';
  if (hintPast(hint, now)) return `${name} passé (jusqu’au ${shortDay(hint.to, now)}) : à vérifier · estimation`;
  const range = hint.from === hint.to ? `vers le ${shortDay(hint.from, now)}` : `du ${shortDay(hint.from, now)} au ${shortDay(hint.to, now)}`;
  return `${name} : ${range} · estimation`;
}

/** « 1 à 2 mois au réfrigérateur », « 3 jours au réfrigérateur ». */
export function hintDuration(hint: ConservationHint): string {
  const { min, max, unit } = hint.duration;
  const [one, many] = UNIT[unit];
  const amount = min === max ? `${min} ${min > 1 ? many : one}` : `${min} à ${max} ${many}`;
  return `${amount} ${PLACE[hint.place]}`;
}

/** Where the range starts from: the opening, the day the lot entered its place, or the day it was added. */
export function hintStart(hint: ConservationHint): string {
  const day = longDay(hint.start.date);
  if (hint.start.kind === 'opened') return `depuis l’ouverture le ${day}`;
  if (hint.start.kind === 'stored') return `depuis son rangement ici le ${day}`;
  return `depuis l’ajout au stock le ${day}`;
}

export const openedLabel = (openedAt: string, now: Date): string => `Ouvert le ${shortDay(openedAt, now)}`;
