import { BASE_EQUIPMENT_IDS, EQUIPMENT, equipmentById, equipmentFromTerm, equipmentKey } from '@smart/shared';

/** La limite du profil (`settings.equipment`, 30 termes), ustensiles de base compris. */
export const MAX_EQUIPMENT_TERMS = 30;
export const MAX_DEVICES = MAX_EQUIPMENT_TERMS - BASE_EQUIPMENT_IDS.length;

/** Ce que la personne a coché : les appareils du référentiel (hors bases) et ses termes libres. */
export interface KitchenSelection {
  ids: string[];
  custom: string[];
}

export const EMPTY_SELECTION: KitchenSelection = { ids: [], custom: [] };

/** Les appareils hors bases, dans l'ordre du référentiel, sans doublon. */
function orderedIds(ids: Iterable<string>): string[] {
  const wanted = new Set(ids);
  return EQUIPMENT.filter(entry => !entry.base && wanted.has(entry.id)).map(entry => entry.id);
}

function uniqueCustom(terms: Iterable<string>): string[] {
  const byKey = new Map<string, string>();
  for (const term of terms) {
    const clean = term.trim().slice(0, 80);
    const key = equipmentKey(clean);
    if (key && !byKey.has(key)) byKey.set(key, clean);
  }
  return [...byKey.values()];
}

/**
 * Le matériel du profil, lu pour « Ma cuisine ». Une liste vide veut dire « non renseigné » (D2) ; les
 * ustensiles de base sont comptés d'office et ne deviennent pas des tuiles ; un terme du référentiel coche
 * sa tuile, un terme inconnu reste tel qu'il a été écrit.
 */
export function readKitchen(equipment: readonly string[]): KitchenSelection & { declared: boolean } {
  const ids: string[] = [];
  const custom: string[] = [];
  for (const term of equipment) {
    if (!term.trim()) continue;
    const id = equipmentFromTerm(term);
    if (!id) custom.push(term);
    else if (!equipmentById(id)?.base) ids.push(id);
  }
  return { declared: equipment.some(term => !!term.trim()), ids: orderedIds(ids), custom: uniqueCustom(custom) };
}

/** Le brouillon garde aussi le matériel du profil dont il est parti, pour voir s'il a changé ailleurs entre-temps. */
export interface KitchenDraft extends KitchenSelection {
  base: string[];
}

const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

/** Une sélection gardée en brouillon, relue sans confiance : seuls des identifiants connus et des termes libres. */
export function validSelection(value: unknown): KitchenSelection | null {
  if (!value || typeof value !== 'object') return null;
  const { ids, custom } = value as Partial<KitchenSelection>;
  if (!strings(ids) || !strings(custom)) return null;
  return { ids: orderedIds(ids.filter(id => !!equipmentById(id))), custom: uniqueCustom(custom.filter(term => !equipmentFromTerm(term))) };
}

export function validDraft(value: unknown): KitchenDraft | null {
  const selection = validSelection(value);
  const base = (value as Partial<KitchenDraft> | null)?.base;
  return selection && strings(base) ? { ...selection, base } : null;
}

/** Le matériel du profil a-t-il changé depuis que le brouillon en est parti ? */
export function kitchenChanged(base: readonly string[], equipment: readonly string[]): boolean {
  const before = readKitchen(base), now = readKitchen(equipment);
  return before.declared !== now.declared || !sameSelection(before, now);
}

/**
 * La liste écrite dans le profil (D2) : les ustensiles de base d'office, puis les appareils cochés, puis les
 * termes libres, chacun une seule fois. Les libellés du référentiel restent lisibles partout où le profil est lu.
 */
export function kitchenEquipmentList(selection: KitchenSelection): string[] {
  const ids = [...BASE_EQUIPMENT_IDS, ...orderedIds(selection.ids)];
  return [...ids.map(id => equipmentById(id)!.label), ...uniqueCustom(selection.custom.filter(term => !equipmentFromTerm(term)))];
}

export function deviceCount(selection: KitchenSelection): number {
  return selection.ids.length + selection.custom.length;
}

export function sameSelection(a: KitchenSelection, b: KitchenSelection): boolean {
  const keys = (selection: KitchenSelection) => [...orderedIds(selection.ids), ...uniqueCustom(selection.custom).map(equipmentKey).sort()].join('|');
  return keys(a) === keys(b);
}

export function toggleDevice(selection: KitchenSelection, id: string): KitchenSelection {
  const ids = selection.ids.includes(id) ? selection.ids.filter(item => item !== id) : [...selection.ids, id];
  return { ...selection, ids: orderedIds(ids) };
}

export type AddTermResult =
  | { kind: 'device'; id: string; selection: KitchenSelection }
  | { kind: 'base'; id: string }
  | { kind: 'custom'; term: string; selection: KitchenSelection }
  | { kind: 'empty' };

/** « Autre appareil » : un terme du référentiel coche sa tuile, un ustensile de base est déjà compté, le reste rejoint « Autres ». */
export function addTerm(selection: KitchenSelection, term: string): AddTermResult {
  const clean = term.trim().slice(0, 80);
  if (!equipmentKey(clean)) return { kind: 'empty' };
  const id = equipmentFromTerm(clean);
  if (id && equipmentById(id)?.base) return { kind: 'base', id };
  if (id) return { kind: 'device', id, selection: { ...selection, ids: orderedIds([...selection.ids, id]) } };
  return { kind: 'custom', term: clean, selection: { ...selection, custom: uniqueCustom([...selection.custom, clean]) } };
}

export function removeCustom(selection: KitchenSelection, term: string): KitchenSelection {
  const key = equipmentKey(term);
  return { ...selection, custom: selection.custom.filter(item => equipmentKey(item) !== key) };
}

export function deviceLabel(count: number): string {
  return `${count} appareil${count > 1 ? 's' : ''}`;
}

/** Ce que dit la ligne « Ma cuisine » du Profil : rien tant que le profil n'est pas lu. */
export function kitchenSummary(equipment: readonly string[] | undefined): string | undefined {
  if (!equipment) return undefined;
  const kitchen = readKitchen(equipment);
  if (!kitchen.declared) return 'À renseigner';
  const count = deviceCount(kitchen);
  return count ? deviceLabel(count) : 'Les bases';
}

