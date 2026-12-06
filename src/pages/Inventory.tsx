import KitchenPageHeader from '@/components/layout/KitchenPageHeader';
import { useCallback, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Package, Plus, LayoutGrid, List, Camera, ClipboardCheck } from 'lucide-react';
import { APP_LOCALE, calendarDate, conservationHint, type ConservationHint } from '@smart/shared';
import { useInventory, type InventoryItem } from '@/hooks/useInventory';
import { useShoppingList } from '@/hooks/useShoppingList';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import { useRoutinePreferences } from '@/hooks/useRoutinePreferences';
import { useOwnedValue, removeOwnedValue } from '@/lib/ownedStorage';
import { undoStockCommand } from '@/services/stockCommands';
import { describeShoppingChanges } from '@/lib/shoppingChanges';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import ProduceReviewPanel from '@/components/inventory/ProduceReviewPanel';
import QuickStockCorrection from '@/components/inventory/QuickStockCorrection';
import QuickStockDialog from '@/components/inventory/QuickStockDialog';
import RoutineDiscardDialog from '@/components/inventory/RoutineDiscardDialog';
import ProductSheet from '@/components/inventory/ProductSheet';
import AddToShoppingDialog from '@/components/inventory/AddToShoppingDialog';
import StockRow from '@/components/inventory/StockRow';
import StockSelectionBar from '@/components/inventory/StockSelectionBar';
import BulkStockDialog, { type BulkAction, type BulkChange } from '@/components/inventory/BulkStockDialog';
import RemoveLotDialog from '@/components/inventory/RemoveLotDialog';
import { shortDay } from '@/lib/conservationText';
import { useStockSteps } from '@/hooks/useStockSteps';
import { useProductPhotos } from '@/hooks/useProductPhotos';
import { DiscardDraftSchema,prepareDiscard,type DiscardDraft } from '@/services/stockDiscard';
import { inZone, zoneFilterValue, zoneOptions } from '@/lib/stockZones';
import { DEFAULT_STOCK_SORT, STOCK_SORTS, groupByLocation, isStockSort, isUseSoon, sortLots, type StockSort } from '@/lib/stockOrder';
import { lotLocationKind } from '@/lib/stockConservation';
import { useStorageLocations } from '@/hooks/useStorageLocations';
import { useConservationSettings } from '@/hooks/useConservationSettings';
import { hasReviewInProgress } from '@/lib/inventoryReview';
const AddProductDialog = lazy(() => import('@/components/inventory/AddProductDialog'));

interface CategoryDef {
  key: string;
  label: string;
  icon: string;
  matchers: string[]; // substrings (lowercase, accentless tolerated)
}

