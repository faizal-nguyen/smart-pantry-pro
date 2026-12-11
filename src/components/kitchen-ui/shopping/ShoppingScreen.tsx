import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { ArrowUpDown, ChevronDown, Plus, Search, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { APP_LOCALE, groupByAisle, lineTotal, shoppingShareText } from '@smart/shared';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useRoutinePreferences } from '@/hooks/useRoutinePreferences';
import { useShoppingList, type ShoppingChangeNotice, type ShoppingItem } from '@/hooks/useShoppingList';
import { useShoppingSuggestions } from '@/hooks/useShoppingSuggestions';
import { shareOrCopy, totalText } from '@/lib/shoppingListText';
import { cn } from '@/lib/utils';
import AisleOrderDialog from '@/components/shopping/AisleOrderDialog';
import EditShoppingItemDialog from '@/components/shopping/EditShoppingItemDialog';
import ShoppingStorageReview from '@/components/shopping/ShoppingStorageReview';
import ShoppingSuggestions, { type SuggestionAdd } from '@/components/shopping/ShoppingSuggestions';
import { Emoji } from '../Emoji';
import { LargeTitle } from '../LargeTitle';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { emojiForProduct } from '../stock/stockLook';
import { AddShoppingSheet } from './AddShoppingSheet';
import { ShoppingRow } from './ShoppingRow';
import { aisleEmoji, itemName, priceText, quantityText } from './shoppingLook';
import { useShoppingActions } from './useShoppingActions';

/** Au-delà de ce nombre d'articles, la recherche apparaît : une liste courte se lit d'un coup d'œil. */
const SEARCH_FROM = 12;
/**
 * Un article coché reste un instant à sa place avant de descendre « Dans le panier », comme dans Rappels :
 * sinon l'article suivant remonte sous le doigt et le prochain appui le coche par erreur.
 */
const LINGER_MS = 1200;

/**
 * Refonte 2026-12-09 — Courses de la nouvelle interface (prototype kitchen-ui). Ce qui reste à acheter,
 * par rayon dans l'ordre du compte ; un appui coche, et l'article descend « Dans le panier ». Un bouton
 * flottant range ensuite les achats, après la vérification des quantités et des dates de l'écran actuel.
 */
