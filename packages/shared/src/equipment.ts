/**
 * V11-08 E0 (D1) — le référentiel du matériel de cuisine.
 *
 * Chaque entrée a un identifiant stable, un libellé, des synonymes français et anglais, une famille,
 * une icône (nom d'un fichier de `public/emoji`) et une ligne d'usage. Les ustensiles « de base »
 * (plaque, four, casserole, poêle, sauteuse, saladier) sont comptés d'office quand le matériel est
 * renseigné : ils ne rendent jamais une recette infaisable (D3).
 *
 * Les six identifiants historiques (`oven`, `stove`, `blender`, `microwave`, `pan`, `pot`) gardent le
 * résultat de l'ancienne `normalizeEquipment` du moteur pour ses 13 clés.
 */

export type EquipmentFamily = 'base' | 'electro' | 'cuisson' | 'prepa' | 'partage';

export interface EquipmentEntry {
  id: string;
  label: string;
  family: EquipmentFamily;
  icon: string;
  /** Ce que l'app en fait, en une ligne. */
  use: string;
  synonyms: readonly string[];
  /** Ustensile courant, compté d'office quand le matériel est renseigné. */
  base?: true;
  /** Proposé en premier (premier lancement). */
  popular?: true;
}

export const EQUIPMENT_FAMILIES: readonly { id: EquipmentFamily; label: string }[] = [
  { id: 'electro', label: 'Petit électroménager' },
  { id: 'cuisson', label: 'Cuisson' },
  { id: 'prepa', label: 'Préparation' },
  { id: 'partage', label: 'Repas à partager' },
  { id: 'base', label: 'Les bases' },
];

