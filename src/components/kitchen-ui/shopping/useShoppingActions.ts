import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { NewShoppingItem, ShoppingItem, useShoppingList } from '@/hooks/useShoppingList';
import type { ShoppingOrigin } from '@smart/shared';
import { describeShoppingChanges } from '@/lib/shoppingChanges';
import { undoStockCommand } from '@/services/stockCommands';

type Shopping = ReturnType<typeof useShoppingList>;
type Outcome = Awaited<ReturnType<Shopping['removeFromShoppingList']>>;

const messageOf = (failure: unknown) => (failure instanceof Error && failure.message ? failure.message : 'Action non confirmée. Réessaie.');
/** Une action annulable reste à l'écran le temps de changer d'avis (comme dans Stock). */
const UNDO_TOAST_MS = 8000;
const nextTick = () => new Promise<void>(resolve => { setTimeout(resolve, 0); });
/** Au plus, le temps d'attendre que la liste relue après une écriture soit affichée (relecture échouée, par exemple). */
const FRESH_WAIT_MS = 1500;
/** Pendant un rangement, la liste attend : ses lignes sont figées jusqu'à la réponse. */
const TRANSFER_RUNNING = 'Rangement en cours : attends sa fin pour modifier la liste.';
const TRANSFER_PENDING = 'Un rangement attend d’être vérifié : touche « Vérifier le rangement » d’abord.';

/**
 * Refonte 2026-12-09 — les actions du nouvel écran Courses. Ce sont les commandes de la liste actuelle
 * (useShoppingList : versions attendues, refus relus, annulation par undo_stock), avec deux différences
 * pour la vitesse en magasin :
 * - cocher se voit tout de suite (un calque local), sans attendre le serveur ;
 * - les écritures partent l'une après l'autre dans une file, sans jamais bloquer l'écran.
 */