export default function ShoppingScreen() {
  const user = useAuthenticatedUser();
  const navigate = useNavigate();
  const location = useLocation();
  const shopping = useShoppingList({ notify: false });
  const actions = useShoppingActions(shopping);
  const preferences = useRoutinePreferences();
  const suggestions = useShoppingSuggestions({
    shoppingList: shopping.shoppingList, loading: shopping.loading,
    error: shopping.error && !shopping.shoppingList.length ? shopping.error : null,
    pendingTransfer: shopping.pendingTransfer, isTransferring: shopping.isTransferring,
  });

  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  useEffect(() => { if (!shopping.error) setDismissedError(null); }, [shopping.error]);
  const [lingering, setLingering] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Map<string, number>());
  useEffect(() => () => { timers.current.forEach(timer => window.clearTimeout(timer)); }, []);
  const linger = (id: string, on: boolean) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setLingering(current => {
      const next = new Set(current);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
    if (on) timers.current.set(id, window.setTimeout(() => linger(id, false), LINGER_MS));
  };
  // Au clavier et avec VoiceOver, la ligne cochée change de liste : le focus passe à sa voisine au lieu de
  // retomber en haut de la page (comme sur l'écran actuel).
  const refocus = useRef<{ from: string; to: string } | null>(null);
  useEffect(() => {
    const pending = refocus.current;
    if (!pending) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.isConnected && active !== document.body) {
      if (active.dataset.shoppingRow !== pending.from) refocus.current = null;
      return;
    }
    refocus.current = null;
    rowButtons().find(button => button.dataset.shoppingRow === pending.to)?.focus({ preventScroll: true });
  });
  const toggle = (item: ShoppingItem) => {
    const purchased = !item.is_purchased;
    const to = neighbourOf(item.id);
    refocus.current = to ? { from: item.id, to } : null;
    linger(item.id, purchased);
    actions.toggle(item, purchased);
  };

  // V11-01 E5b : un ticket appliqué sur sa page arrive avec son annonce, à annuler ici. Lue une fois :
  // l'historique l'oublie, pour qu'un rechargement ne l'annonce pas de nouveau.
  const received = useRef((location.state as { shoppingChange?: ShoppingChangeNotice } | null)?.shoppingChange ?? null);
  useEffect(() => {
    const change = received.current;
    if (!change) return;
    received.current = null;
    actions.confirmed(change.message, change.commandId);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une fois, à l'arrivée
  }, []);

  const order = preferences.data?.aisle_order ?? null;
  const list = actions.list;
  const matches = (item: ShoppingItem) => itemName(item).toLocaleLowerCase(APP_LOCALE).includes(query.trim().toLocaleLowerCase(APP_LOCALE));
  const toBuy = list.filter(item => !item.is_purchased);
  const inCart = list.filter(item => item.is_purchased);
  // Les articles cochés à l'instant restent dans leur rayon le temps de LINGER_MS.
  const aisles = groupByAisle(list.filter(item => (!item.is_purchased || lingering.has(item.id)) && matches(item)), order);
  const cartShown = inCart.filter(item => !lingering.has(item.id) && matches(item));
  const total = totalText(lineTotal(toBuy));
  const ready = inCart.length > 0 || shopping.pendingTransfer;
  const progress = list.length ? (inCart.length / list.length) * 100 : 0;
  const loadFailed = Boolean(shopping.error) && !shopping.shoppingList.length && !shopping.loading;
  // Une erreur avec une liste affichée (relecture manquée, action d'une visite précédente non confirmée).
  const listError = !loadFailed && shopping.error && shopping.error !== dismissedError ? shopping.error : null;
  const locked = shopping.isTransferring || shopping.pendingTransfer;
  const showSearch = list.length >= SEARCH_FROM || query !== '';

  const addSuggestion = async (item: SuggestionAdd): Promise<string | null> => {
    try {
      await actions.add({ productName: item.name, productId: item.productId, quantity: item.quantity, unit: item.unit, category: '' }, item.origin);
      return null;
    } catch (failure) {
      void suggestions.refetch();
      return failure instanceof Error ? failure.message : 'Ajout non confirmé.';
    }
  };
  const share = async () => {
    try {
      if (await shareOrCopy(shoppingShareText(shopping.shoppingList, order)) === 'copied') toast('Liste copiée.');
    } catch {
      toast.error('Copie impossible. Ta liste reste consultable ici.');
    }
  };
  const refresh = async () => {
    try {
      await shopping.refetch();
      setDismissedError(shopping.error);
    } catch {
      toast.error('Impossible de relire les courses. Réessaie.');
    }
  };
  // La vérification part de la liste du serveur : les cochages encore en route arrivent d'abord, sinon
  // le bouton annoncerait plus d'achats que la vérification n'en range.
  const review = async () => {
    setPreparing(true);
    try {
      await actions.settled();
      setReviewing(true);
    } finally {
      setPreparing(false);
    }
  };
  const store = async (values: Parameters<typeof shopping.addAllToInventory>[0]) => {
    // Les cochages encore en route partent d'abord : le rangement se fait sur la liste à jour. La vérification
    // annonce elle-même le rangement, avec « Voir mon stock ».
    await actions.settled();
    return shopping.addAllToInventory(values);
  };

  const row = (item: ShoppingItem) => (
    <ShoppingRow key={item.id} id={item.id} name={itemName(item)} quantity={quantityText(item)} price={priceText(item)}
      emoji={emojiForProduct(itemName(item), item.product?.category)} checked={item.is_purchased}
      locked={locked}
      onToggle={() => toggle(item)} onEdit={() => setEditing(item)} onRemove={() => { void actions.remove(item); }} />
  );
  const suggestionCount = suggestions.restock.length + suggestions.frequent.length;

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn('mx-auto w-full max-w-[640px] font-kitchen text-ink', ready ? 'pb-36' : 'pb-10')}>
        <LargeTitle
          title="Courses"
          kicker={shopping.loading ? 'Chargement…' : toBuy.length ? `${toBuy.length} ${toBuy.length > 1 ? 'articles à acheter' : 'article à acheter'}` : 'Rien à acheter'}
          trailing={(
            <Pressable aria-label="Ajouter aux courses" onClick={() => setAdding(true)} disabled={locked} className="mb-1 grid size-11 place-items-center rounded-full bg-ink text-page shadow-float disabled:opacity-40">
              <Plus className="size-5" strokeWidth={2.8} aria-hidden="true" />
            </Pressable>
          )}
        />

        {loadFailed && (
          <div role="alert" className="mx-4 mb-4 rounded-[20px] bg-rose p-4">
            <p className="text-k15 font-semibold text-rose-ink">{shopping.error}</p>
            <Pressable onClick={() => { void shopping.refetch().catch(() => undefined); }} className="mt-3 h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Réessayer</Pressable>
          </div>
        )}

        {listError && (
          <div role="alert" className="mx-4 mb-4 rounded-[20px] bg-amber p-4">
            <p className="text-k15 font-semibold text-amber-ink">{listError}</p>
            <Pressable onClick={() => { void refresh(); }} className="mt-3 h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Actualiser les courses</Pressable>
          </div>
        )}

        {shopping.loading ? <LoadingRows /> : !loadFailed && (list.length === 0 ? (
          <EmptyList onAdd={() => setAdding(true)} />
        ) : (
          <>
            <CartCard inCart={inCart.length} total={list.length} progress={progress} totalText={total} />

            {showSearch && (
              <div className="mt-4 px-4">
                <label className="relative block">
                  <span className="sr-only">Rechercher dans les courses</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" strokeWidth={2.3} aria-hidden="true" />
                  <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher dans les courses"
                    className="h-11 w-full rounded-[14px] bg-canvas pl-10 pr-3 text-k16 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/20" />
                </label>
              </div>
            )}

            {shopping.pendingTransfer && (
              <p role="status" className="mx-4 mt-4 rounded-[18px] bg-amber px-4 py-3 text-k14 font-medium text-amber-ink">
                Un rangement attend d’être vérifié : touche « Vérifier le rangement » avant de cocher d’autres achats.
              </p>
            )}

            {aisles.map(group => (
              <motion.section key={group.aisle.key} layout transition={spring} aria-labelledby={`shopping-aisle-${group.aisle.key}`} className="mt-7 px-4">
                <h2 id={`shopping-aisle-${group.aisle.key}`} className="flex items-center gap-2 px-1 pb-2.5 text-k20 font-bold tracking-[-0.02em] text-ink">
                  <Emoji name={aisleEmoji(group.aisle.key)} size={24} />
                  {group.aisle.name}
                  <span className="text-k16 font-semibold tabular-nums text-ink-3">{group.rows.length}</span>
                </h2>
                <ul className="overflow-hidden rounded-[24px] bg-elevated shadow-card ring-1 ring-line">
                  <AnimatePresence initial={false}>{group.rows.map(row)}</AnimatePresence>
                </ul>
              </motion.section>
            ))}
            {query && !aisles.length && !cartShown.length && (
              <p className="mt-8 px-5 text-center text-k15 text-ink-3">Aucun article ne correspond à « {query} ».</p>
            )}
            {!toBuy.length && inCart.length > 0 && !lingering.size && (
              <div className="mt-8 flex flex-col items-center gap-2 px-8 text-center">
                <Emoji name="party" size={56} />
                <p className="text-k18 font-bold text-ink">Tout est dans le panier</p>
                <p className="text-k15 text-ink-3">Range tes achats dans le stock pour finir.</p>
              </div>
            )}

            <AnimatePresence initial={false}>
              {cartShown.length > 0 && (
                <motion.section key="cart" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-labelledby="shopping-cart" className="mt-8 px-4">
                  <h2 id="shopping-cart" className="px-1 pb-2.5 text-k20 font-bold tracking-[-0.02em] text-ink-3">
                    Dans le panier <span className="text-k16 font-semibold tabular-nums">{cartShown.length}</span>
                  </h2>
                  <ul className="overflow-hidden rounded-[24px] bg-canvas">
                    <AnimatePresence initial={false}>{cartShown.map(row)}</AnimatePresence>
                  </ul>
                </motion.section>
              )}
            </AnimatePresence>
          </>
        ))}

        {!shopping.loading && !loadFailed && (
          <>
            <div className="mt-8 grid grid-cols-2 gap-3 px-4">
              <QuickLink to="/shopping/week" emoji="calendar" title="Courses du menu" hint="Ce qu’il faut pour la semaine" tint="bg-lilac" />
              <QuickLink to="/shopping/ticket" emoji="receipt" title="Scanner le ticket" hint="Cocher et ranger d’un coup" tint="bg-sky" />
            </div>

            {suggestionCount > 0 && (
              <details className="group mx-4 mt-6 rounded-[24px] bg-canvas">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 text-k16 font-bold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink [&::-webkit-details-marker]:hidden">
                  <Emoji name="sparkles" size={22} />
                  À racheter ?
                  <span className="text-k15 font-semibold tabular-nums text-ink-3">{suggestionCount}</span>
                  <ChevronDown className="ml-auto size-5 text-ink-3 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="px-4 pb-4">
                  <ShoppingSuggestions owner={user.id} status={suggestions.status} restock={suggestions.restock} frequent={suggestions.frequent}
                    candidates={suggestions.candidates} busy={locked} now={suggestions.now} onAdd={addSuggestion}
                    onRetry={() => { void suggestions.refetch(); }} retrying={suggestions.retrying} />
                </div>
              </details>
            )}

            {list.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-1 px-4">
                <button type="button" onClick={() => setOrdering(true)} disabled={preferences.isLoading}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-k14 font-semibold text-ink-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-40">
                  <ArrowUpDown className="size-4" aria-hidden="true" /> Ordre des rayons
                </button>
                <button type="button" onClick={() => { void share(); }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-k14 font-semibold text-ink-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-ink">
                  <Share2 className="size-4" aria-hidden="true" /> Partager la liste
                </button>
              </div>
            )}
          </>
        )}

        <AnimatePresence>
          {ready && (
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.9 }}
              transition={spring}
              className="fixed inset-x-4 z-40 mx-auto max-w-[560px]"
              style={{ bottom: 'calc(var(--mobile-nav-total-height, 0px) + max(14px, env(safe-area-inset-bottom)))' }}
            >
              <Pressable onClick={() => { void review(); }} disabled={shopping.isTransferring || preparing} aria-busy={preparing || undefined}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink text-k16 font-bold text-page shadow-float disabled:opacity-60">
                <Emoji name="package" size={22} />
                {shopping.pendingTransfer ? 'Vérifier le rangement' : (
                  <>
                    <span aria-hidden="true" className="inline-flex items-baseline gap-[0.3em]">
                      Ranger <AnimateNumber className="tabular-nums">{inCart.length}</AnimateNumber> {inCart.length > 1 ? 'achats' : 'achat'} dans le stock
                    </span>
                    <span className="sr-only">Ranger {inCart.length} {inCart.length > 1 ? 'achats' : 'achat'} dans le stock</span>
                  </>
                )}
              </Pressable>
            </motion.div>
          )}
        </AnimatePresence>

        <AddShoppingSheet open={adding} onOpenChange={setAdding} owner={user.id} items={shopping.shoppingList}
          onAdd={values => actions.add({ productName: values.name, quantity: values.quantity, unit: values.unit, category: 'Autres' })} />
        <ShoppingStorageReview open={reviewing} onOpenChange={setReviewing} items={shopping.shoppingList} busy={shopping.isTransferring} onConfirm={store} />
        <AisleOrderDialog open={ordering} onOpenChange={setOrdering} order={order} onSave={keys => preferences.update({ aisle_order: keys })} />
        {editing && (
          <EditShoppingItemDialog item={editing} open onOpenChange={value => { if (!value) setEditing(null); }}
            onSave={(id, values) => actions.update(id, values)} onRemove={() => { void actions.remove(editing); }} />
        )}
      </div>
    </MotionConfig>
  );
}