export const EQUIPMENT: readonly EquipmentEntry[] = [
  // Les bases, comptées d'office.
  { id: 'stove', label: 'Plaque de cuisson', family: 'base', icon: 'fire', use: 'Cuire à feu doux ou vif', base: true,
    synonyms: ['plaque', 'plaque de cuisson', 'table de cuisson', 'feu', 'gaziniere', 'cuisiniere', 'induction', 'stove', 'hob', 'cooktop'] },
  { id: 'oven', label: 'Four', family: 'base', icon: 'bread', use: 'Rôtir, gratiner, cuire au four', base: true,
    synonyms: ['four', 'oven'] },
  { id: 'pot', label: 'Casserole', family: 'base', icon: 'pasta', use: 'Bouillir, pocher, réduire', base: true,
    synonyms: ['casserole', 'faitout', 'pot', 'saucepan'] },
  { id: 'pan', label: 'Poêle', family: 'base', icon: 'pan', use: 'Saisir et dorer', base: true,
    synonyms: ['poele', 'pan', 'frying pan', 'skillet'] },
  { id: 'saute_pan', label: 'Sauteuse', family: 'base', icon: 'tofu', use: 'Sauter et mijoter à couvert', base: true,
    synonyms: ['sauteuse', 'saute pan'] },
  { id: 'salad_bowl', label: 'Saladier', family: 'base', icon: 'salad', use: 'Mélanger et mariner', base: true,
    synonyms: ['saladier', 'cul de poule', 'mixing bowl'] },

  // Petit électroménager.
  { id: 'rice_cooker', label: 'Rice cooker', family: 'electro', icon: 'rice', use: 'Riz et céréales sans surveillance', popular: true,
    synonyms: ['rice cooker', 'cuiseur a riz', 'cuiseur de riz', 'cuiseur riz'] },
  { id: 'steamer', label: 'Cuiseur vapeur', family: 'electro', icon: 'broccoli', use: 'Légumes, poisson et purées à la vapeur douce', popular: true,
    synonyms: ['cuiseur vapeur', 'cuit vapeur', 'vitaliseur', 'vitaliseur de marion', 'steamer', 'panier vapeur'] },
  { id: 'air_fryer', label: 'Air fryer', family: 'electro', icon: 'potato', use: 'Croustillant avec peu de matière grasse', popular: true,
    synonyms: ['air fryer', 'airfryer', 'friteuse sans huile', 'friteuse a air'] },
  { id: 'multicooker', label: 'Robot cuiseur', family: 'electro', icon: 'cooking', use: 'Mijotés et sauces programmés', popular: true,
    synonyms: ['robot cuiseur', 'multicuiseur', 'multicooker', 'thermomix', 'monsieur cuisine', 'companion'] },
  { id: 'blender', label: 'Blender', family: 'electro', icon: 'lemon', use: 'Soupes, smoothies et sauces lisses', popular: true,
    synonyms: ['blender', 'mixeur'] },
  { id: 'hand_blender', label: 'Mixeur plongeant', family: 'electro', icon: 'leafy', use: 'Mixer dans la casserole',
    synonyms: ['mixeur plongeant', 'plongeant', 'hand blender', 'immersion blender'] },
  { id: 'food_processor', label: 'Robot multifonction', family: 'electro', icon: 'onion', use: 'Hacher, râper, pétrir',
    synonyms: ['robot multifonction', 'robot menager', 'robot coupe', 'hachoir', 'food processor', 'chopper'] },
  { id: 'microwave', label: 'Micro-ondes', family: 'electro', icon: 'snowflake', use: 'Réchauffer et décongeler',
    synonyms: ['micro ondes', 'micro onde', 'microwave'] },
  { id: 'slow_cooker', label: 'Mijoteuse', family: 'electro', icon: 'moon', use: 'Mijoter des heures sans surveillance',
    synonyms: ['mijoteuse', 'slow cooker', 'crock pot'] },
  { id: 'bread_machine', label: 'Machine à pain', family: 'electro', icon: 'basket', use: 'Pâtes à pain et brioches',
    synonyms: ['machine a pain', 'bread machine', 'breadmaker'] },
  { id: 'yogurt_maker', label: 'Yaourtière', family: 'electro', icon: 'milk', use: 'Yaourts maison',
    synonyms: ['yaourtiere', 'yogurt maker'] },
  { id: 'toaster', label: 'Grille-pain', family: 'electro', icon: 'wheat', use: 'Tartines et pain grillé',
    synonyms: ['grille pain', 'toaster'] },
  { id: 'ice_cream_maker', label: 'Sorbetière', family: 'electro', icon: 'ice', use: 'Glaces et sorbets',
    synonyms: ['sorbetiere', 'turbine a glace', 'ice cream maker'] },
  { id: 'juicer', label: 'Extracteur de jus', family: 'electro', icon: 'tomato', use: 'Jus de fruits et de légumes',
    synonyms: ['extracteur de jus', 'centrifugeuse', 'juicer'] },
  { id: 'waffle_maker', label: 'Gaufrier', family: 'electro', icon: 'sun', use: 'Gaufres sucrées et salées',
    synonyms: ['gaufrier', 'waffle maker', 'waffle iron'] },

  // Cuisson.
  { id: 'wok', label: 'Wok', family: 'cuisson', icon: 'noodles', use: 'Sautés à feu vif', popular: true,
    synonyms: ['wok'] },
  { id: 'dutch_oven', label: 'Cocotte en fonte', family: 'cuisson', icon: 'stew', use: 'Mijotés et pain en cocotte', popular: true,
    synonyms: ['cocotte', 'cocotte en fonte', 'dutch oven'] },
  { id: 'pressure_cooker', label: 'Autocuiseur', family: 'cuisson', icon: 'curry', use: 'Légumineuses et viandes en moins de temps',
    synonyms: ['autocuiseur', 'cocotte minute', 'pressure cooker', 'instant pot', 'cookeo'] },
  { id: 'plancha', label: 'Plancha', family: 'cuisson', icon: 'shrimp', use: 'Grillades et légumes snackés',
    synonyms: ['plancha', 'griddle'] },
  { id: 'barbecue', label: 'Barbecue', family: 'cuisson', icon: 'chicken', use: 'Grillades au feu',
    // « grill » seul reste inconnu : il désigne aussi le gril du four.
    synonyms: ['barbecue', 'bbq'] },
  { id: 'tagine', label: 'Tajine', family: 'cuisson', icon: 'herb', use: 'Mijotés à l’étouffée',
    synonyms: ['tajine', 'tagine'] },
  { id: 'baking_dish', label: 'Plat à four', family: 'cuisson', icon: 'plate', use: 'Gratins et rôtis',
    synonyms: ['plat a four', 'plat a gratin', 'baking dish'] },

  // Préparation.
  { id: 'spice_grinder', label: 'Moulin à épices', family: 'prepa', icon: 'pepper', use: 'Épices entières moulues minute', popular: true,
    synonyms: ['moulin a epices', 'moulin a cafe', 'grinder', 'spice grinder'] },
  { id: 'mortar', label: 'Mortier', family: 'prepa', icon: 'garlic', use: 'Pâtes d’épices, pesto, ail écrasé',
    synonyms: ['mortier', 'mortier et pilon', 'pilon', 'mortar'] },
  { id: 'stand_mixer', label: 'Robot pâtissier', family: 'prepa', icon: 'egg', use: 'Pâtes, blancs montés, crèmes', popular: true,
    synonyms: ['robot patissier', 'kitchenaid', 'kenwood', 'stand mixer'] },
  { id: 'hand_mixer', label: 'Batteur électrique', family: 'prepa', icon: 'butter', use: 'Fouetter crèmes et blancs',
    synonyms: ['batteur', 'batteur electrique', 'fouet electrique', 'hand mixer'] },
  { id: 'mandoline', label: 'Mandoline', family: 'prepa', icon: 'carrot', use: 'Tranches fines et régulières',
    synonyms: ['mandoline'] },
  { id: 'kitchen_torch', label: 'Chalumeau', family: 'prepa', icon: 'sparkles', use: 'Caraméliser et gratiner à la flamme',
    synonyms: ['chalumeau', 'chalumeau de cuisine', 'kitchen torch'] },
  { id: 'kitchen_scale', label: 'Balance de cuisine', family: 'prepa', icon: 'salt', use: 'Peser au gramme près',
    synonyms: ['balance', 'balance de cuisine', 'kitchen scale'] },
  { id: 'thermometer', label: 'Thermomètre de cuisson', family: 'prepa', icon: 'stopwatch', use: 'Vérifier la cuisson à cœur',
    synonyms: ['thermometre', 'thermometre de cuisson', 'sonde de cuisson', 'thermometer'] },

  // Repas à partager.
  { id: 'raclette_grill', label: 'Appareil à raclette', family: 'partage', icon: 'cheese', use: 'Soirées raclette', popular: true,
    synonyms: ['raclette', 'appareil a raclette', 'raclette grill'] },
  { id: 'fondue_set', label: 'Service à fondue', family: 'partage', icon: 'bowl', use: 'Fondues savoyardes et chinoises', popular: true,
    synonyms: ['fondue', 'service a fondue', 'appareil a fondue', 'caquelon', 'fondue set'] },
  { id: 'crepe_maker', label: 'Crêpière', family: 'partage', icon: 'honey', use: 'Crêpes et galettes',
    synonyms: ['crepiere', 'bilig', 'crepe maker'] },
  { id: 'pierrade', label: 'Pierrade', family: 'partage', icon: 'fish', use: 'Viandes et poissons sur pierre chaude',
    synonyms: ['pierrade', 'pierre a griller'] },
];

