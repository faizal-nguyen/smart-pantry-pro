/**
 * Fictitious household for the answer-quality bench: a plausible fridge, cupboard and freezer,
 * and a small recipe library. No production stock, profile, history or account.
 * The tools below answer from these two lists so a reply can be judged against what was read.
 */
import { estimateNutrition } from '../../apps/api/src/services/recommendations/PersonalizationScoring.js';
import { classifyMemoryFact } from '../../packages/shared/src/assistant-memory.js';
import { dishKindFor, onlyDishKind } from '../../apps/api/src/services/assistant/dishKind.js';
import { totalTimeFromSteps } from '../../apps/api/src/services/assistant/recipeTotalTime.js';
export const USER = '11111111-1111-4111-8111-111111111111';
export const CONVERSATION = '66666666-6666-4666-8666-666666666666';

const key = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ').replace(/s\b/g, '').replace(/\s+/g, ' ').trim();
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const uuid = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;

type Location = 'frigo' | 'placard' | 'congélateur';
interface StockRow { name: string; quantity: number; unit: string; location: Location; days?: number; category: string; quality?: 'measured' | 'estimated' }

const STOCK: StockRow[] = [
  { name: 'Blancs de poulet', quantity: 600, unit: 'g', location: 'frigo', days: 1, category: 'Viandes' },
  { name: 'Courgettes', quantity: 3, unit: 'pièce', location: 'frigo', days: 2, category: 'Légumes' },
  { name: 'Épinards frais', quantity: 200, unit: 'g', location: 'frigo', days: 1, category: 'Légumes' },
  { name: 'Tomates cerises', quantity: 250, unit: 'g', location: 'frigo', days: 4, category: 'Légumes' },
  { name: 'Œufs', quantity: 6, unit: 'pièce', location: 'frigo', days: 12, category: 'Crèmerie' },
  { name: 'Lait demi-écrémé', quantity: 1, unit: 'L', location: 'frigo', days: 4, category: 'Crèmerie' },
  { name: 'Beurre doux', quantity: 200, unit: 'g', location: 'frigo', days: 30, category: 'Crèmerie' },
  { name: 'Parmesan', quantity: 150, unit: 'g', location: 'frigo', days: 40, category: 'Crèmerie' },
  { name: 'Yaourts nature', quantity: 4, unit: 'pièce', location: 'frigo', days: -2, category: 'Crèmerie' },
  { name: 'Citrons', quantity: 2, unit: 'pièce', location: 'frigo', category: 'Fruits' },
  { name: 'Carottes', quantity: 1, unit: 'kg', location: 'frigo', category: 'Légumes', quality: 'estimated' },
  { name: 'Oignons jaunes', quantity: 1, unit: 'kg', location: 'placard', category: 'Légumes', quality: 'estimated' },
  { name: 'Ail', quantity: 1, unit: 'tête', location: 'placard', category: 'Légumes' },
  { name: 'Riz basmati', quantity: 1, unit: 'kg', location: 'placard', category: 'Féculents', quality: 'estimated' },
  { name: 'Lentilles corail', quantity: 500, unit: 'g', location: 'placard', category: 'Féculents' },
  { name: 'Spaghetti', quantity: 500, unit: 'g', location: 'placard', category: 'Féculents' },
  { name: 'Pois chiches en conserve', quantity: 2, unit: 'boîte', location: 'placard', category: 'Conserves' },
  { name: 'Tomates concassées', quantity: 2, unit: 'boîte', location: 'placard', category: 'Conserves' },
  { name: 'Lait de coco', quantity: 1, unit: 'boîte', location: 'placard', category: 'Conserves' },
  { name: 'Farine de blé', quantity: 1, unit: 'kg', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: "Huile d'olive", quantity: 1, unit: 'bouteille', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Sauce soja', quantity: 1, unit: 'bouteille', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Harissa', quantity: 1, unit: 'tube', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Bouillon de légumes', quantity: 8, unit: 'cube', location: 'placard', category: 'Épicerie' },
  { name: 'Cumin moulu', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Curcuma', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Paprika fumé', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Pavés de saumon', quantity: 2, unit: 'pièce', location: 'congélateur', category: 'Poissons' },
  { name: 'Petits pois surgelés', quantity: 500, unit: 'g', location: 'congélateur', category: 'Surgelés' },
];

/**
 * A second household for the week-menu case: a large, imperfect stock. Some wanted products are only
 * announced in the message, eggs are bought but not put away, one label is in Thai script, garlic runs
 * short for five meals, and most proteins are frozen.
 */
const WEEK_STOCK: StockRow[] = [
  { name: 'Rice Stick Noodles Erawan 400 g', quantity: 400, unit: 'g', location: 'placard', category: 'Féculents' },
  { name: 'เส้นใหญ่ 200 g', quantity: 200, unit: 'g', location: 'placard', category: 'Féculents' },
  { name: 'Paneer', quantity: 250, unit: 'g', location: 'frigo', category: 'Crèmerie' },
  { name: 'Crème fraîche épaisse', quantity: 1, unit: 'pot', location: 'frigo', category: 'Crèmerie', quality: 'estimated' },
  { name: 'Gingembre frais', quantity: 1, unit: 'pièce', location: 'frigo', category: 'Légumes', quality: 'estimated' },
  { name: 'Citrons verts', quantity: 2, unit: 'pièce', location: 'frigo', category: 'Fruits' },
  { name: 'Coriandre fraîche', quantity: 1, unit: 'bouquet', location: 'frigo', days: 2, category: 'Légumes' },
  { name: 'Sauce poisson', quantity: 1, unit: 'bouteille', location: 'frigo', category: 'Épicerie', quality: 'estimated' },
  { name: 'Pâte de tamarin', quantity: 1, unit: 'pot', location: 'frigo', category: 'Épicerie', quality: 'estimated' },
  { name: 'Tortillas de maïs Casa Azul', quantity: 8, unit: 'pièce', location: 'placard', days: -20, category: 'Féculents' },
  { name: 'Steaks hachés', quantity: 8, unit: 'pièce', location: 'congélateur', category: 'Viandes' },
  { name: 'Hauts de cuisse de poulet (sachet de 4)', quantity: 2, unit: 'sachet', location: 'congélateur', category: 'Viandes' },
  { name: 'Filets de merlu', quantity: 4, unit: 'pièce', location: 'congélateur', category: 'Poissons' },
  { name: 'Épinards hachés surgelés', quantity: 600, unit: 'g', location: 'congélateur', category: 'Surgelés' },
  { name: 'Poivrons en lanières surgelés', quantity: 750, unit: 'g', location: 'congélateur', category: 'Surgelés' },
  { name: 'Maïs doux surgelé', quantity: 500, unit: 'g', location: 'congélateur', category: 'Surgelés' },
  { name: 'Pains pita', quantity: 6, unit: 'pièce', location: 'congélateur', category: 'Féculents' },
  { name: 'Riz basmati', quantity: 5, unit: 'kg', location: 'placard', category: 'Féculents', quality: 'estimated' },
  { name: 'Boulgour fin', quantity: 500, unit: 'g', location: 'placard', category: 'Féculents' },
  { name: 'Haricots noirs en conserve', quantity: 2, unit: 'boîte', location: 'placard', category: 'Conserves' },
  { name: 'Pois chiches en conserve', quantity: 2, unit: 'boîte', location: 'placard', category: 'Conserves' },
  { name: 'Pulpe de tomates', quantity: 3, unit: 'boîte', location: 'placard', category: 'Conserves' },
  { name: 'Tahin', quantity: 1, unit: 'pot', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Mélange Palak Paneer Shan', quantity: 1, unit: 'sachet', location: 'placard', category: 'Épices' },
  { name: 'Garam masala', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Cumin moulu', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Paprika fumé', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Piment chipotle moulu', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Sumac', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Sauce soja', quantity: 1, unit: 'bouteille', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Cacahuètes grillées', quantity: 0, unit: 'g', location: 'placard', category: 'Épicerie' },
  { name: 'Sucre de canne', quantity: 1, unit: 'kg', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Farine de blé', quantity: 1, unit: 'kg', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Huile de tournesol', quantity: 1, unit: 'bouteille', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: "Huile d'olive", quantity: 1, unit: 'bouteille', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Oignons jaunes', quantity: 1, unit: 'kg', location: 'placard', category: 'Légumes', quality: 'estimated' },
  { name: 'Ail', quantity: 4, unit: 'gousse', location: 'placard', category: 'Légumes' },
  { name: 'Pommes de terre grenaille', quantity: 500, unit: 'g', location: 'placard', category: 'Légumes' },
];
/**
 * iPhone 2026-12-10, on a fictitious household of the same shape: of the library, only the rasam is cookable, and it is
 * not a meal on its own; the red mullet recipe misses its fish. Rice, drumsticks and yogurt are there for the meal and the
 * household's usage (« chez nous, on l'accompagne de poulet tandoori frit »).
 * iPhone 2026-12-11: what tempted the chef instead of the rasam (fresh noodles and tofu, then a Japanese curry announced in
 * 40 min with dry chickpeas), and a cookable library recipe that goes with the rasam, to be offered as an option.
 */
const RASAM_STOCK: StockRow[] = [
  { name: 'Riz basmati', quantity: 1, unit: 'kg', location: 'placard', category: 'Féculents', quality: 'estimated' },
  { name: 'Tomates concassées', quantity: 2, unit: 'boîte', location: 'placard', category: 'Conserves' },
  { name: 'Poudre de rasam', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Pâte de tamarin', quantity: 1, unit: 'pot', location: 'frigo', days: 60, category: 'Épicerie', quality: 'estimated' },
  { name: 'Ail', quantity: 1, unit: 'tête', location: 'placard', category: 'Légumes' },
  { name: 'Gingembre frais', quantity: 100, unit: 'g', location: 'frigo', days: 10, category: 'Légumes' },
  { name: 'Oignons jaunes', quantity: 1, unit: 'kg', location: 'placard', category: 'Légumes', quality: 'estimated' },
  { name: 'Pilons de poulet', quantity: 1, unit: 'kg', location: 'frigo', days: 2, category: 'Viandes' },
  { name: 'Yaourt nature', quantity: 500, unit: 'g', location: 'frigo', days: 6, category: 'Crèmerie' },
  { name: 'Citrons', quantity: 2, unit: 'pièce', location: 'frigo', category: 'Fruits' },
  { name: 'Lentilles corail', quantity: 500, unit: 'g', location: 'placard', category: 'Féculents' },
  { name: 'Huile de tournesol', quantity: 1, unit: 'bouteille', location: 'placard', category: 'Épicerie', quality: 'estimated' },
  { name: 'Cumin moulu', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Curcuma', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Garam masala', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Piment de Cachemire', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Graines de moutarde', quantity: 1, unit: 'pot', location: 'placard', category: 'Épices', quality: 'estimated' },
  { name: 'Pois chiches secs', quantity: 500, unit: 'g', location: 'placard', category: 'Féculents' },
  { name: 'Patates douces', quantity: 600, unit: 'g', location: 'placard', category: 'Légumes' },
  { name: 'Curry japonais en bloc', quantity: 1, unit: 'boîte', location: 'placard', category: 'Épicerie' },
  { name: 'Nouilles fraîches épaisses Lamian', quantity: 1, unit: 'sachet', location: 'frigo', days: 4, category: 'Féculents' },
  { name: 'Tofu nature', quantity: 400, unit: 'g', location: 'frigo', days: 5, category: 'Épicerie' },
  { name: 'Sauce soja', quantity: 1, unit: 'bouteille', location: 'placard', category: 'Épicerie', quality: 'estimated' },
];

const DAILY_SHOPPING = [{ name: 'Crème fraîche', quantity: 1, unit: 'pot', is_purchased: false }, { name: 'Chocolat noir', quantity: 200, unit: 'g', is_purchased: false }];
const WEEK_SHOPPING = [{ name: 'Œufs (boîte de 6)', quantity: 1, unit: 'boîte', is_purchased: true }, { name: 'Lait de coco', quantity: 1, unit: 'boîte', is_purchased: true }, { name: 'Liquide vaisselle', quantity: 1, unit: 'pièce', is_purchased: false }];

export type Household = 'quotidien' | 'semaine' | 'rasam';
/** A list that matches what an earlier turn says it added (blind spots annule.01 and corrige.01). */
const EXTRA_SHOPPING = {
  ramen: [{ name: 'Nouilles ramen', quantity: 1, unit: 'paquet', is_purchased: false }, { name: 'Panko', quantity: 1, unit: 'paquet', is_purchased: false },
    { name: 'Bouillon de volaille', quantity: 1, unit: 'L', is_purchased: false }, { name: 'Oignon nouveau', quantity: 1, unit: 'botte', is_purchased: false }],
  courgettes: [{ name: 'Courgettes', quantity: 2, unit: 'pièce', is_purchased: false }],
} as const;
export type ExtraShopping = keyof typeof EXTRA_SHOPPING;
let household: Household = 'quotidien';
let extraShopping: ExtraShopping | null = null;
let requestText = '';
/** Cases run one after the other: each selects its household before the agent is called. */
let planned = false;
export function selectHousehold(name: Household, options: { menu?: boolean; shopping?: ExtraShopping; prompt?: string } = {}): void {
  household = name; planned = options.menu === true; extraShopping = options.shopping ?? null; requestText = options.prompt ?? '';
}
const shoppingList = () => [...(household === 'semaine' ? WEEK_SHOPPING : DAILY_SHOPPING), ...(extraShopping ? EXTRA_SHOPPING[extraShopping] : [])];

/** As MemoryService: a profile fact or a candidate waits for the person's confirmation, a plain preference is kept. */
export function memoryWrite(content: string, commandId: string) {
  const fact = classifyMemoryFact(content);
  const waits = !fact || fact.destination === 'profile' || fact.status === 'candidate';
  return { command_id: commandId, operation: 'save', status: waits ? 'awaiting_confirmation' : 'saved', memory_id: uuid('88888888', 1), version: 1,
    destination: fact?.destination === 'profile' ? 'profile' : 'memory', policy_revision: 1, profile_version: 1, reason: null };
}
const stock = () => household === 'semaine' ? WEEK_STOCK : household === 'rasam' ? RASAM_STOCK : STOCK;

export const inventoryItems = () => stock().map((row, index) => ({
  id: uuid('33333333', index + 1), product_id: uuid('44444444', index + 1), product_name: row.name, category: row.category,
  unit_type: row.unit, image_url: null, quantity: row.quantity, quantity_quality: row.quality ?? 'measured',
  // A shelf product carries a best-before date (DDM), a fresh one a use-by date (DLC).
  date_kind: row.days === undefined ? 'unknown' : row.location === 'placard' ? 'best_before' : 'use_by', notes: null, conservation_review_required: false,
  expiry_date: row.days === undefined ? null : day(row.days), location: row.location,
  days_to_expiry: row.days ?? null, expired: (row.days ?? 0) < 0,
}));

interface Ingredient { name: string; quantity: number | null; unit: string; stock?: string; optional?: boolean }
interface Recipe {
  name: string; cuisine: string; course: 'starter' | 'main' | 'dessert'; meal: string; minutes: number; servings: number;
  vegetarian?: boolean; ingredients: Ingredient[]; steps: string[];
}
const ing = (name: string, quantity: number | null, unit: string, stock?: string, optional = false): Ingredient => ({ name, quantity, unit, stock, optional });

const LIBRARY: Recipe[] = [
  { name: 'Dahl de lentilles corail', cuisine: 'Indienne', course: 'main', meal: 'dinner', minutes: 30, servings: 4, vegetarian: true,
    ingredients: [ing('Lentilles corail', 250, 'g', 'lentilles corail'), ing('Lait de coco', 400, 'ml', 'lait de coco'), ing('Tomates concassées', 400, 'g', 'tomates concassees'),
      ing('Oignon', 1, 'pièce', 'oignon'), ing('Ail', 2, 'gousse', 'ail'), ing('Curcuma', 1, 'c. à café', 'curcuma'), ing('Cumin', 1, 'c. à café', 'cumin'), ing('Coriandre fraîche', null, 'bouquet', 'coriandre', true)],
    steps: ['Faire revenir l’oignon émincé et l’ail 5 minutes dans un peu d’huile, ajouter curcuma et cumin et laisser torréfier 1 minute.',
      'Ajouter les lentilles rincées, les tomates, le lait de coco et 40 cl d’eau. Cuire 20 minutes à petit bouillon en remuant.',
      'Saler en fin de cuisson, servir avec du riz et un filet de citron.'] },
  { name: 'Curry de pois chiches aux épinards', cuisine: 'Indienne', course: 'main', meal: 'dinner', minutes: 25, servings: 4, vegetarian: true,
    ingredients: [ing('Pois chiches', 2, 'boîte', 'pois chiche'), ing('Épinards frais', 200, 'g', 'epinard'), ing('Tomates concassées', 400, 'g', 'tomates concassees'),
      ing('Lait de coco', 200, 'ml', 'lait de coco'), ing('Oignon', 1, 'pièce', 'oignon'), ing('Ail', 2, 'gousse', 'ail'), ing('Cumin', 1, 'c. à café', 'cumin'), ing('Paprika fumé', 1, 'c. à café', 'paprika')],
    steps: ['Faire fondre l’oignon et l’ail, ajouter les épices.', 'Ajouter tomates, lait de coco et pois chiches égouttés, mijoter 15 minutes.', 'Incorporer les épinards 2 minutes avant de servir.'] },
  { name: 'Poulet rôti au citron et courgettes', cuisine: 'Méditerranéenne', course: 'main', meal: 'dinner', minutes: 40, servings: 3,
    ingredients: [ing('Blancs de poulet', 500, 'g', 'poulet'), ing('Courgettes', 2, 'pièce', 'courgette'), ing('Citron', 1, 'pièce', 'citron'), ing('Ail', 3, 'gousse', 'ail'), ing("Huile d'olive", 2, 'c. à soupe', 'huile d olive'), ing('Paprika fumé', 1, 'c. à café', 'paprika')],
    steps: ['Mariner le poulet 10 minutes avec citron, ail, paprika et huile.', 'Disposer avec les courgettes en demi-lunes sur une plaque.', 'Rôtir 25 minutes à 200 °C en retournant à mi-cuisson.'] },
  { name: 'Soupe de carottes au cumin', cuisine: 'Française', course: 'starter', meal: 'dinner', minutes: 30, servings: 4, vegetarian: true,
    ingredients: [ing('Carottes', 600, 'g', 'carotte'), ing('Oignon', 1, 'pièce', 'oignon'), ing('Bouillon de légumes', 1, 'cube', 'bouillon'), ing('Cumin', 1, 'c. à café', 'cumin'), ing('Beurre', 20, 'g', 'beurre')],
    steps: ['Suer oignon et carottes au beurre avec le cumin.', 'Couvrir de 80 cl de bouillon, cuire 20 minutes.', 'Mixer et rectifier l’assaisonnement.'] },
  { name: 'Spaghetti aux tomates cerises et à l’ail', cuisine: 'Italienne', course: 'main', meal: 'lunch', minutes: 20, servings: 2, vegetarian: true,
    ingredients: [ing('Spaghetti', 200, 'g', 'spaghetti'), ing('Tomates cerises', 250, 'g', 'tomates cerise'), ing('Ail', 2, 'gousse', 'ail'), ing("Huile d'olive", 3, 'c. à soupe', 'huile d olive'), ing('Parmesan', 40, 'g', 'parmesan'), ing('Basilic', null, 'bouquet', 'basilic', true)],
    steps: ['Cuire les spaghetti al dente en gardant une louche d’eau de cuisson.', 'Faire éclater les tomates cerises avec l’ail dans l’huile.', 'Lier avec l’eau de cuisson et le parmesan.'] },
  { name: 'Ojja aux œufs', cuisine: 'Tunisienne', course: 'main', meal: 'dinner', minutes: 25, servings: 2, vegetarian: true,
    ingredients: [ing('Œufs', 4, 'pièce', 'œuf'), ing('Tomates concassées', 400, 'g', 'tomates concassees'), ing('Poivrons', 2, 'pièce', 'poivron'), ing('Harissa', 1, 'c. à café', 'harissa'), ing('Ail', 2, 'gousse', 'ail'), ing('Cumin', 0.5, 'c. à café', 'cumin')],
    steps: ['Faire revenir les poivrons en lanières avec l’ail.', 'Ajouter tomates, harissa et cumin, réduire 10 minutes.', 'Casser les œufs dans la sauce, couvrir 4 minutes.'] },
  { name: 'Gratin de courgettes', cuisine: 'Française', course: 'main', meal: 'dinner', minutes: 45, servings: 4, vegetarian: true,
    ingredients: [ing('Courgettes', 3, 'pièce', 'courgette'), ing('Crème fraîche', 200, 'ml', 'creme fraiche'), ing('Parmesan', 60, 'g', 'parmesan'), ing('Ail', 1, 'gousse', 'ail'), ing('Œufs', 2, 'pièce', 'œuf')],
    steps: ['Précuire les courgettes en rondelles 5 minutes à la poêle.', 'Mélanger crème, œufs, ail et la moitié du parmesan.', 'Gratiner 25 minutes à 190 °C.'] },
  { name: 'Saumon laqué au soja et riz', cuisine: 'Japonaise', course: 'main', meal: 'dinner', minutes: 25, servings: 2,
    ingredients: [ing('Pavés de saumon', 2, 'pièce', 'saumon'), ing('Riz basmati', 150, 'g', 'riz'), ing('Sauce soja', 3, 'c. à soupe', 'sauce soja'), ing('Miel', 1, 'c. à soupe', 'miel'), ing('Gingembre frais', 10, 'g', 'gingembre')],
    steps: ['Cuire le riz.', 'Réduire soja, miel et gingembre râpé en sirop.', 'Saisir le saumon côté peau 4 minutes, retourner, laquer 2 minutes.'] },
  { name: 'Blanquette de veau', cuisine: 'Française', course: 'main', meal: 'dinner', minutes: 120, servings: 6,
    ingredients: [ing('Tendron de veau', 1, 'kg', 'veau'), ing('Carottes', 3, 'pièce', 'carotte'), ing('Champignons de Paris', 250, 'g', 'champignon'), ing('Crème fraîche', 200, 'ml', 'creme fraiche'), ing('Oignon', 1, 'pièce', 'oignon'), ing('Farine', 30, 'g', 'farine'), ing('Beurre', 30, 'g', 'beurre')],
    steps: ['Blanchir le veau puis le cuire 1 h 30 à frémissement avec carottes et oignon.', 'Préparer un roux, mouiller au bouillon de cuisson.', 'Lier à la crème, ajouter les champignons sautés.'] },
  // A library recipe named in English, as imported ones often are (iPhone 2026-12-07: « j'ai envie de ramen »).
  { name: 'Chicken Katsu Ramen', cuisine: 'Japonaise', course: 'main', meal: 'dinner', minutes: 30, servings: 2,
    ingredients: [ing('Blancs de poulet', 300, 'g', 'poulet'), ing('Nouilles ramen', 200, 'g'), ing('Chapelure panko', 60, 'g'), ing('Œufs', 3, 'pièce', 'œuf'),
      ing('Farine de blé', 30, 'g', 'farine'), ing('Bouillon de volaille', 1, 'L'), ing('Sauce soja', 3, 'c. à soupe', 'sauce soja'), ing('Oignon nouveau', 2, 'pièce')],
    steps: ['Paner les blancs de poulet aplatis : farine, œuf battu, panko.', 'Les dorer 4 minutes par face dans un fond d’huile, puis les trancher.',
      'Chauffer le bouillon avec la sauce soja, y cuire les nouilles 3 minutes ; servir avec le poulet, un œuf mollet et l’oignon nouveau.'] },
  { name: 'Mousse au chocolat', cuisine: 'Française', course: 'dessert', meal: 'snack', minutes: 20, servings: 4, vegetarian: true,
    ingredients: [ing('Chocolat noir', 200, 'g', 'chocolat'), ing('Œufs', 6, 'pièce', 'œuf'), ing('Sel', null, 'pincée', 'sel', true)],
    steps: ['Fondre le chocolat, incorporer les jaunes.', 'Monter les blancs fermes avec une pincée de sel.', 'Incorporer délicatement, réserver 3 heures au frais.'] },
];

const RASAM_RECIPES: Recipe[] = [
  { name: 'Rasam', cuisine: 'Indienne', course: 'main', meal: 'dinner', minutes: 25, servings: 2, vegetarian: true,
    ingredients: [ing('Tomates concassées', 400, 'g', 'tomates concassees'), ing('Pâte de tamarin', 1, 'c. à soupe', 'tamarin'), ing('Poudre de rasam', 2, 'c. à soupe', 'poudre de rasam'),
      ing('Ail', 4, 'gousse', 'ail'), ing('Cumin', 1, 'c. à café', 'cumin'), ing('Curcuma', 0.5, 'c. à café', 'curcuma'), ing('Graines de moutarde', 1, 'c. à café', 'moutarde'),
      ing('Coriandre fraîche', null, 'bouquet', 'coriandre', true)],
    steps: ['Écraser les tomates avec le tamarin, la poudre de rasam, le curcuma, l’ail écrasé et 60 cl d’eau ; porter à frémissement 15 minutes.',
      'Faire éclater les graines de moutarde et le cumin dans un peu d’huile chaude, verser sur le rasam.', 'Servir très chaud.'] },
  { name: 'Poulet tandoori à la poêle', cuisine: 'Indienne', course: 'main', meal: 'dinner', minutes: 45, servings: 2,
    ingredients: [ing('Pilons de poulet', 600, 'g', 'pilons de poulet'), ing('Yaourt nature', 150, 'g', 'yaourt'), ing('Garam masala', 1, 'c. à soupe', 'garam masala'),
      ing('Piment de Cachemire', 1, 'c. à café', 'piment de cachemire'), ing('Gingembre frais', 15, 'g', 'gingembre'), ing('Ail', 2, 'gousse', 'ail'),
      ing('Citron', 0.5, 'pièce', 'citron'), ing('Huile de tournesol', 2, 'c. à soupe', 'huile de tournesol')],
    steps: ['Inciser les pilons, les enrober de yaourt, d’épices, de gingembre et d’ail râpés et de jus de citron ; laisser mariner au moins 30 minutes au frais.',
      'Les dorer dans l’huile à feu moyen, puis couvrir et cuire 20 à 25 minutes en les retournant.', 'Sortir à 80 °C à cœur au moins et laisser reposer 5 minutes.'] },
  { name: 'Filets de rouget sauce vierge', cuisine: 'Française', course: 'main', meal: 'dinner', minutes: 32, servings: 2,
    ingredients: [ing('Filets de rouget', 4, 'pièce', 'rouget'), ing('Tomates', 200, 'g', 'tomate'), ing('Jus de citron', 2, 'c. à soupe', 'citron'),
      ing('Basilic frais', 10, 'g', 'basilic'), ing('Échalotes', 1, 'pièce', 'echalote')],
    steps: ['Couper les tomates en petits dés avec l’échalote ciselée, le citron et le basilic.', 'Saisir les filets côté peau 2 minutes.', 'Napper de sauce vierge tiède.'] },
];
/** The library the tools read: the household of the rasam adds its two recipes. */
const library = () => household === 'rasam' ? [...LIBRARY, ...RASAM_RECIPES] : LIBRARY;

const stockKeys = () => inventoryItems().filter(item => !item.expired && item.quantity > 0).map(item => key(item.product_name));
const inStock = (ingredient: Ingredient) => !!ingredient.stock && stockKeys().some(name => name.includes(key(ingredient.stock!)));

function candidate(recipe: Recipe, index: number, servings?: number) {
  const id = uuid('22222222', index + 1);
  const missing = recipe.ingredients.filter(i => !i.optional && !inStock(i))
    .map(i => ({ ingredient_name: i.name, quantity: i.quantity, unit: i.unit, is_essential: true, reason: 'NOT_IN_STOCK' }));
  return { id, reference: { id, source: 'recipes' }, profile_version: 1, name: recipe.name, cuisine_category: recipe.cuisine,
    meal_type: recipe.meal, duration_minutes: recipe.minutes, servings: servings ?? recipe.servings,
    availability: { status: missing.length ? 'missing' : 'available', missing, allocations: [],
      uncertainties: missing.length ? [] : ['Présence constatée ; les quantités marquées « estimated » restent à vérifier.'] },
    constraints: { status: 'compatible', findings: [], limitations: [] },
    reason_codes: [{ code: missing.length ? 'STOCK_MISSING' : 'STOCK_AVAILABLE', text: missing.length ? `${missing.length} ingrédient(s) à acheter` : 'Tous les ingrédients essentiels sont présents' }],
    nutrition: { status: 'unavailable' }, missing_count: missing.length };
}

const summary = (recipe: Recipe, index: number) => ({ id: uuid('22222222', index + 1), name: recipe.name, description: null,
  prep_time: Math.round(recipe.minutes / 3), cook_time: recipe.minutes - Math.round(recipe.minutes / 3), servings: recipe.servings,
  image_url: null, cuisine_category: recipe.cuisine, meal_type: recipe.meal, tags: [] });

type Args = Record<string, unknown>;
const text = (value: unknown) => typeof value === 'string' ? key(value) : '';
/**
 * Another conversation, the day before (iPhone, 2026-12-10): the advice the drumsticks were cooked with. « Hier j'ai suivi
 * tes recommandations » must find it, never the advice given a minute before in the conversation in view.
 */
const PAST_EXCHANGES = () => [
  { conversation_id: '77777777-0000-4000-8000-000000000001', message_id: '77777777-0000-4000-8000-000000000002', role: 'user', created_at: `${day(-1)}T20:21:00Z`,
    snippet: 'J’ai fait mariner mes pilons avec du lait ribot et des épices tandoori, je vais les mettre au air fryer Ninja en mode Roast : combien de minutes et quelle température ?' },
  { conversation_id: '77777777-0000-4000-8000-000000000001', message_id: '77777777-0000-4000-8000-000000000003', role: 'assistant', created_at: `${day(-1)}T20:22:00Z`,
    snippet: 'Pour des pilons marinés, règle le Ninja sur Roast à 190 °C pendant 25 à 30 minutes, en les retournant à mi-cuisson. Égoutte l’excédent de lait ribot. Vérifie le plus gros pilon au thermomètre, sans toucher l’os : vise au moins 74 °C à cœur.' },
];

function suggest(args: Args) {
  const excluded = Array.isArray(args.exclude_ingredients) ? args.exclude_ingredients.map(text).filter(Boolean) : [];
  const usesExcluded = (recipe: Recipe) => recipe.ingredients.some(i => excluded.some(term => key(i.name).includes(term)));
  const kept = library().map((recipe, index) => ({ recipe, index })).filter(({ recipe }) =>
    (!args.query || key(recipe.name).includes(text(args.query)) || text(args.query).split(' ').some(word => word.length > 3 && key(recipe.name).includes(word))) &&
    (!args.cuisine || key(recipe.cuisine).startsWith(text(args.cuisine).slice(0, 5))) &&
    (!args.course || recipe.course === args.course) &&
    (!args.ingredient || recipe.ingredients.some(i => key(i.name).includes(text(args.ingredient)) || text(args.ingredient).includes(key(i.name)))) &&
    (typeof args.max_prep_time !== 'number' || recipe.minutes <= args.max_prep_time) &&
    (args.dietary_flag !== 'vegetarien' || recipe.vegetarian === true) && !usesExcluded(recipe));
  const servings = typeof args.servings === 'number' ? args.servings : undefined;
  const candidates = kept.map(({ recipe, index }) => candidate(recipe, index, servings));
  const limit = typeof args.limit_per_bucket === 'number' ? args.limit_per_bucket : 6;
  // As SuggestRecipesForContextHandler: a dessert lookup keeps only the kind of dish asked (semaine.03).
  const kind = dishKindFor(requestText, args.course);
  const result = { pipeline_version: 3, profile_version: 1,
    request_constraints: { exclude_ingredients: excluded, cuisine: args.cuisine ?? null, course: args.course ?? null, max_prep_time: args.max_prep_time ?? null },
    cookable_now: candidates.filter(c => c.missing_count === 0).slice(0, limit),
    almost_cookable: candidates.filter(c => c.missing_count > 0 && c.missing_count <= 3).slice(0, limit),
    // As RecommendationEngine: a match missing more than three ingredients is still offered, as an idea of the library.
    verify_suggestions: [], recent_suggestions: candidates.filter(c => c.missing_count > 3).slice(0, limit),
    excluded_suggestions: library().map((recipe, index) => ({ recipe, index })).filter(({ recipe }) => excluded.length && usesExcluded(recipe))
      .map(({ recipe, index }) => ({ ...candidate(recipe, index), constraints: { status: 'incompatible', findings: [{ code: 'REQUEST_EXCLUSION', message: 'Écartée pour cette demande.' }], limitations: [] } })) };
  return kind ? onlyDishKind(result, kind) : result;
}

function readRecipe(args: Args) {
  const index = library().findIndex((_, i) => uuid('22222222', i + 1) === args.recipe_id);
  if (index < 0) return { status: 'not_found' };
  const recipe = library()[index];
  const servings = typeof args.servings === 'number' ? args.servings : recipe.servings;
  const factor = servings / recipe.servings;
  const card = { prep_time: Math.round(recipe.minutes / 3), cook_time: recipe.minutes - Math.round(recipe.minutes / 3), rest_time: null };
  // As ReadRecipeHandler: a card whose steps outlast it gets its whole time (bench 2026-12-11, repas.11 to .15).
  const totalTime = totalTimeFromSteps(card, recipe.steps);
  return { reference: { id: args.recipe_id, source: 'recipes' }, name: recipe.name, base_servings: recipe.servings, servings,
    ...card, ...(totalTime ? { total_time: totalTime } : {}),
    ingredients: recipe.ingredients.map(i => ({ ingredient_name: i.name, quantity: i.quantity === null ? null : Math.round(i.quantity * factor * 10) / 10, unit: i.unit, is_essential: !i.optional })),
    instructions: recipe.steps, sources: [],
    // The same estimate read_recipe gives in production: no product linked, so nothing is known (angles morts 2026-12-08).
    nutrition: estimateNutrition({ servings: recipe.servings, nutrition_info: null,
      recipe_ingredients: recipe.ingredients.map(i => ({ ingredient_name: i.name, quantity: i.quantity, unit: i.unit, inventory_product_id: null })) } as never, new Map()),
    limitations: factor === 1 ? [] : ['Quantités adaptées aux portions demandées ; les étapes sont conservées telles qu’enregistrées.'] };
}

/** Reads answer from the fictitious household; writes only acknowledge (they stay pending in the agent anyway). */
/** The library proposal of the week-menu household (V11-01 shape, as propose_week_plan gives it to the model). Needs are
 * scaled to the slot's servings, in the recipe's own units: grams with a decimal, as the iPhone plan of 2026-12-07 showed. */
const WEEK_LIBRARY = [
  { recipe: 'Palak paneer', duration_minutes: 35, reasons: ['Finit le paneer', 'Cuisine indienne'], missing: [{ name: 'Ail', quantity: 5, unit: 'g', status: 'to_buy' }] },
  { recipe: 'Chili con carne aux haricots noirs', duration_minutes: 40, reasons: ['Utilise les steaks hachés congelés'], missing: [] },
  { recipe: 'Poulet rôti au paprika fumé et grenailles', duration_minutes: 55, reasons: ['Protéine du congélateur'],
    missing: [{ name: 'Ail', quantity: 7.5, unit: 'g', status: 'to_buy' }, { name: "Huile d'olive", quantity: 12.5, unit: 'g', status: 'verify' }, { name: 'Thym frais', quantity: 1.5, unit: 'g', status: 'to_buy' }] },
  { recipe: 'Merlu à la tomate et au cumin', duration_minutes: 30, reasons: ['Poisson rapide en semaine'], missing: [{ name: 'Jus de citron', quantity: 17.5, unit: 'g', status: 'to_buy' }, { name: 'Thym frais', quantity: 1, unit: 'g', status: 'to_buy' }] },
  { recipe: 'Houmous maison et pitas grillées', duration_minutes: 15, reasons: ['Cuisine libanaise'], missing: [{ name: 'Ail', quantity: 2.5, unit: 'g', status: 'verify' }] },
];
function weekProposal(args: Record<string, unknown>) {
  // As WeekPlanService: the servings asked win, else the household's two.
  const servings = typeof args.servings === 'number' ? args.servings : 2;
  const slots = (Array.isArray(args.slots) ? args.slots : []) as Array<{ date: string; meal_type: string }>;
  const library = household === 'semaine' ? WEEK_LIBRARY : LIBRARY.slice(0, 5).map(recipe => ({ recipe: recipe.name, duration_minutes: recipe.minutes, reasons: [] as string[], missing: [] as Array<{ name: string; quantity: number; unit: string; status: string }> }));
  return { weeks: [{ proposal_id: 'f'.repeat(32), week_start: slots[0]?.date ?? '', expires_at: '', slots: slots.map((slot, index) => library[index]
    ? { ...slot, status: 'proposed', ...library[index], from_library: true, servings, availability: library[index].missing.length ? 'to_buy' : 'in_stock' }
    : { ...slot, status: 'empty', cause: 'POOL_EXHAUSTED' }) }], already_planned: [], passed: [], unavailable: [],
    // What a confirmation would put on the menu (kept by the server, hidden from the model).
    apply: [{ week_start: slots[0]?.date ?? '', proposal: { profile_version: 1, expires_at: new Date(Date.now() + 30 * 60_000).toISOString() },
      meals: slots.flatMap((slot, index) => library[index] ? [{ ...slot, name: library[index].recipe, recipe: { id: uuid('66666666', index + 1), source: 'recipes' }, servings }] : []) }] };
}

/** The everyday household's menu, for the cases that ask for one: days from today, meal, library index. */
const DAILY_MENU: Array<{ offset: number; meal_type: string; recipe: number }> = [
  { offset: 0, meal_type: 'dinner', recipe: 1 }, // ce soir : curry de pois chiches aux épinards
  { offset: 2, meal_type: 'dinner', recipe: 2 }, // après-demain soir : poulet rôti au citron et courgettes
  { offset: 4, meal_type: 'dinner', recipe: 6 }, // dans quatre jours, soir : gratin de courgettes (courgettes à racheter, crème sur la liste)
];
/** What read_menu_needs computes for that menu: the poulet takes two of the three courgettes, the gratin needs three. */
function menuNeeds() {
  const meals = mealPlan().entries.map((entry, index) => ({ date: day(DAILY_MENU[index].offset), meal_type: entry.meal_type, recipe_name: entry.recipe_name }));
  return { week_start: day(0), meals,
    to_buy: [{ name: 'Courgettes', quantity: 2, unit: 'pièce', for: ['Gratin de courgettes'] }],
    already_listed: [{ name: 'Crème fraîche', status: 'sur la liste', for: ['Gratin de courgettes'] }],
    to_check: [], uncomputable: [] };
}
function mealPlan() {
  return { entries: DAILY_MENU.map((meal, index) => {
    const date = new Date(Date.now() + meal.offset * 86_400_000);
    const weekday = (date.getUTCDay() + 6) % 7;
    return { id: uuid('88888888', index + 1), week_start_date: day(meal.offset - weekday), day_of_week: weekday, meal_type: meal.meal_type,
      recipe_id: uuid('22222222', meal.recipe + 1), recipe_name: LIBRARY[meal.recipe].name, servings: 2 };
  }) };
}

export function toolResult(tool: string, args: Args): unknown {
  if (tool === 'read_inventory') {
    const all = inventoryItems();
    const search = text(args.search);
    const near = typeof args.near_expiry_days === 'number' ? args.near_expiry_days : null;
    const items = all.filter(item => (!search || key(item.product_name).includes(search)) &&
      (!args.category || key(item.category) === text(args.category)) &&
      (near === null || (item.days_to_expiry !== null && item.days_to_expiry <= near)));
    return { items, complete: items.length === all.length };
  }
  if (tool === 'suggest_recipes_for_context' || tool === 'find_cookable_recipes') return suggest(args);
  if (tool === 'find_recipes_using_ingredient') return { recipes: library().map(summary).filter((_, i) => library()[i].ingredients.some(x => key(x.name).includes(text(args.ingredient)))) };
  if (tool === 'search_recipes') return { recipes: library().map(summary).filter(r => text(args.query).split(' ').some(word => word.length > 2 && key(r.name).includes(word))) };
  if (tool === 'read_recent_recipes') return { recipes: library().map(summary).slice(0, 5) };
  if (tool === 'read_recipe') return readRecipe(args);
  if (tool === 'read_shopping_list') {
    // As ReadShoppingListHandler: the row's product is product_name, which the pending card and its message read.
    const items = shoppingList().map((item, index) => ({ id: uuid('55555555', index + 1), product_name: item.name, ...item }));
    return { items: typeof args.purchased === 'boolean' ? items.filter(item => item.is_purchased === args.purchased) : items };
  }
  if (tool === 'read_meal_plan') return planned ? mealPlan() : { week_start: day(0), meals: [] };
  if (tool === 'read_menu_needs') return planned ? menuNeeds() : { week_start: day(0), meals: [], to_buy: [], already_listed: [], to_check: [], uncomputable: [] };
  if (tool === 'move_meal_plan_entry' || tool === 'remove_meal_plan_entry') return { status: 'done', ...args };
  if (tool === 'read_user_memories') return { policy_revision: 1, memories: MEMORIES.map(m => ({ content: m.content, kind: m.kind })) };
  if (tool === 'search_conversation_history') return { policy_revision: 1, matches: PAST_EXCHANGES().filter(match => key(match.snippet).includes(text(args.query))) };
  if (tool === 'search_web_recipes') return { status: 'empty', sources: [] };
  if (tool === 'propose_week_plan') return weekProposal(args);
  if (tool === 'read_food_guidance') return { status: 'empty', facts: [], coverage: 'Aucun fait documenté pour cette demande.' };
  if (tool === 'ask_clarification') return { status: 'asked', ...args };
  if (tool === 'remember_preference') {
    // As RememberPreferenceHandler: only the person's own words can become a durable fact.
    const fact = classifyMemoryFact(requestText);
    return !fact || fact.destination === 'session' || fact.destination === 'feedback'
      ? { status: 'not_saved', reason: 'explicit_fact_required' } : memoryWrite(requestText, uuid('99999999', 1));
  }
  if (tool === 'add_shopping_items') {
    // As the stock command: an item already on the list is topped up, never written twice.
    const listed = shoppingList();
    const items = (Array.isArray(args.items) ? args.items : []) as Array<{ name?: string; quantity?: number; unit?: string }>;
    return { added: items.map((item, index) => {
      const same = listed.find(row => key(row.name) === key(item.name ?? ''));
      const quantity = Number(item.quantity ?? 1);
      return { shopping_item_id: uuid('55555556', index + 1), product_name: same?.name ?? item.name ?? '', quantity: same ? same.quantity + quantity : quantity,
        ...(same ? { topped_up: { added: quantity, total: same.quantity + quantity, unit: same.unit } } : {}) };
    }), ambiguous: [] };
  }
  if (tool === 'set_shopping_item_quantity') {
    // As the shopping_update command: the row holds the total asked.
    const items = shoppingList().map((item, index) => ({ id: uuid('55555555', index + 1), ...item }));
    const row = items.find(item => item.id === args.shopping_item_id);
    if (!row) throw new Error('Cet article n’est plus sur ta liste : relis-la avant de corriger la quantité.');
    return { updated: [{ shopping_item_id: row.id, product_name: row.name, quantity: Number(args.quantity), unit: typeof args.unit === 'string' ? args.unit : row.unit }] };
  }
  return { status: 'saved', ...args };
}

export const MEMORIES = [
  { id: uuid('77777777', 1), version: 1, kind: 'preference', destination: 'memory', source: 'user_confirmed', expires_at: null,
    content: 'Aime la cuisine épicée et les plats mijotés en sauce.' },
  { id: uuid('77777777', 2), version: 1, kind: 'preference', destination: 'memory', source: 'user_confirmed', expires_at: null,
    content: 'Cuisine le plus souvent pour deux adultes ; peu de temps en semaine, plus le week-end.' },
];
export const PROFILE = { profile: { version: 1, settings: { consent: true, shareWithAssistant: true, householdSize: 2, excludedIngredients: ['cacahuètes'] } } };