const rowButtons = () => [...document.querySelectorAll<HTMLElement>('[data-shopping-row]')];
/** La ligne qui recevra le focus : la suivante de la même liste, sinon la précédente. */
function neighbourOf(id: string): string | null {
  const buttons = rowButtons();
  const current = buttons.find(button => button.dataset.shoppingRow === id);
  if (!current || document.activeElement !== current) return null;
  const list = current.closest('ul');
  const index = buttons.indexOf(current);
  const sameList = (button: HTMLElement) => button.closest('ul') === list;
  const next = buttons.slice(index + 1).find(sameList) ?? buttons.slice(0, index).reverse().find(sameList) ?? buttons[index + 1] ?? buttons[index - 1];
  return next?.dataset.shoppingRow ?? null;
}

function CartCard({ inCart, total, progress, totalText: priceLine }: { inCart: number; total: number; progress: number; totalText: string | null }) {
  return (
    <div className="px-4">
      <div className="relative overflow-hidden rounded-[28px] bg-sky p-5">
        <Emoji name="cart" size={92} className="absolute -right-2 -top-1 rotate-[-8deg]" />
        <div aria-hidden="true" className="flex items-baseline gap-1.5 text-sky-ink">
          <AnimateNumber className="text-[52px] font-extrabold leading-none tracking-[-0.05em] tabular-nums">{inCart}</AnimateNumber>
          <span className="text-k20 font-bold opacity-60">/ {total}</span>
        </div>
        <p className="mt-1 text-k15 font-semibold text-sky-ink/80">
          <span aria-hidden="true">dans le panier</span>
          <span className="sr-only">{inCart} sur {total} dans le panier</span>
        </p>
        <div role="progressbar" aria-label="Articles dans le panier" aria-valuemin={0} aria-valuemax={total} aria-valuenow={inCart}
          className="mt-4 h-2.5 overflow-hidden rounded-full bg-elevated/70">
          <motion.div className="h-full rounded-full bg-sky-ink" initial={false} animate={{ width: `${progress}%` }} transition={spring} />
        </div>
        {priceLine && <p className="mt-3 text-k14 font-medium text-sky-ink/80">{priceLine}</p>}
      </div>
    </div>
  );
}

