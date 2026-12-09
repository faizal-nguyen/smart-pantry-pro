/**
 * The stock's product categories, from the product's name first (the catalogue's category is
 * unreliable), then from that category. Shared by « Mon stock » and its new interface (refonte 2026-12-08).
 */
export interface CategoryDef {
  key: string;
  label: string;
  icon: string;
  matchers: string[]; // substrings (lowercase, accentless tolerated)
}

export const CATEGORY_DEFS: readonly CategoryDef[] = [
  // Order matters — categorizeProduct returns the first match. The
  // catalogue ships a combined "Fruits/Légumes" / "Fruits et Légumes"
  // category, so we MUST test 'legumes' before 'fruits' otherwise
  // every vegetable in that bucket gets misrouted to 🍎 Fruits.
  // (Pure-fruit products are then resolved by the productNameHints
  // override below when the raw category is the combined one.)
  { key: 'legumes',     label: 'Légumes',     icon: '🥬', matchers: ['légume', 'legume', 'vegetable'] },
  { key: 'fruits',      label: 'Fruits',      icon: '🍎', matchers: ['fruit'] },
  { key: 'viandes',     label: 'Viandes',     icon: '🥩', matchers: ['viande', 'meat'] },
  { key: 'poissons',    label: 'Poissons',    icon: '🐟', matchers: ['poisson', 'fish'] },
  { key: 'laitiers',    label: 'Laitiers',    icon: '🥛', matchers: ['laitier', 'dairy', 'fromage', 'yaourt'] },
  { key: 'boulangerie', label: 'Boulangerie', icon: '🥖', matchers: ['boulang', 'pain', 'viennoiserie', 'bakery'] },
  { key: 'feculents',   label: 'Féculents',   icon: '🍝', matchers: ['féculent', 'feculent', 'pâte', 'pate', 'riz', 'céréale', 'cereale', 'cereal', 'pasta'] },
  { key: 'epices',      label: 'Épices',      icon: '🧂', matchers: ['épice', 'epice', 'spice', 'condiment', 'herbe', 'aromate'] },
  { key: 'epicerie',    label: 'Épicerie',    icon: '🥫', matchers: ['épicerie', 'epicerie', 'conserve', 'canned', 'sauce', 'huile'] },
  { key: 'surgeles',    label: 'Surgelés',    icon: '🧊', matchers: ['surgelé', 'surgele', 'frozen', 'congelé', 'congele'] },
  { key: 'boissons',    label: 'Boissons',    icon: '🥤', matchers: ['boisson', 'beverage', 'drink', 'jus', 'soda'] },
  { key: 'snacks',      label: 'Snacks',      icon: '🍪', matchers: ['snack', 'gâteau', 'gateau', 'biscuit', 'chocolat', 'confiserie'] },
  { key: 'plantes', label: 'Plantes et tisanes', icon: '🌿', matchers: ['plante', 'tisane', 'infusion', 'pollen'] },
  { key: 'autres',      label: 'Autres',      icon: '📦', matchers: [] },
] as const;


