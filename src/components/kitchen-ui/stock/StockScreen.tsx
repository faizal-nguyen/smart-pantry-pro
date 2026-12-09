import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { ChevronDown, Plus, Search } from 'lucide-react';
import { APP_LOCALE, calendarDate, conservationHint, type ConservationHint } from '@smart/shared';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import { useConservationSettings } from '@/hooks/useConservationSettings';
import { useInventory, type InventoryItem } from '@/hooks/useInventory';
import { useProductPhotos } from '@/hooks/useProductPhotos';
import { useShoppingList } from '@/hooks/useShoppingList';
import { useStorageLocations } from '@/hooks/useStorageLocations';
import { hintLabel, openedLabel } from '@/lib/conservationText';
import { hasReviewInProgress } from '@/lib/inventoryReview';
import { useOwnedValue } from '@/lib/ownedStorage';
import { lotLocationKind } from '@/lib/stockConservation';
import { groupByLocation, isUseSoon, sortLots } from '@/lib/stockOrder';
import { stepsFor } from '@/lib/stockSteps';
import { inZone, zoneOptions } from '@/lib/stockZones';
import { DiscardDraftSchema, prepareDiscard } from '@/services/stockDiscard';
import { cn } from '@/lib/utils';
import AddToShoppingDialog from '@/components/inventory/AddToShoppingDialog';
import BulkStockDialog, { type BulkAction } from '@/components/inventory/BulkStockDialog';
import QuickStockCorrection from '@/components/inventory/QuickStockCorrection';
import QuickStockDialog from '@/components/inventory/QuickStockDialog';
import RemoveLotDialog from '@/components/inventory/RemoveLotDialog';
import RoutineDiscardDialog from '@/components/inventory/RoutineDiscardDialog';
import { Emoji } from '../Emoji';
import { LargeTitle } from '../LargeTitle';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { AddStockSheet } from './AddStockSheet';
import { LotSheet } from './LotSheet';
import { SelectionBar } from './SelectionBar';
import { StaleCheck } from './StaleCheck';
import { StockLotRow } from './StockLotRow';
import { emojiForProduct, lotFreshness, quickStep } from './stockLook';
import { useStockActions } from './useStockActions';

const AddProductDialog = lazy(() => import('@/components/inventory/AddProductDialog'));

const nameOf = (lot: InventoryItem) => lot.product?.name ?? 'Produit';
const unitOf = (lot: InventoryItem) => lot.unit ?? lot.product?.unit_type ?? '';

/**
 * Refonte 2026-12-08 — « Mon stock » de la nouvelle interface (prototype kitchen-ui). Une ligne par
 * lot, sans bouton : un glissement pour le geste rapide et « Fini », un appui pour la fiche. Ce qui
 * se périme d'abord remonte dans « À utiliser vite » ; le reste suit, par emplacement.
 */
