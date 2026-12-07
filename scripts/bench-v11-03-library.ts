// V11-03 E0, part 3: local computation bench of the recipe library, on fictitious, deterministic data.
// V11-03 E1 adds « E1 réel »: the shared cards, filters, order and page that the server computes per request.
// What a server read of the whole library (D1) would cost per request: shared search on title,
// ingredients and tags, facets computed at read time, the engine's constraints and availability,
// sorting, and the size of one page of cards. No database, no network, no real data.
// Usage: npm run -s shared:build && node --import tsx scripts/bench-v11-03-library.ts [--quick]
//        [--sizes=50,500,2000,5000] [--lots=150,500] [--label=name]
// Output: output/v11-03/bench-library[-label].json (never committed), marked "local, fictif".
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { gzipSync } from 'node:zlib';
import {
  emptyNutritionProfile, recipeDurationMinutes, recipeLibraryCards, recipeSearchWords, recipeWordMatches, RecipeLibraryQuerySchema, selectRecipeLibraryPage,
  type LibraryCatalogRow, type LibraryRecipeRow, type LibraryRecipeTableRow, type NutritionProfile, type RecipeLibraryQueryInput, type RecipeLibraryRows,
} from '@smart/shared';
import { evaluateAvailability, evaluateConstraints, UNCLEAR_REASONS, type IngredientProduct, type QualifiedLot } from '../apps/api/src/services/recommendations/PersonalizationScoring.js';
import { evaluateRecipe } from '../apps/api/src/services/recommendations/RecipeEvaluation.js';
import { extractRecipeFacets } from '../apps/api/src/services/recipes/RecipeFacetExtractor.js';
import type { RecipeWithIngredients } from '../apps/api/src/services/recommendations/types.js';

// Production, 7 December 2026 (docs/implementations/V11-03-E0.md, section 2): proportions only.
const MEASURED = {
  origins: { recipes: 552, user_recipes: 11, recipes_catalog: 17 },
  ingredients: { p50: 13, p95: 27, max: 42 },
  linked_share: 4136 / 8020,
  unknown_duration_share: 103 / 552,
  null_difficulty_share: 167 / 552,
  tags_share: 541 / 552,
  lot_quality: { measured: 26, estimated: 54, unknown: 94 },
};
const QUICK = process.argv.includes('--quick');
const flag = (name: string) => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const numbers = (value: string | undefined, fallback: number[]) => {
  if (value === undefined) return fallback;
  const list = value.split(',').map(Number);
  if (!list.length || list.some(n => !Number.isInteger(n) || n < 1 || n > 20000)) throw new Error(`Liste invalide : ${value}`);
  return list;
};
const SIZES = numbers(flag('sizes'), QUICK ? [50, 500] : [50, 500, 2000, 5000]);
const LOT_COUNTS = numbers(flag('lots'), QUICK ? [150] : [150, 500]);
const LABEL = flag('label');
if (LABEL !== undefined && !/^[a-z0-9-]{1,40}$/.test(LABEL)) throw new Error('Libellé invalide : lettres minuscules, chiffres et tirets.');
const REPORT = `output/v11-03/bench-library${LABEL ? `-${LABEL}` : ''}.json`;
const QUERIES = ['pates', 'poulet', 'tomate basilic', 'curry coco', 'riz', 'gateau chocolat', 'sans porc', 'lentile', 'soupe hiver'];
const NOW = new Date('2026-12-07T12:00:00Z');
const PAGE_SIZES = [24, 50] as const;