// Name-based heuristics. The catalogue.category column is unreliable
// (~50% of voice-created products default to 'autres', a handful have
// outright wrong values like "Pain de mie ... → Boissons"), so we
// match the PRODUCT NAME first and only fall back to the raw
// category. Each hint is matched on word boundaries so "pomme" does
// NOT match "pomme de terre" (handled by the explicit potato guard
// below + the legumes hints).
//
// Ordering inside this dict doesn't matter; we iterate the keys in
// the priority order defined by CATEGORY_PRIORITY below.
const NAME_HINTS: Readonly<Record<string, readonly string[]>> = {
  legumes: [
    'pommes de terre', 'pomme de terre', 'patate douce', 'patate',
    'oignon', 'échalote',
    'echalote', 'ail', 'tomate', 'concombre', 'poivron', 'courgette',
    'aubergine', 'carotte', 'salade', 'laitue', 'épinard', 'epinard',
    'chou', 'brocoli', 'haricot vert', 'pois chiche', 'lentille',
    'champignon', 'radis', 'betterave', 'navet', 'poireau', 'fenouil',
    'asperge', 'artichaut', 'cornichon', 'olive', 'avocat', 'céleri',
    'celeri',
  ],
  fruits: [
    'pomme', 'banane', 'orange', 'fraise', 'framboise', 'mangue', 'kiwi',
    'pêche', 'peche', 'abricot', 'poire', 'cerise', 'myrtille', 'raisin',
    'pastèque', 'pasteque', 'melon', 'ananas', 'citron', 'pamplemousse',
    'mandarine', 'clémentine', 'clementine', 'datte', 'figue', 'grenade',
    'litchi', 'noix de coco',
  ],
  viandes: [
    'aile de poulet', 'cuisse de poulet', 'escalope de poulet',
    'pilon de poulet', 'pilon', 'escalope', 'poulet', 'bœuf', 'boeuf',
    'steak', 'agneau', 'gigot', 'veau', 'porc', 'jambon', 'saucisse',
    'lard', 'bacon', 'dinde', 'canard', 'viande', 'mince', 'haché',
    'hache', 'bavette', 'entrecôte', 'entrecote', 'faux-filet', 'côte',
    'merguez', 'chorizo',
  ],
  poissons: [
    'poisson', 'saumon', 'thon', 'cabillaud', 'maquereau', 'sardine',
    'hareng', 'truite', 'sole', 'lieu', 'colin', 'crevette', 'gambas',
    'moule', 'huître', 'huitre', 'crabe', 'surimi', 'anchois',
  ],
  laitiers: [
    'lait', 'fromage', 'fromage blanc', 'yaourt', 'yoghourt', 'crème',
    'creme', 'beurre', 'mozzarella', 'parmesan', 'cheddar', 'feta',
    'mascarpone', 'ricotta', 'brie', 'camembert', 'comté', 'comte',
    'gruyère', 'gruyere', 'skyr', 'œuf', 'oeuf', 'egg',
  ],
  boulangerie: [
    'pain', 'baguette', 'ciabatta', 'naan', 'pita', 'focaccia',
    'croissant', 'brioche', 'viennoiserie', 'tortilla', 'wrap',
    'biscotte', 'toast',
  ],
  feculents: [
    'fleurs de mais', 'fleurs de maïs', 'cornflake', 'corn flake',
    'céréale', 'cereale', 'cereal', "flocon d'avoine", 'flocon davoine',
    'riz', 'pâte', 'pate', 'pasta', 'nouille', 'noodle', 'spaghetti',
    'penne', 'fusilli', 'lasagne', 'tagliatelle', 'macaroni', 'udon',
    'ramen', 'soba', 'quinoa', 'boulgour', 'bulgur', 'polenta',
    'couscous', 'semoule', 'orzo', 'maïs', 'mais',
  ],
  epices: [
    'ail semoule', 'ail en poudre', 'ail granulé', 'ail granule',
    'oignon en poudre', 'gingembre en poudre', 'gingembre moulu',
    'curcuma', 'cumin', 'paprika', 'poivre', 'sel', 'cannelle', 'muscade',
    'cardamome', 'coriandre', 'basilic', 'persil', 'ciboulette', 'thym',
    'romarin', 'laurier', 'menthe', 'origan', 'gochujang', 'gochugaru',
    'sumac', 'allspice', 'piment', 'épice', 'epice', 'masala',
    'pâte de curry', 'pate de curry', 'en poudre', 'moulu', 'moulue',
  ],
  epicerie: [
    'concentré de tomate', 'concentre de tomate', 'pâte de tomate',
    'pate de tomate', 'huile', 'vinaigre', 'sauce', 'ketchup',
    'mayonnaise', 'mayo', 'moutarde', 'miel', 'sucre', 'confiture',
    'bouillon', 'sauce soja', 'soja', 'sirop', 'tahini', 'nduja',
    'pesto', 'cassonade',
  ],
  boissons: [
    'thé', 'tea', 'café', 'cafe', 'jus', 'soda', 'cola', 'limonade',
    'vin', 'bière', 'biere', 'eau', 'kombucha', 'smoothie', 'cocktail',
    'detox', 'kahwa', 'matcha', 'infusion', 'tisane',
  ],
  snacks: [
    'chip', 'biscuit', 'gâteau', 'gateau', 'chocolat', 'bonbon',
    'confiserie', 'praline', 'macaron', 'madeleine', 'cookie', 'brownie',
    'crêpe', 'crepe', 'pancake', 'tarte',
  ],
  surgeles: [
    'surgelé', 'surgele', 'congelé', 'congele', 'frite',
  ],
};