/** Comme le moteur des idées : sans accents ni casse, « œ » en « oe », tirets et ponctuation en espaces. */
export function equipmentKey(term: string): string {
  return term.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Le pluriel ne change pas l'appareil : « casseroles », « plaques de cuisson ». */
const singular = (key: string) => key.split(' ').map(word => word.length > 3 ? word.replace(/[sx]$/, '') : word).join(' ');

const BY_ID = new Map(EQUIPMENT.map(entry => [entry.id, entry]));
const BY_KEY = (() => {
  const map = new Map<string, string>();
  for (const entry of EQUIPMENT) {
    for (const term of [entry.id, entry.label, ...entry.synonyms]) {
      for (const key of new Set([equipmentKey(term), singular(equipmentKey(term))])) {
        const known = map.get(key);
        if (known && known !== entry.id) throw new Error(`Matériel : « ${key} » désigne ${known} et ${entry.id}.`);
        map.set(key, entry.id);
      }
    }
  }
  return map;
})();

/** L'identifiant du référentiel pour un terme (libellé, synonyme, identifiant), ou `null` s'il est inconnu. */
export function equipmentFromTerm(term: string): string | null {
  const key = equipmentKey(term);
  if (!key) return null;
  return BY_KEY.get(key) ?? BY_KEY.get(singular(key)) ?? null;
}

export function equipmentById(id: string): EquipmentEntry | undefined {
  return BY_ID.get(id);
}

export const BASE_EQUIPMENT_IDS: readonly string[] = EQUIPMENT.filter(entry => entry.base).map(entry => entry.id);

/** Un ustensile courant (D1) : jamais bloquant quand le matériel est renseigné (D3). */
export function isBaseEquipment(term: string): boolean {
  const id = equipmentFromTerm(term);
  return !!id && !!BY_ID.get(id)?.base;
}

/** Le libellé à afficher : celui du référentiel, sinon le terme tel qu'il a été écrit. */
export function equipmentLabel(term: string): string {
  const id = equipmentFromTerm(term);
  return (id && BY_ID.get(id)?.label) || term.trim();
}

/**
 * Les trois états du matériel d'une recette (D3) : `unknown` (champ absent), `none` (aucun appareil
 * particulier), `listed` (appareils indispensables).
 */
export type RecipeEquipmentState = 'unknown' | 'none' | 'listed';

export function recipeEquipmentState(value: readonly string[] | null | undefined): RecipeEquipmentState {
  if (!Array.isArray(value)) return 'unknown';
  return value.some(term => !!equipmentKey(term)) ? 'listed' : 'none';
}

export interface EquipmentTermCount {
  /** Le terme tel qu'il a été écrit la première fois. */
  term: string;
  /** L'identifiant du référentiel, ou `null` pour un terme inconnu. */
  id: string | null;
  count: number;
}

export interface EquipmentCoverage {
  total: number;
  unknown: number;
  none: number;
  listed: number;
  /** Les termes rencontrés, du plus fréquent au moins fréquent ; deux écritures d'un même terme comptent ensemble. */
  terms: EquipmentTermCount[];
}

/** La couverture du matériel sur un ensemble de recettes (V11-08 E0 et E2), sans rien dire de leur contenu. */
export function equipmentCoverage(values: Iterable<readonly string[] | null | undefined>): EquipmentCoverage {
  const coverage: EquipmentCoverage = { total: 0, unknown: 0, none: 0, listed: 0, terms: [] };
  const byKey = new Map<string, EquipmentTermCount>();
  for (const value of values) {
    coverage.total += 1;
    coverage[recipeEquipmentState(value)] += 1;
    for (const term of value ?? []) {
      const key = equipmentKey(term);
      if (!key) continue;
      const current = byKey.get(key);
      if (current) current.count += 1;
      else byKey.set(key, { term: term.trim(), id: equipmentFromTerm(term), count: 1 });
    }
  }
  coverage.terms = [...byKey.values()].sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));
  return coverage;
}