// Deterministic PRNG (mulberry32): the same seed gives the same library on every machine.
function prng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
type Rand = ReturnType<typeof prng>;
const pick = <T,>(rand: Rand, items: readonly T[]): T => items[Math.floor(rand() * items.length)];
const id = (prefix: number, n: number) => `${prefix.toString(16).padStart(8, '0')}-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

const FOODS = ['Tomate', 'Oignon', 'Ail', 'Poulet', 'Riz basmati', 'Pâtes', 'Lait', 'Beurre', 'Crème fraîche', 'Farine', 'Sucre', 'Sel',
  'Poivre', 'Huile d’olive', 'Carotte', 'Courgette', 'Pomme de terre', 'Œuf', 'Fromage râpé', 'Lardons', 'Saumon', 'Thon', 'Crevettes',
  'Lentilles corail', 'Pois chiches', 'Lait de coco', 'Curry', 'Cumin', 'Gingembre', 'Coriandre', 'Persil', 'Basilic', 'Citron',
  'Épinards', 'Champignons', 'Poivron rouge', 'Aubergine', 'Brocoli', 'Haricots verts', 'Bœuf haché', 'Porc', 'Jambon', 'Mozzarella',
  'Parmesan', 'Chocolat noir', 'Levure', 'Miel', 'Moutarde', 'Vinaigre balsamique', 'Sauce soja', 'Tofu', 'Quinoa', 'Semoule', 'Pain',
  'Yaourt nature', 'Noix de cajou', 'Amandes', 'Cannelle', 'Paprika', 'Thym', 'Laurier', 'Échalote', 'Poireau', 'Céleri', 'Concombre',
  'Avocat', 'Maïs', 'Petits pois', 'Courge butternut', 'Patate douce', 'Fenouil', 'Chou-fleur', 'Navet', 'Betterave', 'Pomme', 'Banane',
  'Fraises', 'Orange', 'Riz rond', 'Spaghetti', 'Tagliatelles', 'Bouillon de volaille', 'Vin blanc', 'Crème liquide', 'Feta', 'Chèvre',
  'Ricotta', 'Pesto', 'Olives noires', 'Câpres', 'Cabillaud', 'Moules', 'Dinde', 'Agneau', 'Sésame', 'Cacahuètes', 'Tamarin',
  'Garam masala', 'Curcuma', 'Graines de moutarde', 'Feuilles de curry'];
const DISHES = ['Curry de', 'Gratin de', 'Salade de', 'Soupe de', 'Poêlée de', 'Tarte à la', 'Risotto aux', 'Velouté de', 'Dal de', 'Gâteau au', 'Rasam au'];
const TAGS = ['rapide', 'végétarien', 'indien', 'italien', 'dessert', 'plat', 'été', 'hiver', 'batch', 'sans gluten', 'épicé', 'familial'];
const UNITS = ['g', 'g', 'g', 'ml', 'pièce', 'pièce', 'c. à soupe', null] as const;
const PRODUCT = (index: number) => id(0x20000000, index + 1);

// Ingredient count: log-normal fitted on the measured median (13) and 95th percentile (27), capped at 42.
function ingredientCount(rand: Rand) {
  const normal = Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const sigma = (Math.log(MEASURED.ingredients.p95) - Math.log(MEASURED.ingredients.p50)) / 1.645;
  return Math.min(MEASURED.ingredients.max, Math.max(1, Math.round(Math.exp(Math.log(MEASURED.ingredients.p50) + sigma * normal))));
}
function originOf(rand: Rand): NonNullable<RecipeWithIngredients['source']> {
  const { recipes, user_recipes, recipes_catalog } = MEASURED.origins, x = rand() * (recipes + user_recipes + recipes_catalog);
  return x < recipes ? 'recipes' : x < recipes + user_recipes ? 'user_recipes' : 'recipes_catalog';
}
function makeRecipes(count: number, rand: Rand): RecipeWithIngredients[] {
  return Array.from({ length: count }, (_, n) => {
    const source = originOf(rand), foods = Array.from({ length: ingredientCount(rand) }, () => Math.floor(rand() * FOODS.length));
    const unknownTime = rand() < MEASURED.unknown_duration_share;
    return {
      id: id(0x10000000, n + 1), source, name: `${pick(rand, DISHES)} ${FOODS[foods[0]].toLowerCase()}${foods[1] !== undefined ? ` et ${FOODS[foods[1]].toLowerCase()}` : ''}`,
      description: null, prep_time: unknownTime ? null : 5 + Math.floor(rand() * 40), cook_time: unknownTime ? null : Math.floor(rand() * 90),
      servings: 1 + Math.floor(rand() * 6), image_url: rand() < 0.7 ? `/images/${n}.jpg` : null, cuisine_category: pick(rand, ['indienne', 'italienne', 'française', null]),
      meal_type: pick(rand, ['dinner', 'dinner', 'lunch', 'snack']), difficulty: rand() < MEASURED.null_difficulty_share ? null : 1 + Math.floor(rand() * 5),
      tags: rand() < MEASURED.tags_share ? Array.from(new Set(Array.from({ length: 1 + Math.floor(rand() * 4) }, () => pick(rand, TAGS)))) : [],
      created_at: new Date(NOW.getTime() - n * 3600_000).toISOString(),
      recipe_ingredients: foods.map((food, i) => ({
        id: `${n}-${i}`, ingredient_name: FOODS[food], quantity: rand() < 0.9 ? 1 + Math.floor(rand() * 400) : null, unit: pick(rand, UNITS),
        // Only the recipes table links ingredient rows to products; catalog JSON ingredients have no product id (E0, h_ingredients).
        inventory_product_id: source === 'recipes' && rand() < MEASURED.linked_share ? PRODUCT(food) : null, is_essential: rand() < 0.85,
      })),
    };
  });
}
function makeLots(count: number, rand: Rand): QualifiedLot[] {
  const { measured, estimated, unknown } = MEASURED.lot_quality, total = measured + estimated + unknown;
  return Array.from({ length: count }, (_, n) => {
    const food = Math.floor(rand() * FOODS.length), q = rand() * total;
    const dated = rand() < 0.35, days = Math.floor(rand() * 70) - 10;
    return {
      id: id(0x30000000, n + 1), product_id: PRODUCT(food), product_name: rand() < 0.3 ? `${FOODS[food]} bio` : FOODS[food],
      quantity: Math.round(rand() * 1000), unit: pick(rand, UNITS), stock_version: 1,
      expiry_date: dated ? new Date(NOW.getTime() + days * 86400_000).toISOString().slice(0, 10) : null,
      date_kind: dated && rand() < 0.1 ? 'use_by' : 'unknown', quantity_quality: q < measured ? 'measured' : q < measured + estimated ? 'estimated' : 'unknown',
    };
  });
}
function makeProducts(rand: Rand): Map<string, IngredientProduct> {
  return new Map(FOODS.map((name, index) => [PRODUCT(index), {
    id: PRODUCT(index), name, updated_at: '2026-12-01T00:00:00Z',
    nutrition_json: rand() < 0.5 ? { source: 'manual', per100g: { energyKcal: Math.round(rand() * 500), proteinG: Math.round(rand() * 30), fiberG: Math.round(rand() * 10) } } : undefined,
    allergens_json: rand() < 0.4 ? { source: 'off', allergensTags: name === 'Cacahuètes' ? ['en:peanuts'] : [], complete: rand() < 0.5 } : undefined,
  }]));
}
const PROFILE: NutritionProfile = { user_id: id(0x40000000, 1), version: 3, schema_version: 1, origin: 'explicit', updated_at: NOW.toISOString(),
  settings: { ...emptyNutritionProfile(), consent: true, allergies: ['arachide'], diets: ['vegetarian'], excludedIngredients: ['porc'] } };

// Shared search as E1 would apply it: every word of the query must match a word of the title,
// the ingredients or the tags; title first, then ingredients, then tags (PRP V11-03, section 8).
function searchScore(recipe: RecipeWithIngredients, wanted: string[]) {
  const covers = (words: string[]) => wanted.every(w => words.some(word => recipeWordMatches(word, w)));
  const title = recipeSearchWords(recipe.name);
  if (covers(title)) return ` ${title.join(' ')} `.includes(` ${wanted.join(' ')} `) ? 4 : 3;
  const ingredients = title.concat((recipe.recipe_ingredients ?? []).flatMap(item => recipeSearchWords(item.ingredient_name)));
  if (covers(ingredients)) return 2;
  return covers(ingredients.concat((recipe.tags ?? []).flatMap(tag => recipeSearchWords(tag)))) ? 1 : 0;
}
const byTitle = (a: RecipeWithIngredients, b: RecipeWithIngredients) => a.name.localeCompare(b.name, 'fr') || `${a.source}:${a.id}`.localeCompare(`${b.source}:${b.id}`);
type Availability = ReturnType<typeof evaluateAvailability>;
const toBuy = (a: Availability) => a.missing.filter(item => item.is_essential && !UNCLEAR_REASONS.includes(item.reason)).length;
const stockRank = (a: Availability) => a.status === 'available' ? (a.uncertainties.length ? 1 : 0) : a.status === 'missing' ? 2 + toBuy(a) : 1000;
function card(recipe: RecipeWithIngredients, availability?: Availability, constraint?: string) {
  return { reference: { source: recipe.source, id: recipe.id }, name: recipe.name, image: recipe.image_url, duration: recipeDurationMinutes(recipe),
    servings: recipe.servings, origin: recipe.source,
    ...(availability ? { availability: { status: availability.status, servings: recipe.servings, missing_count: toBuy(availability),
      uncertain_count: availability.uncertainties.length, near_date: false }, constraint_status: constraint, last_cooked_at: null, cooked_count: 0 } : {}) };
}

// E1: search, facets at read time, profile constraints (exclusions stay hidden), sort, one page. No stock.
function passE1(recipes: RecipeWithIngredients[], products: Map<string, IngredientProduct>, query: string) {
  const wanted = recipeSearchWords(query);
  const rows = recipes.map(recipe => ({ recipe, score: searchScore(recipe, wanted), facets: extractRecipeFacets((recipe.recipe_ingredients ?? []).map(i => ({ name: i.ingredient_name }))),
    constraint: evaluateConstraints(recipe, PROFILE.settings, products).status })).filter(row => row.score > 0 && row.constraint !== 'incompatible');
  return rows.sort((a, b) => b.score - a.score || byTitle(a.recipe, b.recipe)).slice(0, 24).map(row => card(row.recipe));
}
// E3: E1 plus the engine's availability on the whole perimeter, sorted by stock, before pagination.
function passE3(recipes: RecipeWithIngredients[], lots: QualifiedLot[], products: Map<string, IngredientProduct>, size: number) {
  const rows = recipes.map(recipe => ({ recipe, constraint: evaluateConstraints(recipe, PROFILE.settings, products).status, availability: evaluateAvailability(recipe, lots, recipe.servings ?? 1, NOW),
    facets: extractRecipeFacets((recipe.recipe_ingredients ?? []).map(i => ({ name: i.ingredient_name }))) })).filter(row => row.constraint !== 'incompatible');
  return rows.sort((a, b) => stockRank(a.availability) - stockRank(b.availability) || byTitle(a.recipe, b.recipe)).slice(0, size).map(row => card(row.recipe, row.availability, row.constraint));
}

// V11-03 E1, « E1 réel »: the rows the server reads, then the shared cards, filters, order and page of one request.
function libraryRows(recipes: RecipeWithIngredients[]): RecipeLibraryRows {
  const json = (recipe: RecipeWithIngredients) => (recipe.recipe_ingredients ?? []).map(i => ({ name: i.ingredient_name, amount: i.quantity == null ? undefined : String(i.quantity), unit: i.unit ?? undefined }));
  const catalog = (recipe: RecipeWithIngredients, catalogId = recipe.id): LibraryCatalogRow => ({ id: catalogId, title: recipe.name, photo_url: recipe.image_url ?? null,
    prep_time: recipe.prep_time ?? null, cook_time: recipe.cook_time ?? null, rest_time: null, servings: recipe.servings ?? null, difficulty: recipe.difficulty ?? null, tags: recipe.tags ?? [],
    ingredients_json: json(recipe), created_at: recipe.created_at ?? NOW.toISOString(), updated_at: recipe.created_at ?? NOW.toISOString() });
  const rows: RecipeLibraryRows = { recipes: [], userRecipes: [], catalog: [] };
  for (const [index, recipe] of recipes.entries()) {
    const at = recipe.created_at ?? NOW.toISOString();
    // E2: production has 2 recipes of 552 without a meal type and 9 typed « plat » (E0); set without a random draw.
    const meal_type = index % 50 === 7 ? null : index % 60 === 11 ? 'plat' : recipe.meal_type ?? null;
    if (recipe.source === 'recipes') rows.recipes.push({ id: recipe.id, user_id: PROFILE.user_id, name: recipe.name, image_url: recipe.image_url ?? null, prep_time: recipe.prep_time ?? null,
      cook_time: recipe.cook_time ?? null, rest_time: null, servings: recipe.servings ?? null, cuisine_category: recipe.cuisine_category ?? null, meal_type, difficulty: recipe.difficulty ?? null, tags: recipe.tags ?? [],
      created_at: at, updated_at: at, recipe_ingredients: (recipe.recipe_ingredients ?? []).map(i => ({ ingredient_name: i.ingredient_name, inventory_product_id: i.inventory_product_id ?? null })) } satisfies LibraryRecipeTableRow);
    // Saved copies point to a catalogue recipe outside the read catalogue: nothing to deduplicate, every card kept.
    else if (recipe.source === 'user_recipes') rows.userRecipes.push({ id: recipe.id, user_id: PROFILE.user_id, is_from_catalog: true, catalog_recipe: catalog(recipe, id(0x50000000, rows.userRecipes.length + 1)),
      custom_title: null, custom_ingredients_json: null, custom_photo_url: null, personal_tags: [], personal_rating: null, custom_modifications: null, created_at: at, updated_at: at } satisfies LibraryRecipeRow);
    else rows.catalog.push(catalog(recipe));
  }
  return rows;
}
const libraryQuery = (q?: string, facets: RecipeLibraryQueryInput = {}) => RecipeLibraryQuerySchema.parse({ ...facets, ...(q ? { q } : {}) });
const libraryPage = (rows: RecipeLibraryRows, q?: string, facets?: RecipeLibraryQueryInput) =>
  selectRecipeLibraryPage(recipeLibraryCards(PROFILE.user_id, rows), libraryQuery(q, facets), { owner: PROFILE.user_id, favorites: [], now: NOW });
// V11-03 E2: diet alone and protein alone evaluate every card; the others first narrow by time, meal or difficulty.
const FACET_QUERIES: RecipeLibraryQueryInput[] = [{ diet: 'vegetarien' }, { protein: 'poulet' }, { diet: 'vegan', max_minutes: 45 }, { meal: 'main', difficulty: 'easy' },
  { max_minutes: 60, meal: 'main', difficulty: 'easy', protein: 'boeuf', diet: 'vegetarien' }];
// Run against an E1 build too (to compare cards): the E2 passes are skipped there.
const FACETS = RecipeLibraryQuerySchema.safeParse(FACET_QUERIES[0]).success;
const facetPage = (rows: RecipeLibraryRows, i: number, q?: string) => libraryPage(rows, q, FACET_QUERIES[i % FACET_QUERIES.length]);

const percentile = (values: number[], p: number) => { const s = [...values].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
// Below 20 runs a 95th percentile is only the slowest run: it is then left out and max says it.
const stats = (values: number[], digits = 2) => ({ p50: +percentile(values, 50).toFixed(digits),
  p95: values.length >= 20 ? +percentile(values, 95).toFixed(digits) : null, max: +Math.max(...values).toFixed(digits), runs: values.length });
// Repeats a pass at least 5 times, then until 10 s (2 s in --quick) or 40 runs, after 2 warm-up runs
// (one when a run takes more than a second: the slow cases are already warm after it).
function repeat(run: (i: number) => unknown) {
  const first = performance.now(); run(0);
  if (performance.now() - first < 1000) run(1);
  const times: number[] = [], budget = QUICK ? 2000 : 10000, start = performance.now();
  while (times.length < 40 && (times.length < 5 || performance.now() - start < budget)) { const t = performance.now(); run(times.length); times.push(performance.now() - t); }
  return times;
}
function perCall<T>(items: T[], fn: (item: T) => unknown) {
  return items.map(item => { const t = performance.now(); fn(item); return (performance.now() - t) * 1000; });
}
function dataCheck(recipes: RecipeWithIngredients[], lots: QualifiedLot[]) {
  const counts = recipes.map(r => r.recipe_ingredients?.length ?? 0), rows = recipes.flatMap(r => r.recipe_ingredients ?? []), own = recipes.filter(r => r.source === 'recipes');
  const ownRows = own.flatMap(r => r.recipe_ingredients ?? []);
  return { ingredients_p50: percentile(counts, 50), ingredients_p95: percentile(counts, 95), ingredients_max: Math.max(...counts), ingredient_rows: rows.length,
    linked_share_own: +(ownRows.filter(i => i.inventory_product_id).length / Math.max(1, ownRows.length)).toFixed(3),
    unknown_duration_share: +(recipes.filter(r => recipeDurationMinutes(r) === null).length / recipes.length).toFixed(3),
    lots_unknown_quality_share: +(lots.filter(l => l.quantity_quality === 'unknown').length / lots.length).toFixed(3) };
}

const cases = [];
for (const lotCount of LOT_COUNTS) for (const size of SIZES) {
  const rand = prng(size * 1000 + lotCount), recipes = makeRecipes(size, rand), lots = makeLots(lotCount, rand), products = makeProducts(rand);
  const ctx = { profile: PROFILE, settings: PROFILE.settings, legacyServerPresent: false, lots, products, servings: null, stockVersion: 'bench', now: NOW };
  const sample = recipes.slice(0, Math.min(recipes.length, 500));
  const rows = libraryRows(recipes);
  const pages = Object.fromEntries(PAGE_SIZES.map(n => { const json = JSON.stringify({ items: passE3(recipes, lots, products, n), total: recipes.length, next_cursor: 'x'.repeat(64) });
    // The fingerprint proves that two runs on different code return the same page.
    return [n, { raw_bytes: Buffer.byteLength(json), gzip_bytes: gzipSync(json).length, sha256: createHash('sha256').update(json).digest('hex').slice(0, 16) }]; }));
  const result = {
    recipes: size, lots: lotCount, data_check: dataCheck(recipes, lots),
    per_call_us: {
      evaluateAvailability: stats(perCall(sample, r => evaluateAvailability(r, lots, r.servings ?? 1, NOW)), 1),
      evaluateConstraints: stats(perCall(sample, r => evaluateConstraints(r, PROFILE.settings, products)), 1),
      evaluateRecipe: stats(perCall(sample, r => evaluateRecipe(r, ctx)), 1),
      extractRecipeFacets: stats(perCall(sample, r => extractRecipeFacets((r.recipe_ingredients ?? []).map(i => ({ name: i.ingredient_name })))), 1),
    },
    search_ms: stats(repeat(i => { const wanted = recipeSearchWords(QUERIES[i % QUERIES.length]); recipes.filter(r => searchScore(r, wanted) > 0); })),
    sort_ms: stats(repeat(() => [...recipes].sort(byTitle))),
    pass_e1_ms: stats(repeat(i => passE1(recipes, products, QUERIES[i % QUERIES.length]))),
    pass_e3_ms: stats(repeat(() => passE3(recipes, lots, products, 24))),
    page_bytes: pages,
    e1_pages_sha256: createHash('sha256').update(JSON.stringify(QUERIES.map(q => passE1(recipes, products, q)))).digest('hex').slice(0, 16),
    library_open_ms: stats(repeat(() => libraryPage(rows))),
    library_search_ms: stats(repeat(i => libraryPage(rows, QUERIES[i % QUERIES.length]))),
    library_pages_sha256: createHash('sha256').update(JSON.stringify(QUERIES.map(q => { const page = libraryPage(rows, q); return { ...page, calculated_at: null }; }))).digest('hex').slice(0, 16),
    // The cards and totals of E1 queries, without the cursor (whose key E2 changed): equal on E1 and E2 builds.
    library_items_sha256: createHash('sha256').update(JSON.stringify(QUERIES.map(q => { const { items, total, cuisines } = libraryPage(rows, q); return { items, total, cuisines }; }))).digest('hex').slice(0, 16),
    ...(FACETS ? {
      // The first request computes every protein family and diet; later ones read them from the bounded cache.
      library_facets_first_ms: +(() => { const t = performance.now(); FACET_QUERIES.forEach((_, i) => facetPage(rows, i)); return (performance.now() - t) / FACET_QUERIES.length; })().toFixed(2),
      library_facets_ms: stats(repeat(i => facetPage(rows, i))),
      library_facets_search_ms: stats(repeat(i => facetPage(rows, i, QUERIES[i % QUERIES.length]))),
      library_facets_sha256: createHash('sha256').update(JSON.stringify(FACET_QUERIES.map((_, i) => { const page = facetPage(rows, i); return { ...page, calculated_at: null }; }))).digest('hex').slice(0, 16),
    } : {}),
  };
  cases.push(result);
  console.log(`${String(size).padStart(5)} recettes, ${lotCount} lots : médianes recherche ${result.search_ms.p50} ms, E1 ${result.pass_e1_ms.p50} ms, E3 ${result.pass_e3_ms.p50} ms (plus lent ${result.pass_e3_ms.max} ms), lecture E1 ${result.library_open_ms.p50} ms, recherche E1 ${result.library_search_ms.p50} ms (95e centile ${result.library_search_ms.p95 ?? '—'})${result.library_facets_ms ? `, facettes E2 ${result.library_facets_ms.p50} ms (95e centile ${result.library_facets_ms.p95 ?? '—'}, première ${result.library_facets_first_ms} ms), avec recherche ${result.library_facets_search_ms!.p50} ms` : ''}, page 24 ${pages[24].raw_bytes} o (${pages[24].gzip_bytes} o compressée)`);
}
mkdirSync('output/v11-03', { recursive: true });
writeFileSync(REPORT, JSON.stringify({ query: 'bench-v11-03-library', environment: 'local, fictif', label: LABEL ?? null, quick: QUICK, generated_at: new Date().toISOString(),
  node: process.version, cpu: cpus()[0]?.model ?? null, cpu_count: cpus().length, measured_basis: MEASURED, queries: QUERIES, cases }, null, 2) + '\n');
console.log(`Rapport : ${REPORT} (local, fictif).`);
