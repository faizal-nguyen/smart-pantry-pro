/**
 * V11-05 E4 (D3, decided 2026-12-01) — the reference of conservation durations: a marker that a lot
 * without a date may be checked around then, never a date of expiry. Every duration is copied from a
 * cited public source, with the line it comes from; a product it does not cover gets no marker.
 *
 * - French rules first, where they cover an entry: ANSES (a sensitive food opened: within 3 days),
 *   Santé publique France (home leftovers: within 3 days). They give no duration per food.
 * - Durations per food: FoodSafety.gov (meat, poultry, fish, cured meats, eggs, soups, leftovers)
 *   and USDA FoodKeeper (dairy, produce, bread, food bought frozen), both from the US government.
 *   « Depuis l'achat » durations start from the day a lot entered its place; freezer durations are
 *   for quality (FoodSafety.gov: food kept at -18 °C stays safe).
 * - Matched by the product's name, cautiously (ingredientMatchRank: « Pomme de terre » is not
 *   « pomme », « Saumon fumé » is not « saumon »): transformed forms and ambiguous names left out,
 *   on the name in the singular. Raw meat, poultry and fish take only plain qualifiers after their
 *   name (« Poulet fermier », « Steak haché 5% »): a dish (« Poulet basquaise ») or an unknown word
 *   gets no marker (review 2026-12-01). The first entry that matches wins, the more specific first.
 * Plain literals, no schema built at load: the module stays out of the main bundle.
 */
import { ingredientMatchRank, ingredientNameTokens } from './quantities.js';

export const CONSERVATION_GUIDE_VERSION = 'conservation-guide-2026-12-01';
/** The day each source below was read for this version. */
export const CONSERVATION_REVIEWED_ON = '2026-12-01';

export type ConservationSourceId = 'anses' | 'spf' | 'foodsafety' | 'foodkeeper';
export interface ConservationSource { title: string; url: string }
export const CONSERVATION_SOURCES: Readonly<Record<ConservationSourceId, ConservationSource>> = {
  anses: { title: 'ANSES — Comment bien conserver ses aliments et ne pas interrompre la chaîne du froid ? (23 juin 2022)',
    url: 'https://www.anses.fr/fr/article/comment-bien-conserver-ses-aliments-ne-pas-interrompre-chaine-du-froid' },
  spf: { title: 'Santé publique France, Manger Bouger — Petit guide de la conservation des aliments et règles d’hygiène (21 avril 2022)',
    url: 'https://www.sante.fr/petit-guide-de-la-conservation-des-aliments-et-regles-dhygiene' },
  foodsafety: { title: 'FoodSafety.gov (gouvernement des États-Unis) — Cold Food Storage Chart (relu le 19 septembre 2023)',
    url: 'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts' },
  foodkeeper: { title: 'USDA FSIS — FoodKeeper, données version 128 (domaine public)',
    url: 'https://catalog.data.gov/dataset/fsis-foodkeeper-data' },
};

export type ConservationPlace = 'fridge' | 'freezer' | 'pantry';
export type ConservationState = 'unopened' | 'opened';
export type ConservationUnit = 'day' | 'week' | 'month';
/** A range of durations, with the source line it was copied from (for review). */
export interface ConservationSpan { min: number; max: number; unit: ConservationUnit; source: ConservationSourceId; line: string }
export interface ConservationEntry {
  id: string;
  label: string;
  /** Names matched as the start of a product's name (accents, case and plurals ignored). */
  aliases: readonly string[];
  /** A name that also matches this pattern (its words in the singular, no accent, lower case) is left out. */
  excludes?: RegExp;
  /**
   * Raw meat, poultry, fish: the only words a name may add after an alias (numbers too); any other
   * word, a dish or a brand, gets no marker. Without it, ingredientMatchRank's rule applies.
   */
  qualifiers?: readonly string[];
  places: Partial<Record<ConservationPlace, Partial<Record<ConservationState, ConservationSpan>>>>;
}

const span = (min: number, max: number, unit: ConservationUnit, source: ConservationSourceId, line: string): ConservationSpan =>
  ({ min, max, unit, source, line });
