import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { calendarDate } from '@smart/shared';
import type { InventoryItem, useInventory } from '@/hooks/useInventory';
import type { useShoppingList } from '@/hooks/useShoppingList';
import { useStockSteps } from '@/hooks/useStockSteps';
import { removeOwnedValue } from '@/lib/ownedStorage';
import { describeShoppingChanges } from '@/lib/shoppingChanges';
import { undoStockCommand } from '@/services/stockCommands';
import type { BulkAction, BulkChange } from '@/components/inventory/BulkStockDialog';

type Stock = ReturnType<typeof useInventory>;
type AddToShoppingList = ReturnType<typeof useShoppingList>['addToShoppingList'];

const lotName = (lot: InventoryItem) => lot.product?.name ?? 'Produit';
const messageOf = (failure: unknown) => (failure instanceof Error && failure.message ? failure.message : 'Action non confirmée. Réessaie.');
const codeOf = (failure: unknown) => (failure as { code?: string } | null)?.code;
/** « Riz : rangé dans Frigo. », « 3 produits rangés dans Frigo. » */
export function bulkOutcome(action: BulkAction, lots: InventoryItem[], change: BulkChange): string {
  const many = lots.length > 1;
  const subject = many ? `${lots.length} produits` : `${lotName(lots[0])} :`;
  const place = change.location ? `dans ${change.location}` : 'hors de tout emplacement';
  if (action === 'move') return `${subject} ${many ? 'rangés' : 'rangé'} ${place}.`;
  if (action === 'open') return change.opened_at ? `${subject} ${many ? 'notés ouverts' : 'noté ouvert'}.` : `${subject} ${many ? 'notés pas encore ouverts' : 'noté pas encore ouvert'}.`;
  return many ? `${subject} marqués épuisés.` : `${subject} il n’en reste plus.`;
}

/** Une action annulable reste à l'écran le temps de changer d'avis. */
const UNDO_TOAST_MS = 8000;

/** Ce qu'une commande de stock renvoie d'utile ici : son identifiant (pour l'annuler) et les nouvelles versions. */
interface CommandOutcome { command_id?: string | null; changes?: Array<{ id: string; stock_version: number }> }

/**
 * Refonte 2026-12-08 — les actions du nouveau « Mon stock ». Ce sont les commandes de l'interface
 * actuelle (mêmes versions attendues, mêmes refus), avec deux différences pour la vitesse :
 * - l'écran montre le résultat tout de suite (un calque local), sans attendre le serveur ;
 * - les écritures partent l'une après l'autre dans une file, au lieu de verrouiller l'écran.
 * Chaque issue se dit dans une notification, avec « Annuler » dès que le serveur a confirmé.
 */