// Used for tie-breaks when two hints of identical length match (e.g.
// 'olive' in legumes vs 'pâte' in feculents). Lower index wins.
const CATEGORY_PRIORITY: readonly string[] = [
  'viandes',
  'poissons',
  'epices',
  'epicerie',
  'surgeles',
  'boulangerie',
  'feculents',
  'laitiers',
  'legumes',
  'fruits',
  'boissons',
  'snacks',
];

/**
 * Hints flattened across categories and sorted by length DESC so a
 * longer/more specific hint wins over a shorter generic one — e.g.
 *   "ail semoule"     → epices    (NOT legumes via "ail")
 *   "fleurs de mais"  → feculents (NOT legumes via "mais")
 *   "pomme de terre"  → legumes   (NOT fruits via "pomme")
 *
 * Computed once at module load.
 */
const FLAT_HINTS: ReadonlyArray<{ hint: string; key: string; priority: number }> = (() => {
  const out: Array<{ hint: string; key: string; priority: number }> = [];
  for (const [key, hints] of Object.entries(NAME_HINTS)) {
    const priority = CATEGORY_PRIORITY.indexOf(key);
    for (const hint of hints) {
      out.push({ hint, key, priority: priority === -1 ? Number.MAX_SAFE_INTEGER : priority });
    }
  }
  out.sort((a, b) => {
    if (a.hint.length !== b.hint.length) return b.hint.length - a.hint.length;
    return a.priority - b.priority;
  });
  return out;
})();

function matchesHint(lowerName: string, hint: string): boolean {
  const idx = lowerName.indexOf(hint);
  if (idx === -1) return false;
  const before = lowerName[idx - 1] ?? ' ';
  const after = lowerName[idx + hint.length] ?? ' ';
  const isBoundary = (c: string) => /[\s,.\-_()/'"\d]/.test(c);
  const boundaryBefore = isBoundary(before) || idx === 0;
  // Accept French plural 's' / 'x' as a valid word-end boundary so
  // "tomates", "poivrons", "frites" etc. match their singular hints.
  let boundaryAfter =
    isBoundary(after) || idx + hint.length === lowerName.length;
  if (!boundaryAfter && (after === 's' || after === 'x')) {
    const afterAfter = lowerName[idx + hint.length + 1] ?? ' ';
    boundaryAfter =
      isBoundary(afterAfter) || idx + hint.length + 1 === lowerName.length;
  }
  return boundaryBefore && boundaryAfter;
}

function categorizeByName(productName: string): string | null {
  const lower = productName.toLowerCase();
  for (const entry of FLAT_HINTS) {
    if (matchesHint(lower, entry.hint)) return entry.key;
  }
  return null;
}

export function categorizeProduct(rawCategory?: string | null, productName?: string | null): string {
  // An explicitly separated herbal stock must not become a culinary spice via a name hint.
  if (rawCategory && /plantes|tisanes|pollen/i.test(rawCategory)) return 'plantes';
  // 1. Name-based — most reliable. Handles 'autres' and outright wrong
  // raw categories (e.g. "Pain de mie ... → Boissons").
  if (productName) {
    const byName = categorizeByName(productName);
    if (byName) return byName;
  }

  // 2. Raw catalogue category fallback. Useful for branded/specific
  // products whose name doesn't contain a generic hint.
  if (rawCategory) {
    const lower = rawCategory.toLowerCase();
    for (const def of CATEGORY_DEFS) {
      if (def.matchers.some((m) => lower.includes(m))) return def.key;
    }
  }

  return 'autres';
}