const fk = (min: number, max: number, unit: ConservationUnit, line: string) => span(min, max, unit, 'foodkeeper', line);
const fs = (min: number, max: number, unit: ConservationUnit, line: string) => span(min, max, unit, 'foodsafety', line);
/** ANSES: « consommer dans les 3 jours les aliments sensibles entamés » (viandes, poissons, plats cuisinés). */
const ansesOpened = span(3, 3, 'day', 'anses', '« Consommer dans les 3 jours les aliments sensibles entamés »');
/** Santé publique France: « consommez le plus rapidement possible (dans les 3 jours) les restes des repas faits maison ». */
const spfLeftovers = span(3, 3, 'day', 'spf', '« Dans les 3 jours » pour les restes des repas faits maison');

// Forms another way of keeping makes another product, on the name in the singular: no marker for them.
const TRANSFORMED = /\b(conserve|boite|bocal|appertise|lyophilise|deshydrate|poudre|sauce|sirop|confiture|compote|jus|chip|surimi|vegetal|vegetale|vegetau|confit|confite|caramelise|caramelisee|puree|dauphine|pile|pilee|tagada|sandwich)\b/;
/** Plain words after the name of raw meat, poultry or fish (in the singular, no accent). */
const RAW = ['bio', 'fermier', 'fermiere', 'label', 'rouge', 'frai', 'fraiche', 'francai', 'francaise', 'france', 'extra', 'maigre', 'entier',
  'entiere', 'jaune', 'cru', 'crue', 'sans', 'avec', 'os', 'peau', 'plein', 'air', 'sauvage', 'origine', 'vbf', 'aop', 'igp', 'x', 'pc', 'kg', 'g'];
/** Lardons and bacon: the plain words of raw meat, and those of their cut and smoking. Literal: nothing runs at load. */
const BACON = ['bio', 'fermier', 'fermiere', 'label', 'rouge', 'frai', 'fraiche', 'francai', 'francaise', 'france', 'extra', 'maigre', 'entier',
  'entiere', 'jaune', 'cru', 'crue', 'sans', 'avec', 'os', 'peau', 'plein', 'air', 'sauvage', 'origine', 'vbf', 'aop', 'igp', 'x', 'pc', 'kg', 'g',
  'fume', 'fumee', 'nature', 'allumette', 'cube', 'tranche', 'fin', 'fine', 'couenne'];