const CATEGORY_DEFS: readonly CategoryDef[] = [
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

function categorizeProduct(rawCategory?: string | null, productName?: string | null): string {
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

/** Kept per account; `sort` and `grouped` (V11-05 E5) may be missing from a filter an older version kept. */
type UndoKind = 'stock'|'shopping'|'bulk'|'waste'|'open'|'remove';
const UNDO_TEXT: Record<UndoKind,{ action:string; done:string }> = {
  stock:{ action:'Annuler cette correction',done:'Correction annulée.' },
  shopping:{ action:'Annuler l’ajout aux courses',done:'Ajout aux courses annulé.' },
  bulk:{ action:'Annuler ces modifications',done:'Modifications annulées.' },
  // V11-05 E8: a loss is undone with its stock.
  waste:{ action:'Annuler cette perte',done:'Perte annulée : le stock est rétabli.' },
  // V11-05 E4: a day of opening, set or cleared, is undone with its command.
  open:{ action:'Annuler la date d’ouverture',done:'Date d’ouverture rétablie.' },
  // Stock fix 2026-12-06: a lot removed comes back whole.
  remove:{ action:'Annuler la suppression',done:'Lot remis dans le stock.' },
};
interface Filters { search:string; category:string; zone:string; status:string; sort?:StockSort; grouped?:boolean }
export default function Inventory() {
  const user = useAuthenticatedUser(), [params] = useSearchParams();
  const now = useCalendarNow();
  // notify:false — a refused add is said in the dialog, not again in a toast.
  const stock = useInventory(), { addToShoppingList, shoppingList = [], loading:shoppingLoading, error:shoppingError } = useShoppingList({ notify:false }), preferences = useRoutinePreferences();
  // V11-05 E7: « Ajouter aux courses » asks the amount, the restock's deficit proposed.
  const [shoppingFor,setShoppingFor] = useState<InventoryItem|null>(null);
  const [filters,setFilters,storageError] = useOwnedValue<Filters>(user.id,'stock-filters',{ search:'',category:'all',zone:'all',status:'available',sort:DEFAULT_STOCK_SORT,grouped:false });
  const sort = isStockSort(filters.sort) ? filters.sort : DEFAULT_STOCK_SORT, grouped = filters.grouped===true;
  const [localView,setLocalView] = useOwnedValue<'list'|'grid'|null>(user.id,'stock-view',null);
  const view = localView ?? preferences.data?.stock_view ?? 'list';
  const [editing,setEditing] = useState<InventoryItem|null>(null), [quickOpen,setQuickOpen] = useState(false), [manualOpen,setManualOpen] = useState(false), [scannerOpen,setScannerOpen] = useState(false);
  const [message,setMessage] = useState(''), [actionError,setActionError] = useState<string|null>(null), [lastCommand,setLastCommand] = useState<string|null>(null);
  const [undoing,setUndoing] = useState(false), [lastKind,setLastKind] = useState<UndoKind>('stock');
  /** The last confirmed command the status line can undo: a correction, a bulk edit or an add to the list. */
  const remember = (id:string,kind:UndoKind='stock') => { setLastCommand(id); setLastKind(kind); };
  // V11-05 E5: the selection mode and its bulk edit, on the lots shown.
  const [selecting,setSelecting] = useState(false), [selected,setSelected] = useState<ReadonlySet<string>>(new Set()), [bulk,setBulk] = useState<{ action:BulkAction; ids:string[] }|null>(null);
  const [discardOpen,setDiscardOpen] = useState(false), [removing,setRemoving] = useState<InventoryItem|null>(null);
  /** The lot of the last confirmation was removed: the status line, not its menu, takes the focus. */
  const removedRef = useRef(false);
  const [sheet,setSheet] = useState<InventoryItem|null>(null);
  const photos = useProductPhotos(stock.inventory.map(item => item.product_id));
  // V11-05 E4 (D1, D2): the conservation marker of each lot without a date, an estimation; it orders
  // « À utiliser en premier » and fills « À utiliser bientôt », never written as a date. A marker from the
  // day a lot was added (before E4, « si non ouvert ») is shown only: its start is uncertain (review 2026-12-01).
  const { custom } = useStorageLocations(), conservation = useConservationSettings();
  const hints = useMemo(() => {
    const found = new Map<string, ConservationHint>();
    if (!conservation.ready) return found;
    for (const item of stock.inventory) {
      if (!(item.quantity > 0)) continue;
      const hint = conservationHint(item, { locationKind: lotLocationKind(item.location, custom), settings: conservation.settings.get(item.product_id) });
      if (hint) found.set(item.id, hint);
    }
    return found;
  }, [stock.inventory, custom, conservation.ready, conservation.settings]);
  const estimate = useCallback((item:InventoryItem) => { const hint = hints.get(item.id); return hint && hint.start.kind !== 'added' ? hint.from : null; },[hints]);
  const [discardRaw,,discardStorageError] = useOwnedValue<DiscardDraft|null>(user.id,'stock-discard',null);
  const discardParsed = DiscardDraftSchema.safeParse(discardRaw);
  const discard = discardParsed.success && discardParsed.data.owner===user.id ? discardParsed.data : null;
  const fail = (failure:unknown) => setActionError(failure instanceof Error ? failure.message : 'Action non confirmée.');
  const updateFilters = (patch:Partial<Filters>) => { try { setFilters({ ...filters,...patch }); } catch (failure) { fail(failure); } };
  const rows = useMemo(() => sortLots(stock.inventory.filter(item => {
    const name = item.product?.name ?? 'Produit';
    return (!filters.search || `${name} ${item.location ?? ''}`.toLocaleLowerCase(APP_LOCALE).includes(filters.search.toLocaleLowerCase(APP_LOCALE)))
      && (filters.category === 'all' || categorizeProduct(item.product?.category,name) === filters.category)
      && inZone(item.location,filters.zone)
      && (filters.status !== 'available' || item.quantity>0)
      && (filters.status !== 'soon' || isUseSoon(item,now,estimate(item)))
      && (filters.status !== 'empty' || item.quantity===0);
  }),sort,now,estimate),[stock.inventory,filters,now,sort,estimate]);
  const categoryChips = CATEGORY_DEFS.filter(category => stock.inventory.some(item => categorizeProduct(item.product?.category,item.product?.name)===category.key));
  const save = async (id:string,updates:Partial<InventoryItem>) => {
    const result = await stock.updateInventoryItem(id,updates);
    setMessage('Correction confirmée. Le stock est à jour.'); setActionError(null); remember(result.command_id);
    removeOwnedValue(user.id,`correction:${id}`);
  };
  /** The product of the lot, by its id; a refusal is shown in the dialog. */
  const shopping = async (item:InventoryItem,values:{ quantity:number; unit:string }) => {
    const result = await addToShoppingList({ productName:item.product?.name ?? 'Produit',productId:item.product_id,quantity:values.quantity,unit:values.unit,category:'' },'stock_row');
    remember(result.command_id,'shopping'); setActionError(null); setMessage(describeShoppingChanges(result.shopping_changes));
  };
  const availableLots=stock.inventory.filter(item=>item.quantity>0).length;
  // V11-05 E8: a review kept on this device is offered to resume; otherwise, one can start.
  const reviewing = hasReviewInProgress(user.id);
  // V11-05 E5: quick steps leave together after a pause, one lot at a time (useStockSteps).
  const steps = useStockSteps({
    save: (id, quantity, version) => stock.updateInventoryItem(id, { quantity }, { expectedVersion:version, reportError:false }),
    refetch: () => stock.refetchInventory(),
    onConfirmed: commandId => { setMessage('Correction confirmée. Le stock est à jour.'); setActionError(null); remember(commandId); },
    onRefused: setActionError,
  });
  // Review 2026-11-30: steps waiting on a lot are written before any other write of the stock, which they
  // would otherwise overwrite; the other write then starts from the lot as it now is.
  const inventoryRef = useRef(stock.inventory);
  inventoryRef.current = stock.inventory;
  const fresh = (item:InventoryItem) => inventoryRef.current.find(row => row.id===item.id) ?? item;
  const afterSteps = (action:() => void) => { void steps.flush().then(action); };
  const statusRef = useRef<HTMLDivElement>(null);
  /** One lot; its name is a level-3 heading under its location's heading when grouped. */
  const renderRow = (item:InventoryItem,heading:'h2'|'h3'='h2') => <StockRow key={item.id} item={item} now={now} heading={heading} hint={hints.get(item.id) ?? null}
    highlighted={params.get('product')===item.id} photoUrl={photos.get(item.product_id)} quantity={steps.shown(item)} pending={steps.isPending(item.id)}
    failed={steps.isFailed(item.id)} onRetry={() => steps.retry(item.id)}
    disabled={undoing} selecting={selecting} selected={selected.has(item.id)} onSelect={value => setSelected(current => { const next = new Set(current); if (value) next.add(item.id); else next.delete(item.id); return next; })}
    onMove={() => afterSteps(() => setBulk({ action:'move',ids:[item.id] }))} onEmpty={() => afterSteps(() => setBulk({ action:'empty',ids:[item.id] }))}
    onOpen={() => afterSteps(() => setBulk({ action:'open',ids:[item.id] }))} onRemove={() => afterSteps(() => { removedRef.current = false; setRemoving(fresh(item)); })}
    onStep={step => steps.step(item,step)} onEdit={() => afterSteps(() => setEditing(fresh(item)))} onSheet={() => setSheet(item)}
    onShopping={() => setShoppingFor(item)} onDiscard={() => afterSteps(() => { try { prepareDiscard(user.id,fresh(item));setDiscardOpen(true);setActionError(null); } catch (failure) { fail(failure); } })} />;
  const chosen = rows.filter(item => selected.has(item.id));
  /** The lots of the bulk edit being confirmed, in the order shown: the selection, or the one lot of a menu or a swipe. */
  const bulkLots = (bulk?.ids ?? []).flatMap(id => stock.inventory.filter(item => item.id===id));
  const endSelection = () => { setSelecting(false); setSelected(new Set()); setBulk(null); };
  const lotsText = (count:number) => `${count} ${count>1 ? 'lots' : 'lot'}`;
  /** One adjust_inventory for the chosen lots; a lot changed meanwhile refuses it all, then the stock is read again. */
  const confirmBulk = async (lots:InventoryItem[],change:BulkChange) => {
    if (!bulk) return;
    const count = lots.length;
    try {
      // On the versions read when the confirmation opened: a lot changed since refuses the whole command.
      const result = await stock.adjustLots(lots.map(item => ({ id:item.id,expected_version:item.stock_version ?? 0,
        ...(bulk.action==='move' ? { location:change.location ?? null } : bulk.action==='open' ? { opened_at:change.opened_at ?? null } : { quantity:0 }) })));
      setMessage(bulk.action==='move' ? `${lotsText(count)} ${count>1 ? 'déplacés' : 'déplacé'} ${change.location ? `vers ${change.location}` : 'hors de tout emplacement'}.`
        : bulk.action==='open' ? (change.opened_at ? `${lotsText(count)} ${count>1 ? 'marqués ouverts' : 'marqué ouvert'} le ${shortDay(change.opened_at,now)}.` : 'Lot noté pas encore ouvert.')
        : `${lotsText(count)} ${count>1 ? 'marqués épuisés' : 'marqué épuisé'}.`);
      setActionError(null); remember(result.command_id,bulk.action==='open' ? 'open' : 'bulk'); endSelection();
      // The bar and the dialog are gone: the focus goes to the outcome and its undo.
      setTimeout(() => statusRef.current?.focus(), 0);
    } catch (failure) {
      if ((failure as { code?:string } | null)?.code !== 'CONFLICT') throw failure;
      await stock.refetchInventory().catch(() => undefined);
      throw new Error('Un des lots a changé : vérifie la sélection et confirme de nouveau.');
    }
  };
  /** Stock fix 2026-12-06: one lot removed on the version read; a lot changed or gone since is read again, never removed unseen. */
  const confirmRemove = async (lot:InventoryItem) => {
    try {
      const result = await stock.removeInventoryItem(lot.id,lot.stock_version ?? 0);
      removedRef.current = true;
      setMessage(`Lot supprimé du stock : ${lot.product?.name ?? 'produit'}.`); setActionError(null); remember(result.command_id,'remove'); setRemoving(null);
      removeOwnedValue(user.id,`correction:${lot.id}`);
      setTimeout(() => statusRef.current?.focus(), 0);
    } catch (failure) {
      const code = (failure as { code?:string } | null)?.code;
      if (code !== 'CONFLICT' && code !== 'ITEM_NOT_FOUND') throw failure;
      await stock.refetchInventory().catch(() => undefined);
      setRemoving(null);
      setActionError(code==='CONFLICT' ? 'Ce lot a changé entre-temps : vérifie-le avant de le supprimer.' : 'Ce lot n’est plus dans ton stock.');
    }
  };
  const listClass = view==='grid' ? 'kitchen-stock-grid' : 'kitchen-stock-list';
  return <div className={`culinary-page kitchen-page kitchen-stock-page${selecting ? ' is-selecting' : ''}`}>
    <KitchenPageHeader title="Mon stock" description={stock.loading ? 'Chargement du stock…' : stock.error ? 'Le stock doit être relu. Les dernières informations restent consultables.' : <>{availableLots} {availableLots>1 ? 'lots disponibles':'lot disponible'} · Garde un œil sur ce qu’il reste, cuisine ce qui arrive à date.</>} actions={<>{!reviewing && <Button className="min-h-11" variant="outline" asChild><Link to="/pantry/inventory/review"><ClipboardCheck className="h-4 w-4" aria-hidden="true"/>Faire l’inventaire</Link></Button>}<Button className="min-h-11" onClick={()=>setQuickOpen(true)}><Plus className="h-4 w-4" aria-hidden="true"/>Ajouter</Button></>}/>
    <label className="kitchen-search">Rechercher un ingrédient<Input className="h-11" type="search" placeholder="Nom ou zone…" value={filters.search} onChange={e => updateFilters({ search:e.target.value })} /></label>
    <div className="kitchen-stock-tools"><div className="flex flex-wrap items-center gap-2" role="group" aria-label="État du stock">{[['available','Disponibles'],['soon','À utiliser bientôt'],['empty','Épuisés'],['all','Tous']].map(([status,label]) => <Button key={status} className="min-h-11" variant={filters.status===status ? 'default' : 'outline'} aria-pressed={filters.status===status} onClick={() => updateFilters({ status })}>{label}</Button>)}</div>
<div className="flex flex-wrap justify-end gap-1" role="group" aria-label="Présentation du stock">{(['list','grid'] as const).map(mode => <Button key={mode} className="min-h-11" variant={view===mode ? 'secondary' : 'ghost'} aria-pressed={view===mode} onClick={() => { try { setLocalView(mode); void preferences.update({ stock_view:mode }).then(() => setLocalView(null)).catch(fail); } catch (failure) { fail(failure); } }}>{mode==='list' ? <List className="h-4 w-4 mr-2" aria-hidden="true" /> : <LayoutGrid className="h-4 w-4 mr-2" aria-hidden="true" />}{mode==='list' ? 'Liste' : 'Cartes'}</Button>)}<Button className="min-h-11" variant={selecting ? 'secondary' : 'ghost'} aria-pressed={selecting} disabled={!rows.length && !selecting} onClick={() => selecting ? endSelection() : setSelecting(true)}>Sélectionner</Button></div>
</div>
    <details className="kitchen-stock-refine"><summary className="min-h-11 cursor-pointer text-sm">Filtrer et présenter le stock{filters.category!=='all' || filters.zone!=='all' || filters.status!=='available' ? ' · filtres actifs' : ''}</summary><div className="space-y-3 pt-2">
    <div className="flex flex-wrap gap-2"><label className="text-sm flex-1 min-w-[140px]">Catégorie<select className="culinary-select" value={filters.category} onChange={e => updateFilters({ category:e.target.value })}><option value="all">Toutes</option>{categoryChips.map(category => <option key={category.key} value={category.key}>{category.label}</option>)}</select></label><label className="text-sm flex-1 min-w-[140px]">Zone<select className="culinary-select" value={zoneFilterValue(filters.zone)} onChange={e => updateFilters({ zone:e.target.value })}><option value="all">Toutes les zones</option>{zoneOptions(stock.inventory.map(item => item.location),filters.zone).map(zone => <option key={zone.key} value={zone.key}>{zone.label}</option>)}</select></label></div>
    <div className="flex flex-wrap items-end gap-2"><label className="text-sm flex-1 min-w-[140px]">Trier par<select className="culinary-select" value={sort} onChange={e => updateFilters({ sort:e.target.value as StockSort })}>{STOCK_SORTS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label className="min-h-11 flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={grouped} onChange={e => updateFilters({ grouped:e.target.checked })} />Regrouper par emplacement</label></div>
            <div className="flex flex-wrap gap-2"><Button className="min-h-11" variant="outline" onClick={() => setManualOpen(true)}>Fiche produit</Button><Button className="min-h-11" variant="outline" onClick={() => setScannerOpen(true)}><Camera className="h-4 w-4 mr-2" aria-hidden="true" />Scanner</Button><Button className="min-h-11" variant="ghost" asChild><Link to="/insights">Mes analyses</Link></Button></div>
    </div></details>
    {reviewing && <div role="status" className="rounded-lg border p-3 space-y-2"><p>Un inventaire est en cours sur cet appareil.</p><Button className="min-h-11" variant="outline" asChild><Link to="/pantry/inventory/review">Reprendre l’inventaire</Link></Button></div>}
    {discard && <div role="status" className="rounded-lg border p-3 space-y-2"><p>{discard.stock_confirmed ? 'Stock confirmé, déclaration de perte à reprendre' : 'Déclaration de perte à reprendre'} : {discard.product_name}.</p><Button className="min-h-11" variant="outline" onClick={()=>setDiscardOpen(true)}>Reprendre la déclaration de perte</Button></div>}
    {(discardStorageError || discardRaw && !discard) && <p role="alert">{discardStorageError || 'La déclaration de perte enregistrée doit être vérifiée.'}</p>}
    {(stock.error || actionError || storageError) && <div role="alert" className="rounded-lg border border-destructive p-3 space-y-2"><p>{actionError || storageError || 'Impossible de relire le stock. Réessaie.'}</p><Button className="min-h-11" variant="outline" onClick={() => void stock.refetch()}>Actualiser le stock</Button></div>}
    {message && <div ref={statusRef} tabIndex={-1} role="status" className="rounded-lg border p-3"><p>{message}</p>{lastCommand && <Button className="min-h-11" variant="outline" disabled={undoing || steps.hasPending} onClick={() => { const id=lastCommand; setUndoing(true); void undoStockCommand(id).then(() => { setLastCommand(current=>current===id ? null : current); setActionError(null); setMessage(UNDO_TEXT[lastKind].done); void stock.refetch(); }).catch(fail).finally(()=>setUndoing(false)); }}>{undoing ? 'Vérification de l’annulation…' : UNDO_TEXT[lastKind].action}</Button>}</div>}
    {!stock.loading&&!stock.error&&<ProduceReviewPanel key={user.id} items={stock.inventory} now={now} disabled={stock.isSyncing||undoing}
      onKeep={async item=>{await steps.flush();const result=await stock.updateInventoryItem(item.id,{});remember(result.command_id);setActionError(null);setMessage('Présence confirmée. Quantité et date de péremption inchangées.');}}
      onConsumed={async item=>{await steps.flush();const lot=fresh(item);const result=await stock.consumeItem(lot.id,lot.quantity);remember(result.command_id);setActionError(null);setMessage('Lot déclaré entièrement consommé.');}}
      onCorrect={setEditing} onDiscard={item=>{try{prepareDiscard(user.id,item,'other');setDiscardOpen(true);setActionError(null);}catch(failure){fail(failure);}}}/>}
    {selecting && <StockSelectionBar count={chosen.length} visible={rows.length} onSelectAll={() => setSelected(new Set(rows.map(item => item.id)))} onClear={() => setSelected(new Set())} onMove={() => afterSteps(() => setBulk({ action:'move',ids:chosen.map(item => item.id) }))} onEmpty={() => afterSteps(() => setBulk({ action:'empty',ids:chosen.map(item => item.id) }))} onOpen={() => afterSteps(() => setBulk({ action:'open',ids:chosen.map(item => item.id) }))} onDone={endSelection} />}
    {stock.loading ? <p role="status">Chargement du stock…</p> : stock.error && !rows.length ? null : !rows.length ? <Card><CardContent className="p-5 space-y-3"><Package aria-hidden="true" /><h2 className="font-semibold">{stock.inventory.length ? 'Aucun produit pour ces filtres' : 'Ton premier stock'}</h2><p>Ajoute tes ingrédients avec leur quantité. Les autres informations peuvent attendre.</p><Button className="min-h-11" onClick={() => stock.inventory.length ? updateFilters({ search:'',category:'all',zone:'all',status:'all' }) : setQuickOpen(true)}>{stock.inventory.length ? 'Voir tout le stock' : 'Ajouter quelques ingrédients'}</Button></CardContent></Card> : grouped ? <div className="space-y-5">{groupByLocation(rows).map((group,index) => <section key={group.key ?? 'none'} aria-labelledby={`stock-group-${index}`} className="space-y-2"><h2 id={`stock-group-${index}`} className="font-semibold">{group.label} · {group.lots.length} {group.lots.length>1 ? 'lots' : 'lot'}</h2><ul className={listClass} aria-label={`Ingrédients : ${group.label}`}>{group.lots.map(item => renderRow(item,'h3'))}</ul></section>)}</div> : <ul className={listClass} aria-label="Ingrédients en stock">
      {rows.map(item => renderRow(item))}
    </ul>}
    <QuickStockDialog open={quickOpen} onOpenChange={setQuickOpen} onSaved={() => { setMessage('Les ajouts confirmés sont dans le stock.'); void stock.refetch(); }} />
    {removing && <RemoveLotDialog key={removing.id} item={removing} onConfirm={confirmRemove} onOpenChange={value => { if (!value) setRemoving(null); }}
      onCloseAutoFocus={event => {
        // Opened from a menu that closed first: Radix has nothing to return to. Kept, or changed since: back to that lot's menu.
        if (removedRef.current) return;
        const menu = document.getElementById(`stock-${removing.id}`)?.querySelector<HTMLElement>('[aria-haspopup="menu"]');
        if (menu) { event.preventDefault(); menu.focus(); }
      }} />}
    {bulk && <BulkStockDialog key={bulk.action} action={bulk.action} lots={bulkLots} today={calendarDate(now) ?? ''} onConfirm={confirmBulk} onOpenChange={value => { if (!value) setBulk(null); }} />}
    {shoppingFor && <AddToShoppingDialog key={shoppingFor.id} item={shoppingFor} lots={stock.inventory} shoppingList={shoppingList}
      listState={shoppingLoading ? 'loading' : shoppingError && !shoppingList.length ? 'error' : 'ready'} open
      onOpenChange={value => { if (!value) setShoppingFor(null); }} onAdd={values => shopping(shoppingFor,values)} />}
    {sheet && <ProductSheet key={sheet.id} item={sheet} photoUrl={photos.get(sheet.product_id)} now={now} hint={hints.get(sheet.id) ?? null}
      onClose={() => setSheet(null)} onEditDate={() => { const lot=sheet; setSheet(null); afterSteps(() => setEditing(fresh(lot))); }} />}
    {editing && <QuickStockCorrection key={editing.id} item={editing} open onOpenChange={value => { if (!value) setEditing(null); }} onSave={save} />}
    {discardOpen && <RoutineDiscardDialog open onOpenChange={setDiscardOpen} onSaved={commandId=>{ setMessage('Perte enregistrée, stock mis à jour.');if (commandId) remember(commandId,'waste'); else setLastCommand(null);setActionError(null);void stock.refetch(); }} />}
    <Suspense fallback={<p role="status">Ouverture…</p>}>{manualOpen && <AddProductDialog open onOpenChange={setManualOpen} />}{scannerOpen && <AddProductDialog open startWithScanner onOpenChange={setScannerOpen} />}</Suspense>
  </div>;
}