export function useStockActions(stock: Stock, ownerId: string, addToShoppingList: AddToShoppingList) {
  const [undoing, setUndoing] = useState(false);
  const stockRef = useRef(stock);
  stockRef.current = stock;
  /** Le lot tel qu'il est maintenant, et non tel qu'il était à l'ouverture d'une fiche. */
  const fresh = useCallback((lot: InventoryItem) => stockRef.current.inventory.find(row => row.id === lot.id) ?? lot, []);
  /** Les lots choisis tels qu'ils sont maintenant ; un lot parti entre-temps est laissé de côté. */
  const freshLots = useCallback((ids: readonly string[]) => stockRef.current.inventory.filter(row => ids.includes(row.id)), []);

  // Les versions rendues par le serveur : une écriture qui suit de près la précédente part sur la bonne
  // version, même si l'écran n'a pas encore relu le stock.
  const versions = useRef(new Map<string, number>());
  const record = <T extends CommandOutcome>(result: T): T => {
    for (const change of result.changes ?? []) versions.current.set(change.id, change.stock_version);
    return result;
  };
  const versionOf = (lot: InventoryItem) => {
    const read = fresh(lot).stock_version ?? 0;
    const known = versions.current.get(lot.id);
    return known !== undefined && known > read ? known : read;
  };

  // Une seule écriture du stock à la fois (useInventory le demande), sans jamais bloquer l'écran.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = <T,>(task: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(task, task);
    queue.current = run.catch(() => undefined);
    return run;
  };

  // Le calque : ce que l'écran montre avant la réponse du serveur, retiré quand elle arrive.
  const overridesRef = useRef(new Map<string, Partial<InventoryItem>>());
  const [overrides, setOverrides] = useState<ReadonlyMap<string, Partial<InventoryItem>>>(new Map());
  const overlay = (id: string, patch: Partial<InventoryItem> | null) => {
    const next = new Map(overridesRef.current);
    if (patch) next.set(id, { ...next.get(id), ...patch }); else next.delete(id);
    overridesRef.current = next;
    setOverrides(next);
  };
  const inventory = useMemo(() => overrides.size
    ? stock.inventory.map(lot => (overrides.has(lot.id) ? { ...lot, ...overrides.get(lot.id) } : lot))
    : stock.inventory, [stock.inventory, overrides]);

  /** Annonce tout de suite ; « Annuler » s'ajoute à la même notification quand le serveur confirme. */
  const confirmed = (text: string, commandId?: string | null, id?: string | number) =>
    toast(text, { id, ...(commandId ? { duration: UNDO_TOAST_MS, action: { label: 'Annuler', onClick: () => { void undo(commandId); } } } : {}) });
  /** Un refus de version relit le stock, pour que le nouvel essai parte sur la bonne version. */
  const refused = async (failure: unknown, id?: string | number) => {
    // Le refus remplace l'annonce faite au geste, s'il y en a une.
    const fail = (text: string) => (id === undefined ? toast.error(text) : toast.error(text, { id }));
    if (codeOf(failure) === 'CONFLICT') {
      await stockRef.current.refetchInventory().catch(() => undefined);
      fail('Ce lot a changé entre-temps : vérifie-le puis recommence.');
      return;
    }
    fail(messageOf(failure));
  };

  const steps = useStockSteps({
    save: (id, quantity, version) => enqueue(async () => record(
      await stockRef.current.updateInventoryItem(id, { quantity }, { expectedVersion: version, reportError: false }))),
    refetch: () => stockRef.current.refetchInventory(),
    onConfirmed: commandId => { confirmed('Quantité mise à jour.', commandId); },
    onRefused: message => { toast.error(message); },
  });
  /** Envoie les gestes en attente, puis lance l'action sur le lot tel qu'il est devenu. */
  const afterSteps = (action: () => void | Promise<void>) => { void steps.flush().then(action); };

  async function undo(commandId: string) {
    setUndoing(true);
    try {
      // Un geste en attente partirait après l'annulation, sur une version qu'elle a changée.
      await steps.flush();
      await enqueue(() => undoStockCommand(commandId));
      versions.current.clear();
      await stockRef.current.refetch();
      toast('C’est annulé : le stock est rétabli.');
    } catch (failure) {
      toast.error(messageOf(failure));
    } finally {
      setUndoing(false);
    }
  }

  /**
   * Une écriture sur un lot : le calque d'abord (l'écran change tout de suite), puis, après les gestes
   * en attente, la commande dans la file, sur la version du moment.
   */
  const writeLot = async (lot: InventoryItem, patch: Partial<InventoryItem>, text: string,
    write: (current: InventoryItem, version: number) => Promise<CommandOutcome>) => {
    overlay(lot.id, patch);
    const toastId = toast(text);
    try {
      await steps.flush();
      const result = await enqueue(async () => record(await write(fresh(lot), versionOf(lot))));
      confirmed(text, result.command_id, toastId);
    } catch (failure) {
      await refused(failure, toastId);
    } finally {
      overlay(lot.id, null);
    }
  };
  const expected = (version: number) => ({ expectedVersion: version, reportError: false });

  const finish = (lot: InventoryItem) => {
    // Un double appui ne vide pas deux fois : le lot est déjà montré vide.
    if (overridesRef.current.get(lot.id)?.quantity === 0 || !(fresh(lot).quantity > 0)) return Promise.resolve();
    return writeLot(lot, { quantity: 0 }, `${lotName(lot)} : il n’en reste plus.`,
      (current, version) => stockRef.current.updateInventoryItem(current.id, { quantity: 0 }, expected(version)));
  };

  /** « Il en reste » : le lot est confirmé tel quel, ce qui le date de nouveau. */
  const confirmPresence = (lot: InventoryItem) => writeLot(lot, { updated_at: new Date().toISOString() }, `${lotName(lot)} : noté, il en reste.`,
    (current, version) => stockRef.current.updateInventoryItem(current.id, {}, expected(version)));

  const setDate = (lot: InventoryItem, day: string) => {
    const current = overridesRef.current.get(lot.id)?.expiry_date ?? fresh(lot).expiry_date;
    if (current && calendarDate(current) === day) return Promise.resolve();
    return writeLot(lot, { expiry_date: day }, 'Date enregistrée.',
      (lotNow, version) => stockRef.current.updateInventoryItem(lotNow.id, { expiry_date: day }, expected(version)));
  };

  /**
   * Déplacer, marquer ouvert ou épuisé : la confirmation de l'interface actuelle (BulkStockDialog), qui fige
   * les lots à son ouverture. Un refus de version relit le stock et ferme la confirmation (false) : la
   * rouvrir repart sur la bonne version.
   */
  const confirmBulk = async (action: BulkAction, lots: InventoryItem[], change: BulkChange): Promise<boolean> => {
    try {
      const result = await enqueue(async () => record(await stockRef.current.adjustLots(lots.map(lot => ({ id: lot.id, expected_version: versionOf(lot),
        ...(action === 'move' ? { location: change.location ?? null } : action === 'open' ? { opened_at: change.opened_at ?? null } : { quantity: 0 }) })))));
      confirmed(bulkOutcome(action, lots, change), result.command_id);
      return true;
    } catch (failure) {
      if (codeOf(failure) !== 'CONFLICT') throw failure;
      await refused(failure);
      return false;
    }
  };

  /** Un lot supprimé sur la version lue ; un lot changé ou disparu depuis est relu, jamais supprimé sans être vu. */
  const confirmRemove = async (lot: InventoryItem): Promise<void> => {
    try {
      const result = await enqueue(() => stockRef.current.removeInventoryItem(lot.id, versionOf(lot)));
      removeOwnedValue(ownerId, `correction:${lot.id}`);
      confirmed(`Lot supprimé du stock : ${lotName(lot)}.`, result.command_id);
    } catch (failure) {
      const code = codeOf(failure);
      if (code !== 'CONFLICT' && code !== 'ITEM_NOT_FOUND') throw failure;
      await stockRef.current.refetchInventory().catch(() => undefined);
      toast.error(code === 'CONFLICT' ? 'Ce lot a changé entre-temps : vérifie-le avant de le supprimer.' : 'Ce lot n’est plus dans ton stock.');
    }
  };

  const addToShopping = async (lot: InventoryItem, values: { quantity: number; unit: string }) => {
    const result = await addToShoppingList({ productName: lotName(lot), productId: lot.product_id, quantity: values.quantity, unit: values.unit, category: '' }, 'stock_row');
    confirmed(describeShoppingChanges(result.shopping_changes), result.command_id);
  };

  const saveCorrection = async (id: string, updates: Partial<InventoryItem>) => {
    const result = await enqueue(async () => record(await stockRef.current.updateInventoryItem(id, updates)));
    removeOwnedValue(ownerId, `correction:${id}`);
    confirmed('Correction enregistrée.', result.command_id);
  };

  const afterDiscard = (commandId?: string | null) => {
    confirmed('Perte enregistrée, stock mis à jour.', commandId);
    void stockRef.current.refetch();
  };

  return {
    steps, fresh, freshLots, afterSteps, finish, confirmPresence, setDate, confirmBulk, confirmRemove, addToShopping, saveCorrection, afterDiscard, undoing,
    /** Le stock à afficher : celui du serveur, avec les changements pas encore confirmés. */
    inventory,
    /** Un changement de ce lot attend la réponse du serveur. */
    isWriting: (id: string) => overrides.has(id),
    failed: (failure: unknown) => { toast.error(messageOf(failure)); },
  };
}