/** In order: the more specific entries first (a frozen vegetable before the fresh one, raw ham before ham). */
export const CONSERVATION_ENTRIES: readonly ConservationEntry[] = [
  // Bought frozen (FoodKeeper « Food Purchased Frozen »): kept in the freezer.
  { id: 'frozen-vegetables', label: 'Légumes surgelés', aliases: ['legume surgele', 'poelee', 'haricot vert surgele', 'petit pois surgele',
    'epinard surgele', 'brocoli surgele', 'chou fleur surgele', 'jardiniere surgelee'],
    places: { freezer: { unopened: fk(10, 18, 'month', 'n° 331 Vegetables (purchased frozen) : congélateur 10 à 18 mois') } } },
  { id: 'frozen-fries', label: 'Frites surgelées', aliases: ['frite', 'potatoes'],
    places: { freezer: { unopened: fk(12, 12, 'month', 'n° 313 Frozen potato products : congélateur 12 mois') } } },
  { id: 'fish-fingers', label: 'Poisson pané surgelé', aliases: ['poisson pane', 'pane de poisson', 'batonnet de poisson'],
    places: { freezer: { unopened: fk(18, 18, 'month', 'n° 311 Fish, breaded : congélateur 18 mois') } } },
  { id: 'frozen-pizza', label: 'Pizza surgelée', aliases: ['pizza'],
    places: { freezer: { unopened: fk(12, 12, 'month', 'n° 571 Pizza, frozen : congélateur 12 mois') } } },
  { id: 'frozen-meals', label: 'Plats préparés surgelés', aliases: ['plat surgele', 'plat prepare surgele', 'lasagne surgelee'],
    places: { freezer: { unopened: fk(12, 12, 'month', 'n° 330 Frozen entrees, prepared meals : congélateur 12 mois') } } },
  { id: 'sorbet', label: 'Sorbet', aliases: ['sorbet'],
    places: { freezer: { unopened: fk(9, 9, 'month', 'n° 324 Sherbet, sorbet : congélateur 9 mois') } } },
  { id: 'ice-cream', label: 'Glace', aliases: ['glace', 'creme glacee'],
    places: { freezer: { unopened: fk(6, 6, 'month', 'n° 317 Ice cream : congélateur 6 mois') } } },

  // Dairy and eggs (FoodKeeper; « depuis l'achat » for unopened).
  { id: 'cheese-shredded', label: 'Fromage râpé', aliases: ['fromage rape', 'emmental rape', 'gruyere rape', 'comte rape', 'mozzarella rapee'],
    places: {
      fridge: { unopened: fk(1, 1, 'month', 'n° 5 Cheese, shredded : réfrigérateur 1 mois depuis l’achat') },
      freezer: { unopened: fk(3, 4, 'month', 'n° 5 Cheese, shredded : congélateur 3 à 4 mois') },
    } },
  { id: 'cheese-hard', label: 'Fromage à pâte dure', aliases: ['comte', 'emmental', 'gruyere', 'parmesan', 'parmigiano', 'grana padano', 'beaufort',
    'cheddar', 'mimolette', 'cantal', 'abondance', 'pecorino'], excludes: /\brapee?s?\b/,
    places: {
      fridge: { unopened: fk(6, 6, 'month', 'n° 3 Cheese, hard : réfrigérateur 6 mois depuis l’achat'),
        opened: fk(3, 4, 'week', 'n° 3 Cheese, hard : réfrigérateur 3 à 4 semaines après ouverture') },
      freezer: { unopened: fk(6, 6, 'month', 'n° 3 Cheese, hard : congélateur 6 mois') },
    } },
  { id: 'cheese-soft', label: 'Fromage à pâte molle', aliases: ['brie', 'camembert', 'coulommiers', 'chevre', 'fromage de chevre', 'buche de chevre'],
    places: {
      fridge: { unopened: fk(1, 2, 'week', 'n° 7 Cheese, soft (brie, goat) : réfrigérateur 1 à 2 semaines depuis l’achat') },
      freezer: { unopened: fk(6, 6, 'month', 'n° 7 Cheese, soft : congélateur 6 mois') },
    } },
  { id: 'ricotta', label: 'Ricotta', aliases: ['ricotta'],
    places: { fridge: { unopened: fk(2, 2, 'week', 'n° 490 Ricotta : réfrigérateur 2 semaines depuis l’achat'),
      opened: fk(1, 1, 'week', 'n° 490 Ricotta : réfrigérateur 1 semaine après ouverture') } } },
  { id: 'cream-cheese', label: 'Fromage à tartiner', aliases: ['fromage a tartiner', 'cream cheese'],
    places: { fridge: { unopened: fk(2, 2, 'week', 'n° 10 Cream cheese : réfrigérateur 2 semaines depuis l’achat') } } },
  { id: 'yogurt', label: 'Yaourt', aliases: ['yaourt', 'yogourt', 'yoghourt', 'yoghurt'],
    places: {
      fridge: { unopened: fk(1, 2, 'week', 'n° 33 Yogurt : réfrigérateur 1 à 2 semaines depuis l’achat') },
      freezer: { unopened: fk(1, 2, 'month', 'n° 33 Yogurt : congélateur 1 à 2 mois') },
    } },
  { id: 'butter', label: 'Beurre', aliases: ['beurre'],
    places: {
      fridge: { unopened: fk(1, 2, 'month', 'n° 1 Butter : réfrigérateur 1 à 2 mois depuis l’achat') },
      freezer: { unopened: fk(6, 9, 'month', 'n° 1 Butter : congélateur 6 à 9 mois') },
    } },
  { id: 'eggs', label: 'Œufs', aliases: ['oeuf', 'oeuf de poule'], excludes: /\b(dur|durs|blanc|blancs|jaune|jaunes|chocolat|mimosa)\b/,
    places: { fridge: { unopened: fs(3, 5, 'week', 'Eggs, raw eggs in shell : réfrigérateur 3 à 5 semaines') } } },

  // Meat, poultry, fish (FoodSafety.gov). No duration after opening: none is given for raw meat or fish.
  { id: 'ground-meat', qualifiers: RAW, label: 'Viande hachée crue', aliases: ['viande hachee', 'steak hache', 'hache de boeuf', 'hache de veau', 'boeuf hache', 'veau hache', 'porc hache', 'chair a saucisse'],
    excludes: /\b(cuit|cuite)\b/,
    places: {
      fridge: { unopened: fs(1, 2, 'day', 'Hamburger, ground meats and ground poultry : réfrigérateur 1 à 2 jours') },
      freezer: { unopened: fs(3, 4, 'month', 'Hamburger, ground meats and ground poultry : congélateur 3 à 4 mois') },
    } },
  { id: 'raw-sausage', qualifiers: RAW, label: 'Saucisses crues', aliases: ['chipolata', 'merguez', 'saucisse de toulouse', 'saucisse fraiche', 'saucisse crue'],
    places: {
      fridge: { unopened: fs(1, 2, 'day', 'Sausage, raw : réfrigérateur 1 à 2 jours') },
      freezer: { unopened: fs(1, 2, 'month', 'Sausage, raw : congélateur 1 à 2 mois') },
    } },
  { id: 'cooked-sausage', label: 'Saucisses cuites', aliases: ['saucisse de strasbourg', 'saucisse de francfort', 'saucisse cuite', 'knack', 'hot dog'],
    places: {
      fridge: { unopened: fs(2, 2, 'week', 'Hot dogs, unopened package : réfrigérateur 2 semaines'), opened: ansesOpened },
      freezer: { unopened: fs(1, 2, 'month', 'Hot dogs : congélateur 1 à 2 mois') },
    } },
  { id: 'bacon', label: 'Lardons et poitrine fumée', aliases: ['lardon', 'poitrine fumee', 'bacon'],
    qualifiers: BACON,
    places: {
      fridge: { unopened: fs(1, 1, 'week', 'Bacon : réfrigérateur 1 semaine'), opened: ansesOpened },
      freezer: { unopened: fs(1, 1, 'month', 'Bacon : congélateur 1 mois') },
    } },
  { id: 'dry-ham', label: 'Jambon cru', aliases: ['jambon cru', 'jambon sec', 'jambon de bayonne', 'jambon de parme', 'jambon serrano', 'jambon de pays',
    'prosciutto', 'serrano'],
    places: {
      // Opened: the ANSES rule, as for cooked ham (decided 2026-12-01: sliced packs say a few days once opened).
      fridge: { unopened: fs(2, 3, 'month', 'Prosciutto, Parma or Serrano ham, dry, cut : réfrigérateur 2 à 3 mois'), opened: ansesOpened },
      freezer: { unopened: fs(1, 1, 'month', 'Prosciutto, Parma or Serrano ham : congélateur 1 mois') },
    } },
  // « Blanc de poulet » is sold raw as well as cooked and sliced: not an alias (review 2026-12-01).
  { id: 'cooked-ham', label: 'Jambon cuit', aliases: ['jambon', 'jambon blanc', 'jambon cuit', 'jambon de paris'], excludes: /\b(beurre|cru|crue|sec)\b/,
    places: {
      fridge: { unopened: fs(2, 2, 'week', 'Luncheon meat, unopened package : réfrigérateur 2 semaines'), opened: ansesOpened },
      freezer: { unopened: fs(1, 2, 'month', 'Luncheon meat : congélateur 1 à 2 mois') },
    } },
  { id: 'beef-pork', qualifiers: RAW, label: 'Viande crue (bœuf, veau, agneau, porc)', aliases: ['boeuf', 'veau', 'agneau', 'porc', 'steak', 'entrecote', 'faux filet', 'bavette',
    'rumsteck', 'cote de boeuf', 'cote de porc', 'cotelette', 'roti de boeuf', 'roti de porc', 'roti de veau', 'escalope de veau', 'filet mignon', 'gigot'],
    excludes: /\b(cuit|cuite|hache|hachee|bouillon|fond|vegetal|vegetale|soja)\b/,
    places: {
      fridge: { unopened: fs(3, 5, 'day', 'Fresh beef, veal, lamb, and pork (steaks, chops, roasts) : réfrigérateur 3 à 5 jours') },
      freezer: { unopened: fs(4, 12, 'month', 'Fresh beef, veal, lamb, and pork : congélateur 4 à 12 mois') },
    } },
  { id: 'poultry', qualifiers: RAW, label: 'Volaille crue', aliases: ['poulet', 'dinde', 'filet de poulet', 'escalope de poulet', 'cuisse de poulet', 'aile de poulet',
    'pilon de poulet', 'escalope de dinde', 'filet de dinde'], excludes: /\b(cuit|cuite|roti|nugget|nuggets|pane|panee|bouillon)\b/,
    places: {
      fridge: { unopened: fs(1, 2, 'day', 'Fresh poultry, chicken or turkey : réfrigérateur 1 à 2 jours') },
      freezer: { unopened: fs(9, 12, 'month', 'Fresh poultry : congélateur 9 mois (morceaux) à 1 an (entière)') },
    } },
  { id: 'fatty-fish', qualifiers: RAW, label: 'Poisson gras cru', aliases: ['saumon', 'pave de saumon', 'filet de saumon', 'thon', 'maquereau', 'filet de maquereau', 'sardine',
    'truite', 'hareng'], excludes: /\b(cuit|cuite|marine|huile)\b/,
    places: {
      fridge: { unopened: fs(1, 3, 'day', 'Fin fish, fatty fish (salmon, tuna, mackerel…) : réfrigérateur 1 à 3 jours') },
      freezer: { unopened: fs(2, 3, 'month', 'Fin fish, fatty fish : congélateur 2 à 3 mois') },
    } },
  { id: 'lean-fish', qualifiers: RAW, label: 'Poisson maigre cru (cabillaud, sole…)', aliases: ['cabillaud', 'dos de cabillaud', 'filet de cabillaud', 'sole', 'eglefin',
    'fletan', 'limande'], excludes: /\b(cuit|cuite|pane|panee)\b/,
    places: {
      fridge: { unopened: fs(1, 3, 'day', 'Fin fish : réfrigérateur 1 à 3 jours') },
      freezer: { unopened: fs(6, 8, 'month', 'Lean fish (cod, flounder, haddock, halibut, sole) : congélateur 6 à 8 mois') },
    } },
  { id: 'pollock', qualifiers: RAW, label: 'Lieu et colin crus', aliases: ['lieu', 'filet de lieu', 'colin', 'filet de colin'], excludes: /\b(cuit|cuite|pane|panee)\b/,
    places: {
      fridge: { unopened: fs(1, 3, 'day', 'Fin fish : réfrigérateur 1 à 3 jours') },
      freezer: { unopened: fs(4, 8, 'month', 'Lean fish (pollock, ocean perch, rockfish) : congélateur 4 à 8 mois') },
    } },
  { id: 'raw-shrimp', qualifiers: RAW, label: 'Crevettes crues', aliases: ['gambas', 'crevette crue'],
    places: {
      fridge: { unopened: fs(3, 5, 'day', 'Shellfish, shrimp : réfrigérateur 3 à 5 jours') },
      freezer: { unopened: fs(6, 18, 'month', 'Shellfish, shrimp : congélateur 6 à 18 mois') },
    } },

  // Leftovers and soups: the French rule (3 days) in the fridge; FoodSafety.gov for the freezer.
  { id: 'soup', label: 'Soupe', aliases: ['soupe', 'potage', 'veloute'], excludes: /\b(brique|instantanee?|sachet)\b/,
    places: {
      fridge: { unopened: spfLeftovers, opened: spfLeftovers },
      freezer: { unopened: fs(2, 3, 'month', 'Soups and stews : congélateur 2 à 3 mois') },
    } },
  // Home leftovers only: a dish bought ready (« Plat cuisiné … ») keeps the date of its pack.
  { id: 'leftovers', label: 'Restes faits maison', aliases: ['reste', 'plat maison'],
    places: {
      fridge: { unopened: spfLeftovers, opened: spfLeftovers },
      freezer: { unopened: fs(2, 6, 'month', 'Leftovers, cooked meat or poultry : congélateur 2 à 6 mois') },
    } },

  // Bread (FoodKeeper « Commercial bread products »): packaged bread only, not a fresh baguette.
  { id: 'packaged-bread', label: 'Pain de mie et pains emballés', aliases: ['pain de mie', 'pain burger', 'pain a hamburger', 'pain pour hot dog'],
    places: {
      pantry: { unopened: fk(14, 18, 'day', 'n° 195 Commercial bread products : placard 14 à 18 jours depuis l’achat') },
      freezer: { unopened: fk(3, 5, 'month', 'n° 195 Commercial bread products : congélateur 3 à 5 mois') },
    } },

  // Fresh produce (FoodKeeper; « depuis l'achat »).
  { id: 'potato', label: 'Pommes de terre', aliases: ['pomme de terre', 'patate'], excludes: /\b(douce|puree|frite|frites|gratin)\b/,
    places: {
      pantry: { unopened: fk(1, 2, 'month', 'n° 297 Potatoes : placard 1 à 2 mois depuis l’achat') },
      fridge: { unopened: fk(1, 2, 'week', 'n° 297 Potatoes : réfrigérateur 1 à 2 semaines depuis l’achat') },
    } },
  { id: 'apple', label: 'Pommes', aliases: ['pomme'],
    places: {
      pantry: { unopened: fk(3, 3, 'week', 'n° 248 Apples : placard 3 semaines depuis l’achat') },
      fridge: { unopened: fk(4, 6, 'week', 'n° 248 Apples : réfrigérateur 4 à 6 semaines depuis l’achat') },
      freezer: { unopened: fk(8, 8, 'month', 'n° 248 Apples : congélateur 8 mois') },
    } },
  { id: 'citrus', label: 'Agrumes', aliases: ['citron', 'citron vert', 'orange', 'clementine', 'mandarine', 'pamplemousse'], excludes: /\b(confit|zeste)\b/,
    places: {
      pantry: { unopened: fk(10, 10, 'day', 'n° 256 Citrus fruit : placard 10 jours depuis l’achat') },
      fridge: { unopened: fk(10, 21, 'day', 'n° 256 Citrus fruit : réfrigérateur 10 à 21 jours depuis l’achat') },
    } },
  { id: 'berries', label: 'Fraises, framboises, cerises', aliases: ['fraise', 'framboise', 'cerise'],
    places: {
      fridge: { unopened: fk(2, 3, 'day', 'n° 481-483 Strawberries, raspberries, cherries : réfrigérateur 2 à 3 jours depuis l’achat') },
      freezer: { unopened: fk(8, 12, 'month', 'n° 481-483 : congélateur 8 à 12 mois') },
    } },
  { id: 'grapes', label: 'Raisin', aliases: ['raisin'], excludes: /\bsecs?\b/,
    places: {
      pantry: { unopened: fk(1, 1, 'day', 'n° 261 Grapes : placard 1 jour depuis l’achat') },
      fridge: { unopened: fk(1, 1, 'week', 'n° 261 Grapes : réfrigérateur 1 semaine depuis l’achat') },
      freezer: { unopened: fk(1, 1, 'month', 'n° 261 Grapes : congélateur 1 mois') },
    } },
  { id: 'carrot', label: 'Carottes et panais', aliases: ['carotte', 'panais'], excludes: /\brapees?\b/,
    places: {
      fridge: { unopened: fk(2, 3, 'week', 'n° 279 Carrots, parsnips : réfrigérateur 2 à 3 semaines depuis l’achat') },
      freezer: { unopened: fk(10, 12, 'month', 'n° 279 Carrots, parsnips : congélateur 10 à 12 mois') },
    } },
  { id: 'leafy-greens', label: 'Salade et épinards frais', aliases: ['salade', 'laitue', 'batavia', 'feuille de chene', 'mache', 'epinard', 'roquette'],
    excludes: /\b(compose|composee|piemontaise|nicoise|sachet|cesar)\b/,
    places: { fridge: { unopened: fk(3, 7, 'day', 'n° 291 Lettuce (leaf), spinach : réfrigérateur 3 à 7 jours depuis l’achat') } } },
  { id: 'mushroom', label: 'Champignons frais', aliases: ['champignon', 'champignon de paris'],
    places: {
      fridge: { unopened: fk(3, 7, 'day', 'n° 292 Mushrooms : réfrigérateur 3 à 7 jours depuis l’achat') },
      freezer: { unopened: fk(10, 12, 'month', 'n° 292 Mushrooms : congélateur 10 à 12 mois') },
    } },
  { id: 'brassica', label: 'Brocoli et chou-fleur', aliases: ['brocoli', 'chou fleur'],
    places: {
      fridge: { unopened: fk(3, 5, 'day', 'n° 276 et 280 Broccoli, cauliflower : réfrigérateur 3 à 5 jours depuis l’achat') },
      freezer: { unopened: fk(10, 12, 'month', 'n° 276 et 280 : congélateur 10 à 12 mois') },
    } },
  { id: 'zucchini', label: 'Courgettes', aliases: ['courgette'],
    places: {
      pantry: { unopened: fk(1, 5, 'day', 'n° 302 Summer squash, zucchini : placard 1 à 5 jours depuis l’achat') },
      fridge: { unopened: fk(4, 5, 'day', 'n° 302 Summer squash, zucchini : réfrigérateur 4 à 5 jours depuis l’achat') },
      freezer: { unopened: fk(10, 12, 'month', 'n° 302 : congélateur 10 à 12 mois') },
    } },
  { id: 'pepper', label: 'Poivrons', aliases: ['poivron'],
    places: {
      fridge: { unopened: fk(4, 14, 'day', 'n° 296 Peppers : réfrigérateur 4 à 14 jours depuis l’achat') },
      freezer: { unopened: fk(6, 8, 'month', 'n° 296 Peppers : congélateur 6 à 8 mois') },
    } },
  { id: 'cucumber', label: 'Concombre', aliases: ['concombre'],
    places: { fridge: { unopened: fk(4, 6, 'day', 'n° 283 Cucumbers : réfrigérateur 4 à 6 jours depuis l’achat') } } },
  { id: 'leek', label: 'Poireaux', aliases: ['poireau'],
    places: {
      fridge: { unopened: fk(1, 2, 'week', 'n° 289 Leeks : réfrigérateur 1 à 2 semaines depuis l’achat') },
      freezer: { unopened: fk(10, 12, 'month', 'n° 289 Leeks : congélateur 10 à 12 mois') },
    } },
  { id: 'onion', label: 'Oignons', aliases: ['oignon', 'oignon jaune', 'oignon rouge', 'oignon blanc'], excludes: /\b(nouveau|nouveaux|vert|verts|frit|frits|confit)\b/,
    places: {
      pantry: { unopened: fk(1, 1, 'month', 'n° 294 Onions (yellow, white, red) : placard 1 mois depuis l’achat') },
      fridge: { unopened: fk(2, 2, 'month', 'n° 294 Onions : réfrigérateur 2 mois depuis l’achat') },
    } },
  { id: 'garlic', label: 'Ail', aliases: ['ail'], excludes: /\b(semoule|granule|confit|ours)\b/,
    places: {
      pantry: { unopened: fk(1, 1, 'month', 'n° 285 Garlic : placard 1 mois depuis l’achat') },
      fridge: { unopened: fk(3, 14, 'day', 'n° 285 Garlic : réfrigérateur 3 à 14 jours depuis l’achat') },
    } },
];

/** The entry of a product, by its name; none when the name is ambiguous, transformed or not covered. */
export function conservationEntryFor(name: string | null | undefined): ConservationEntry | null {
  if (!name?.trim()) return null;
  const words = ingredientNameTokens(name), singular = words.join(' ');
  if (!words.length || TRANSFORMED.test(singular)) return null;
  const matches = (entry: ConservationEntry, alias: string) => {
    if (!entry.qualifiers) return ingredientMatchRank(alias, name) > 0;
    const head = ingredientNameTokens(alias);
    return head.every((word, index) => words[index] === word)
      && words.slice(head.length).every(word => /^\d+$/.test(word) || entry.qualifiers!.includes(word));
  };
  return CONSERVATION_ENTRIES.find(entry => !entry.excludes?.test(singular) && entry.aliases.some(alias => matches(entry, alias))) ?? null;
}