function QuickLink({ to, emoji, title, hint, tint }: { to: string; emoji: string; title: string; hint: string; tint: string }) {
  return (
    <Link to={to} className={cn('flex min-h-[112px] flex-col justify-between rounded-[24px] p-4 outline-none transition-transform active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ink', tint)}>
      <Emoji name={emoji} size={34} />
      <span>
        <span className="block text-k15 font-bold leading-tight text-ink">{title}</span>
        <span className="mt-0.5 block text-k13 text-ink-3">{hint}</span>
      </span>
    </Link>
  );
}

function EmptyList({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="mt-10 flex flex-col items-center gap-2 px-8 text-center">
      <Emoji name="check" size={64} />
      <p className="mt-2 text-k18 font-bold text-ink">Ta liste est vide</p>
      <p className="text-k15 text-ink-3">Ajoute un produit, ou prépare les courses de ton menu.</p>
      <Pressable onClick={onAdd} className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-5 text-k15 font-semibold text-page">
        <Plus className="size-4" strokeWidth={2.8} aria-hidden="true" /> Ajouter un produit
      </Pressable>
    </div>
  );
}

function LoadingRows() {
  return (
    <div role="status" className="space-y-3 px-4">
      <span className="sr-only">Chargement des courses…</span>
      <div className="h-[132px] animate-pulse rounded-[28px] bg-canvas motion-reduce:animate-none" />
      {[0, 1, 2].map(index => <div key={index} className="h-16 animate-pulse rounded-[20px] bg-canvas motion-reduce:animate-none" />)}
    </div>
  );
}
