/**
 * Refonte 2026-12-08 — ce que montre une ligne du nouveau « Mon stock » : la fraîcheur d'un lot en
 * un mot, l'icône 3D du produit et le geste rapide. Pur : les données viennent de useInventory.
 */
import { APP_LOCALE, calendarDate, calendarDaysUntil } from '@smart/shared';
import { USE_SOON_DAYS } from '@/lib/stockOrder';
import { categorizeProduct } from '@/lib/stockCategories';
import { stepsFor, type StockStep } from '@/lib/stockSteps';

export type FreshnessState = 'late' | 'today' | 'soon' | 'ok' | 'unknown';

export interface LotFreshness {
  state: FreshnessState;
  /** Court, pour une pastille : « Dépassée », « Demain », « Dans 5 j », « 18 déc. ». */
  label: string;
  /** Vrai quand l'état vient d'un repère de conservation et non d'une date écrite. */
  estimated: boolean;
  days: number | null;
}

const SHORT_DATE = new Intl.DateTimeFormat(APP_LOCALE, { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** « 2 déc. » : un jour AAAA-MM-JJ, court. */
export function shortDate(day: string): string {
  return SHORT_DATE.format(new Date(`${day}T12:00:00Z`));
}

/**
 * La fraîcheur d'un lot, d'après sa date écrite ou, à défaut, le début de son repère de conservation
 * (`estimate`). Un repère passé se dit « À vérifier », jamais « Dépassée » : ce n'est qu'une estimation.
 */
export function lotFreshness(lot: { expiry_date?: string | null }, now: Date, estimate?: string | null): LotFreshness {
  const written = calendarDate(lot.expiry_date ?? '') ? lot.expiry_date! : null;
  const day = written ?? (estimate && calendarDate(estimate) ? estimate : null);
  const estimated = written === null && day !== null;
  const days = calendarDaysUntil(day, now);
  if (day === null || days === null) return { state: 'unknown', label: '', estimated: false, days: null };
  if (days < 0) return { state: 'late', label: estimated ? 'À vérifier' : 'Dépassée', estimated, days };
  const prefix = estimated ? '≈ ' : '';
  if (days === 0) return { state: 'today', label: `${prefix}Aujourd’hui`, estimated, days };
  if (days <= USE_SOON_DAYS) return { state: 'soon', label: `${prefix}${days === 1 ? 'Demain' : `Dans ${days} j`}`, estimated, days };
  return { state: 'ok', label: `${prefix}${shortDate(calendarDate(day)!)}`, estimated, days };
}

/** Icône par mot du nom, la plus longue d'abord (« pomme de terre » avant « pomme »). */
const NAME_EMOJI: ReadonlyArray<readonly [string, string]> = ([
  ['pommes de terre', 'potato'], ['pomme de terre', 'potato'], ['patate', 'potato'], ['tomate', 'tomato'], ['oignon', 'onion'], ['echalote', 'onion'],
  ['ail', 'garlic'], ['carotte', 'carrot'], ['brocoli', 'broccoli'], ['salade', 'leafy'], ['laitue', 'leafy'],
  ['epinard', 'leafy'], ['poivron', 'pepper'], ['citron', 'lemon'], ['oeuf', 'egg'], ['fromage', 'cheese'],
  ['beurre', 'butter'], ['lait', 'milk'], ['creme', 'milk'], ['riz', 'rice'], ['pate', 'pasta'], ['spaghetti', 'pasta'],
  ['nouille', 'noodles'], ['tofu', 'tofu'], ['crevette', 'shrimp'], ['saumon', 'fish'], ['thon', 'fish'],
  ['poulet', 'chicken'], ['miel', 'honey'], ['cacahuete', 'peanut'], ['farine', 'wheat'], ['pain', 'bread'],
  ['baguette', 'bread'], ['conserve', 'can'], ['confiture', 'jar'], ['huile', 'jar'], ['vinaigre', 'jar'], ['sauce', 'jar'],
] as const).slice().sort((a, b) => b[0].length - a[0].length);

const HERBS = ['basilic', 'persil', 'ciboulette', 'thym', 'romarin', 'menthe', 'coriandre', 'laurier', 'origan', 'aneth'];

const CATEGORY_EMOJI: Readonly<Record<string, string>> = {
  legumes: 'carrot', fruits: 'lemon', viandes: 'chicken', poissons: 'fish', laitiers: 'milk', boulangerie: 'bread',
  feculents: 'pasta', epices: 'salt', epicerie: 'can', surgeles: 'snowflake', boissons: 'jar', snacks: 'peanut',
  plantes: 'herb', autres: 'package',
};

/** « Œufs » → « oeufs » : sans accents ni ligatures, en minuscules. */
function normalized(text: string): string {
  return text.toLocaleLowerCase(APP_LOCALE).replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '');
}

function hasWord(name: string, word: string): boolean {
  return new RegExp(`(^|[^a-z])${word}[sx]?([^a-z]|$)`).test(name);
}

/**
 * L'icône 3D d'un produit (public/emoji). Les épices restent des épices (« ail semoule » n'est pas une
 * gousse d'ail), les herbes une herbe ; sinon un mot du nom, puis la catégorie, puis un colis.
 */
export function emojiForProduct(name: string, rawCategory?: string | null): string {
  const category = categorizeProduct(rawCategory, name);
  const plain = normalized(name);
  if (category === 'epices') return HERBS.some(herb => hasWord(plain, herb)) ? 'herb' : 'salt';
  const match = NAME_EMOJI.find(([word]) => hasWord(plain, word));
  return match ? match[1] : CATEGORY_EMOJI[category] ?? 'package';
}

/** Le geste rapide d'une ligne : une pièce de moins, ou la moitié d'un poids ou d'un volume. */
export function quickStep(quantity: number, unit: string | null | undefined): StockStep | null {
  const steps = stepsFor(quantity, unit);
  if (steps.includes('minus')) return 'minus';
  if (steps.includes('half')) return 'half';
  return null;
}

/** Les mesures ne s'accordent jamais (500 g, 2 L) ; les contenants et les pièces, si. */
const MEASURES = new Set(['g', 'kg', 'mg', 'ml', 'cl', 'dl', 'l', 'cs', 'cc', 'c. à s.', 'c. à c.']);

/** L'unité accordée à la quantité : « 2 boîtes », « 1,5 bouteille », « 500 g ». */
export function unitText(quantity: number, unit: string): string {
  const base = unit.trim().replace(/\(s\)$/, '');
  if (!base || quantity < 2 || MEASURES.has(base.toLocaleLowerCase(APP_LOCALE)) || /[sxz]$/i.test(base)) return base;
  return `${base}s`;
}

export function quickStepLabel(step: StockStep): string {
  return step === 'half' ? '½' : step === 'minus' ? '−1' : step === 'plus' ? '+1' : '0';
}

/** Le jour à `days` jours d'aujourd'hui (calendrier de Paris), au format AAAA-MM-JJ. */
export function dayInDays(now: Date, days: number): string {
  const today = new Date(`${calendarDate(now)}T12:00:00Z`);
  today.setUTCDate(today.getUTCDate() + days);
  return today.toISOString().slice(0, 10);
}