export default function StockScreen() {
  const user = useAuthenticatedUser();
  const now = useCalendarNow();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const stock = useInventory();
  const { addToShoppingList, shoppingList = [], loading: shoppingLoading, error: shoppingError } = useShoppingList({ notify: false });
  const actions = useStockActions(stock, user.id, addToShoppingList);
  const photos = useProductPhotos(stock.inventory.map(lot => lot.product_id));
  const { custom } = useStorageLocations();
  const conservation = useConservationSettings();

  const [query, setQuery] = useState('');
  const [zone, setZone] = useState('all');
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [showEmpty, setShowEmpty] = useState(false);
  const [bulk, setBulk] = useState<{ action: BulkAction; lots: InventoryItem[]; fromSelection: boolean } | null>(null);
  // Sélection multiple : ranger après les courses, marquer ouverts, vider avant de partir.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [removing, setRemoving] = useState<InventoryItem | null>(null);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [shoppingFor, setShoppingFor] = useState<InventoryItem | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [formOpen, setFormOpen] = useState<'form' | 'scanner' | null>(null);

  // Le repère de conservation d'un lot sans date : une estimation, jamais écrite comme une date.
  const hints = useMemo(() => {
    const found = new Map<string, ConservationHint>();
    if (!conservation.ready) return found;
    for (const lot of actions.inventory) {
      if (!(lot.quantity > 0)) continue;
      const hint = conservationHint(lot, { locationKind: lotLocationKind(lot.location, custom), settings: conservation.settings.get(lot.product_id) });
      if (hint) found.set(lot.id, hint);
    }
    return found;
  }, [actions.inventory, custom, conservation.ready, conservation.settings]);
  const estimate = useCallback((lot: InventoryItem) => {
    const hint = hints.get(lot.id);
    return hint && hint.start.kind !== 'added' ? hint.from : null;
  }, [hints]);

  // Un lien vers un produit (depuis « À utiliser bientôt », par exemple) ouvre sa fiche, une fois.
  const linked = useRef<string | null>(null);
  useEffect(() => {
    const id = params.get('product');
    if (!id || linked.current === id || !stock.inventory.some(lot => lot.id === id)) return;
    linked.current = id;
    setSheetId(id);
  }, [params, stock.inventory]);

  const [discardRaw] = useOwnedValue<unknown>(user.id, 'stock-discard', null);
  const discardParsed = DiscardDraftSchema.safeParse(discardRaw);
  const discard = discardParsed.success && discardParsed.data.owner === user.id ? discardParsed.data : null;
  const reviewing = hasReviewInProgress(user.id);

  const matches = (lot: InventoryItem) =>
    (!query || `${nameOf(lot)} ${lot.location ?? ''}`.toLocaleLowerCase(APP_LOCALE).includes(query.trim().toLocaleLowerCase(APP_LOCALE)))
    && inZone(lot.location, zone);
  const available = actions.inventory.filter(lot => lot.quantity > 0);
  const zones = zoneOptions(available.map(lot => lot.location), zone);
  const shown = sortLots(available.filter(matches), 'use_first', now, estimate);
  const urgent = shown.filter(lot => isUseSoon(lot, now, estimate(lot)));
  const groups = groupByLocation(sortLots(shown.filter(lot => !isUseSoon(lot, now, estimate(lot))), 'name', now));
  const empties = actions.inventory.filter(lot => !(lot.quantity > 0) && matches(lot));
  const zoneCount = (key: string) => available.filter(lot => inZone(lot.location, key)).length;

  // Seule une annulation bloque l'écran : les autres écritures partent en file, l'écran les montre déjà faites.
  const busy = actions.undoing;
  const row = (lot: InventoryItem) => {
    const quantity = actions.steps.shown(lot);
    return (
      <StockLotRow
        key={lot.id}
        id={lot.id}
        name={nameOf(lot)}
        quantity={quantity}
        unit={unitOf(lot)}
        note={lot.opened_at ? 'entamé' : undefined}
        freshness={lotFreshness(lot, now, estimate(lot))}
        emoji={emojiForProduct(nameOf(lot), lot.product?.category)}
        photoUrl={photos.get(lot.product_id)}
        step={quickStep(quantity, unitOf(lot))}
        pending={actions.steps.isPending(lot.id)}
        failed={actions.steps.isFailed(lot.id)}
        disabled={busy || actions.isWriting(lot.id)}
        onStep={step => actions.steps.step(lot, step)}
        onFinish={() => actions.finish(lot)}
        onOpen={() => setSheetId(lot.id)}
        onRetry={() => actions.steps.retry(lot.id)}
        selecting={selecting}
        selected={selected.has(lot.id)}
        onToggle={() => setSelected(current => {
          const next = new Set(current);
          if (next.has(lot.id)) next.delete(lot.id); else next.add(lot.id);
          return next;
        })}
      />
    );
  };
  // Seuls les produits encore affichés comptent : un produit filtré ou parti n'est pas modifié sans être vu.
  const chosen = shown.filter(lot => selected.has(lot.id));
  const endSelection = () => { setSelecting(false); setSelected(new Set()); };
  const bulkOnSelection = (action: BulkAction) => {
    const ids = chosen.map(lot => lot.id);
    actions.afterSteps(() => {
      const lots = actions.freshLots(ids);
      if (lots.length) setBulk({ action, lots, fromSelection: true });
    });
  };

  const sheetLot = actions.inventory.find(lot => lot.id === sheetId) ?? null;
  // Un lot disparu (supprimé ailleurs) ferme sa fiche pour de bon : elle ne se rouvrira pas s'il revient.
  useEffect(() => {
    if (sheetId && !sheetLot && !stock.loading) setSheetId(null);
  }, [sheetId, sheetLot, stock.loading]);
  // La fiche garde son contenu pendant qu'elle se ferme.
  const shownLot = useRef<InventoryItem | null>(null);
  if (sheetLot) shownLot.current = sheetLot;
  const sheetShown = sheetLot ?? shownLot.current;
  /** Une action de la fiche ferme la fiche, envoie les gestes en attente, puis ouvre sa confirmation. */
  const fromSheet = (open: (lot: InventoryItem) => void) => () => {
    if (!sheetLot) return;
    const lot = sheetLot;
    setSheetId(null);
    actions.afterSteps(() => open(actions.fresh(lot)));
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn('mx-auto w-full max-w-[640px] font-kitchen text-ink', selecting ? 'pb-32' : 'pb-10')}>
        <LargeTitle
          title="Stock"
          kicker={stock.loading ? 'Chargement…' : (
            <>
              {/* Les chiffres animés défilent : VoiceOver lit la phrase écrite, pas leurs rouleaux. */}
              <span aria-hidden="true" className="inline-flex items-center gap-1"><AnimateNumber className="tabular-nums">{available.length}</AnimateNumber> {available.length > 1 ? 'produits à la maison' : 'produit à la maison'}</span>
              <span className="sr-only">{available.length} {available.length > 1 ? 'produits à la maison' : 'produit à la maison'}</span>
            </>
          )}
          trailing={selecting ? (
            <div className="mb-1 flex items-center gap-1">
              <button type="button" onClick={() => setSelected(new Set(shown.map(lot => lot.id)))}
                className="min-h-11 rounded-full px-3 text-k15 font-semibold text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ink">Tout</button>
              <Pressable onClick={endSelection} className="h-11 rounded-full bg-ink px-5 text-k15 font-semibold text-white">OK</Pressable>
            </div>
          ) : (
            <div className="mb-1 flex items-center gap-1">
              {available.length > 1 && (
                <button type="button" onClick={() => { setSheetId(null); setSelecting(true); }}
                  className="min-h-11 rounded-full px-3 text-k15 font-semibold text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ink">Sélectionner</button>
              )}
              <Pressable aria-label="Ajouter au stock" onClick={() => setAddOpen(true)} className="grid size-11 place-items-center rounded-full bg-ink text-white shadow-float">
                <Plus className="size-5" strokeWidth={2.8} aria-hidden="true" />
              </Pressable>
            </div>
          )}
        />

        <div className="px-4">
          <label className="relative block">
            <span className="sr-only">Rechercher un produit</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" strokeWidth={2.3} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Rechercher un produit"
              className="h-11 w-full rounded-[14px] bg-canvas pl-10 pr-3 text-k16 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/20"
            />
          </label>
          {zones.length > 1 && (
            <div role="group" aria-label="Emplacement" className="k-no-scrollbar -mx-4 mt-3 flex gap-1 overflow-x-auto px-4">
              {[{ key: 'all', label: 'Tout' }, ...zones].map(option => {
                const active = zone === option.key;
                return (
                  <button key={option.key} type="button" aria-pressed={active} onClick={() => setZone(option.key)}
                    className={cn('relative h-11 shrink-0 rounded-[12px] px-3.5 text-k14 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ink', active ? 'text-ink' : 'text-ink-3')}>
                    {active && <motion.span layoutId="stock-zone" transition={spring} className="absolute inset-0 rounded-[12px] bg-canvas" />}
                    <span className="relative">{option.label} <span className="tabular-nums opacity-70">{option.key === 'all' ? available.length : zoneCount(option.key)}</span></span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <Notices reviewing={reviewing} discardName={discard?.product_name} error={Boolean(stock.error)}
          onReview={() => navigate('/pantry/inventory/review')} onDiscard={() => setDiscardOpen(true)} onRetry={() => { void stock.refetch(); }} />

        {stock.loading ? <LoadingRows /> : (
          <>
            <AnimatePresence initial={false}>
              {urgent.length > 0 && (
                <motion.section key="urgent" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-labelledby="stock-urgent" className="mt-6 px-4">
                  <div className="rounded-[28px] bg-peach p-1.5">
                    <div className="flex items-center gap-2 px-3.5 pb-2 pt-2.5">
                      <Emoji name="sparkles" size={20} />
                      <h2 id="stock-urgent" className="text-k17 font-bold tracking-[-0.01em] text-ink">À utiliser vite</h2>
                      <span className="ml-auto text-k13 font-semibold text-peach-ink [@media(hover:hover)]:hidden">Glisse pour agir</span>
                    </div>
                    <ul className="overflow-hidden rounded-[22px] bg-white">
                      <AnimatePresence initial={false}>{urgent.map(row)}</AnimatePresence>
                    </ul>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>

            {!stock.error && !query && zone === 'all' && !selecting && (
              <StaleCheck items={actions.inventory} now={now} disabled={busy}
                onKeep={lot => actions.confirmPresence(lot)} onCheck={lot => setSheetId(lot.id)} />
            )}

            {groups.map(group => (
              <motion.section key={group.key ?? 'none'} layout aria-labelledby={`stock-group-${group.key ?? 'none'}`} className="mt-7 px-4">
                <h2 id={`stock-group-${group.key ?? 'none'}`} className="px-1 pb-2.5 text-k20 font-bold tracking-[-0.02em] text-ink">
                  {group.label}<span className="ml-2 text-k16 font-semibold tabular-nums text-ink-3">{group.lots.length}</span>
                </h2>
                <ul className="overflow-hidden rounded-[24px] bg-white shadow-card ring-1 ring-line">
                  <AnimatePresence initial={false}>{group.lots.map(row)}</AnimatePresence>
                </ul>
              </motion.section>
            ))}

            {empties.length > 0 && !selecting && (
              <section className="mt-7 px-4" aria-labelledby="stock-empty">
                <button type="button" aria-expanded={showEmpty} onClick={() => setShowEmpty(value => !value)}
                  className="flex min-h-11 w-full items-center gap-2 px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink">
                  <h2 id="stock-empty" className="text-k17 font-bold text-ink-2">Épuisés <span className="tabular-nums text-ink-3">{empties.length}</span></h2>
                  <ChevronDown className={cn('ml-auto size-5 text-ink-3 transition-transform', showEmpty && 'rotate-180')} aria-hidden="true" />
                </button>
                {showEmpty && <ul className="mt-2 overflow-hidden rounded-[24px] bg-white ring-1 ring-line">{empties.map(row)}</ul>}
              </section>
            )}

            {!stock.error && available.length === 0 && empties.length === 0 && (
              <EmptyState searching={Boolean(query) || zone !== 'all'} onScan={() => navigate('/shopping/ticket')} onAdd={() => setAddOpen(true)} />
            )}
          </>
        )}

        <LotSheet
          open={sheetLot !== null}
          lot={sheetShown}
          failed={sheetShown ? actions.steps.isFailed(sheetShown.id) : false}
          onRetry={() => { if (sheetShown) actions.steps.retry(sheetShown.id); }}
          name={sheetShown ? nameOf(sheetShown) : ''}
          quantity={sheetShown ? actions.steps.shown(sheetShown) : 0}
          unit={sheetShown ? unitOf(sheetShown) : ''}
          freshness={sheetShown ? lotFreshness(sheetShown, now, estimate(sheetShown)) : { state: 'unknown', label: '', estimated: false, days: null }}
          hintText={sheetShown && hints.get(sheetShown.id) ? hintLabel(hints.get(sheetShown.id)!, now) : undefined}
          openedText={sheetShown?.opened_at ? openedLabel(sheetShown.opened_at, now) : undefined}
          locationLabel={sheetShown?.location?.trim() ?? ''}
          emoji={sheetShown ? emojiForProduct(nameOf(sheetShown), sheetShown.product?.category) : 'package'}
          photoUrl={sheetShown ? photos.get(sheetShown.product_id) : undefined}
          steps={sheetShown ? stepsFor(actions.steps.shown(sheetShown), unitOf(sheetShown)) : []}
          now={now}
          disabled={busy || (sheetShown ? actions.isWriting(sheetShown.id) : false)}
          onClose={() => setSheetId(null)}
          onStep={step => { if (sheetShown) actions.steps.step(sheetShown, step); }}
          onFinish={() => { if (!sheetShown) return; const lot = sheetShown; setSheetId(null); actions.finish(lot); }}
          onSetDate={day => { if (sheetShown) actions.setDate(sheetShown, day); }}
          onMove={fromSheet(lot => setBulk({ action: 'move', lots: [lot], fromSelection: false }))}
          onOpened={fromSheet(lot => setBulk({ action: 'open', lots: [lot], fromSelection: false }))}
          onShopping={fromSheet(setShoppingFor)}
          onDiscard={fromSheet(lot => { try { prepareDiscard(user.id, lot); setDiscardOpen(true); } catch (failure) { actions.failed(failure); } })}
          onCorrect={fromSheet(setEditing)}
          onRemove={fromSheet(setRemoving)}
        />
        <AddStockSheet open={addOpen} onOpenChange={setAddOpen} reviewing={reviewing}
          onBarcode={() => setFormOpen('scanner')} onQuick={() => setQuickOpen(true)} onProductForm={() => setFormOpen('form')} />

        <QuickStockDialog open={quickOpen} onOpenChange={setQuickOpen} onSaved={() => { void stock.refetch(); }} />
        <SelectionBar open={selecting} count={chosen.length} disabled={busy} onAction={bulkOnSelection} />
        {bulk && <BulkStockDialog key={bulk.action} action={bulk.action} lots={bulk.lots} today={calendarDate(now) ?? ''}
          // Un refus de version relit le stock et ferme la confirmation ; la rouvrir repart sur la bonne version.
          onConfirm={async (lots, change) => {
            const done = await actions.confirmBulk(bulk.action, lots, change);
            setBulk(null);
            if (done && bulk.fromSelection) endSelection();
          }}
          onOpenChange={open => { if (!open) setBulk(null); }} />}
        {removing && <RemoveLotDialog key={removing.id} item={removing}
          onConfirm={async lot => { await actions.confirmRemove(lot); setRemoving(null); }}
          onOpenChange={open => { if (!open) setRemoving(null); }} />}
        {shoppingFor && <AddToShoppingDialog key={shoppingFor.id} item={shoppingFor} lots={stock.inventory} shoppingList={shoppingList}
          listState={shoppingLoading ? 'loading' : shoppingError && !shoppingList.length ? 'error' : 'ready'} open
          onOpenChange={open => { if (!open) setShoppingFor(null); }} onAdd={values => actions.addToShopping(shoppingFor, values)} />}
        {editing && <QuickStockCorrection key={editing.id} item={editing} open onOpenChange={open => { if (!open) setEditing(null); }} onSave={actions.saveCorrection} />}
        {discardOpen && <RoutineDiscardDialog open onOpenChange={setDiscardOpen} onSaved={commandId => actions.afterDiscard(commandId)} />}
        <Suspense fallback={null}>
          {formOpen && <AddProductDialog open startWithScanner={formOpen === 'scanner'} onOpenChange={open => { if (!open) setFormOpen(null); }} />}
        </Suspense>
      </div>
    </MotionConfig>
  );
}

function Notices({ reviewing, discardName, error, onReview, onDiscard, onRetry }:
  { reviewing: boolean; discardName?: string; error: boolean; onReview: () => void; onDiscard: () => void; onRetry: () => void }) {
  if (!reviewing && !discardName && !error) return null;
  const notice = 'flex min-h-12 w-full items-center gap-3 rounded-[18px] px-4 py-3 text-left text-k15 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ink';
  return (
    <div className="mt-4 space-y-2 px-4">
      {error && <button type="button" role="alert" onClick={onRetry} className={cn(notice, 'bg-rose text-rose-ink')}>Le stock n’a pas pu être relu. Toucher pour réessayer.</button>}
      {reviewing && <button type="button" onClick={onReview} className={cn(notice, 'bg-sky text-sky-ink')}><Emoji name="check" size={22} />Un inventaire est en cours : le reprendre</button>}
      {discardName && <button type="button" onClick={onDiscard} className={cn(notice, 'bg-amber text-amber-ink')}><Emoji name="receipt" size={22} />Perte à déclarer : {discardName}</button>}
    </div>
  );
}

function LoadingRows() {
  return (
    <div role="status" aria-label="Chargement du stock" className="mt-6 space-y-2 px-4">
      {[0, 1, 2, 3].map(index => <div key={index} className="h-[72px] animate-pulse rounded-[20px] bg-canvas" />)}
    </div>
  );
}

function EmptyState({ searching, onScan, onAdd }: { searching: boolean; onScan: () => void; onAdd: () => void }) {
  return (
    <div className="mt-16 flex flex-col items-center gap-3 px-8 text-center">
      <Emoji name="basket" size={64} />
      <p className="text-k17 font-semibold text-ink">{searching ? 'Rien à ce nom' : 'Ton stock est vide'}</p>
      <p className="text-k15 text-ink-3">{searching ? 'Essaie un autre mot, ou ajoute-le avec le bouton +.' : 'Scanne ton dernier ticket : chaque produit se range tout seul.'}</p>
      {!searching && (
        <div className="mt-2 flex flex-col gap-2 self-stretch">
          <Pressable onClick={onScan} className="h-14 rounded-full bg-ink text-k16 font-semibold text-white">Scanner un ticket</Pressable>
          <Pressable onClick={onAdd} className="h-12 text-k16 font-semibold text-ink-3">Autres façons d’ajouter</Pressable>
        </div>
      )}
    </div>
  );
}