export function useShoppingActions(shopping: Shopping) {
  const ref = useRef(shopping);
  ref.current = shopping;

  // Chaque écriture lit les versions de la liste affichée : la suivante attend que la liste relue après
  // elle soit rendue (et pas seulement demandée), sans dépendre de l'ordre des minuteries de React.
  const renders = useRef<Array<() => void>>([]);
  useEffect(() => {
    const waiting = renders.current;
    renders.current = [];
    waiting.forEach(check => check());
  });
  const shownAfter = (stale: ShoppingItem[]) => new Promise<void>(resolve => {
    let done = false;
    const finish = () => { done = true; window.clearTimeout(timer); resolve(); };
    const timer = window.setTimeout(finish, FRESH_WAIT_MS);
    const check = () => {
      if (done) return;
      if (ref.current.shoppingList !== stale) finish(); else renders.current.push(check);
    };
    check();
  });
  // Une écriture de cet écran en cours : son annonce vient d'ici, pas de la reprise du hook. Elle compte
  // jusqu'à ce que la liste relue soit affichée.
  const writing = useRef(0);
  const staleBefore = useRef<ShoppingItem[] | null>(null);
  const write = <T,>(send: (current: Shopping) => Promise<T>): Promise<T> => {
    staleBefore.current = ref.current.shoppingList;
    writing.current += 1;
    return send(ref.current);
  };
  /** Pendant un rangement, retirer, ajouter ou modifier attendent : ces lignes partent dans le stock. */
  const lockReason = () => (ref.current.isTransferring ? TRANSFER_RUNNING : ref.current.pendingTransfer ? TRANSFER_PENDING : null);

  // Une seule écriture de la liste à la fois : chacune part sur la liste relue après la précédente.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [pending, setPending] = useState(0);
  // L'issue revient tout de suite à l'appelant (annonce, erreur) ; la tâche suivante attend en plus que
  // la liste relue après l'écriture soit affichée.
  const enqueue = <T,>(task: () => Promise<T>): Promise<T> => {
    setPending(count => count + 1);
    const run = queue.current.then(nextTick).then(task);
    queue.current = run.catch(() => undefined).then(async () => {
      const stale = staleBefore.current;
      staleBefore.current = null;
      if (!stale) return;
      await shownAfter(stale);
      writing.current -= 1;
    }).finally(() => setPending(count => count - 1));
    return run;
  };
  /** Attend que tout ce qui a été demandé soit parti (avant un rangement, par exemple). */
  const settled = () => queue.current;

  // Le calque : l'état coché voulu, et les lignes retirées, avant la réponse du serveur.
  const wanted = useRef(new Map<string, boolean>());
  const [checks, setChecks] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const want = (id: string, value: boolean | null) => {
    const next = new Map(wanted.current);
    if (value === null) next.delete(id); else next.set(id, value);
    wanted.current = next;
    setChecks(next);
  };
  const hide = (id: string, value: boolean) => setHidden(current => {
    const next = new Set(current);
    if (value) next.add(id); else next.delete(id);
    return next;
  });

  const list = useMemo(() => shopping.shoppingList
    .filter(item => !hidden.has(item.id))
    .map(item => (checks.has(item.id) ? { ...item, is_purchased: checks.get(item.id)! } : item)),
  [shopping.shoppingList, checks, hidden]);

  async function undo(commandId: string) {
    try {
      // L'annulation relit la liste dans la même écriture : la suivante part sur la liste rétablie.
      await enqueue(() => write(async current => {
        await undoStockCommand(commandId);
        await current.refetch();
      }));
      toast('C’est annulé : ta liste est rétablie.');
    } catch (failure) {
      toast.error(messageOf(failure));
    }
  }
  /** Annonce une issue confirmée, avec « Annuler » quand le serveur l'a enregistrée. */
  const confirmed = (text: string, commandId?: string | null) =>
    toast(text, commandId ? { duration: UNDO_TOAST_MS, action: { label: 'Annuler', onClick: () => { void undo(commandId); } } } : undefined);
  const announce = (result: Outcome, fallback: string) => confirmed(describeShoppingChanges(result.shopping_changes, result.command_type) || fallback, result.command_id);

  // Une action d'une visite précédente, confirmée à la reprise, arrive avec « Annuler » (comme sur l'écran
  // actuel). Celles de cet écran sont déjà annoncées par announce.
  const announced = useRef(new Set<string>());
  const change = shopping.lastShoppingChange;
  useEffect(() => {
    if (!change || writing.current > 0 || announced.current.has(change.commandId)) return;
    announced.current.add(change.commandId);
    if (change.message) confirmed(change.message, change.commandId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une annonce par changement reçu
  }, [change]);

  /**
   * Cocher ou décocher : la ligne change de groupe tout de suite. Deux appuis rapprochés se résument au
   * dernier : la tâche relit ce qui est voulu au moment de partir, et ne part pas si c'est déjà l'état lu.
   */
  const toggle = (item: ShoppingItem, purchased: boolean) => {
    want(item.id, purchased);
    const run = enqueue(async () => {
      const goal = wanted.current.get(item.id);
      const row = ref.current.shoppingList.find(current => current.id === item.id);
      if (goal === undefined || !row || row.is_purchased === goal) return;
      try {
        await write(current => current.togglePurchased(item.id, goal));
      } catch (failure) {
        toast.error(messageOf(failure));
      }
    });
    // Le calque reste jusqu'à ce que la liste relue soit affichée : sinon la case reviendrait un instant à
    // l'état d'avant. Un appui plus récent garde son calque jusqu'à sa propre écriture.
    const tail = queue.current;
    void run.finally(() => tail.then(() => {
      if (wanted.current.get(item.id) === purchased) want(item.id, null);
    }));
  };

  const remove = async (item: ShoppingItem) => {
    const locked = lockReason();
    if (locked) { toast.error(locked); return; }
    hide(item.id, true);
    try {
      const result = await enqueue(() => write(current => current.removeFromShoppingList(item.id)));
      announce(result, `${item.product?.name ?? 'Article'} retiré des courses.`);
    } catch (failure) {
      toast.error(messageOf(failure));
    } finally {
      hide(item.id, false);
    }
  };

  /** Ajout manuel ou suggestion : rejette en cas de refus, pour que la saisie reste affichée. */
  const add = async (item: NewShoppingItem, origin?: ShoppingOrigin) => {
    const locked = lockReason();
    if (locked) throw new Error(locked);
    const result = await enqueue(() => write(current => current.addToShoppingList(item, origin)));
    announce(result, 'Ajouté aux courses.');
  };

  const update = async (id: string, item: NewShoppingItem) => {
    const locked = lockReason();
    if (locked) throw new Error(locked);
    const result = await enqueue(() => write(current => current.updateShoppingItem(id, item)));
    announce(result, 'Article modifié.');
  };

  return { list, pending: pending > 0, settled, toggle, remove, add, update, undo, confirmed };
}
