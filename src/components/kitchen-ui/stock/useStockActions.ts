import { useCallback, useRef, useState } from 'react';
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

/**
 * Refonte 2026-12-08 — les actions du nouveau « Mon stock ». Ce sont les commandes de l'interface
 * actuelle (mêmes versions attendues, mêmes refus), mais chaque issue se dit dans une notification
 * avec « Annuler » plutôt que dans une ligne d'état. Les gestes rapides partent groupés après une
 * pause (useStockSteps) ; toute autre écriture attend qu'ils soient partis.
 */
export function useStockActions(stock: Stock, ownerId: string, addToShoppingList: AddToShoppingList) {
  const [undoing, setUndoing] = useState(false);
  const inventoryRef = useRef(stock.inventory);
  inventoryRef.current = stock.inventory;
  /** Le lot tel qu'il est maintenant (version comprise), et non tel qu'il était à l'ouverture d'une fiche. */
  const fresh = useCallback((lot: InventoryItem) => inventoryRef.current.find(row => row.id === lot.id) ?? lot, []);
  /** Les lots choisis tels qu'ils sont maintenant ; un lot parti entre-temps est laissé de côté. */
  const freshLots = useCallback((ids: readonly string[]) => inventoryRef.current.filter(row => ids.includes(row.id)), []);
  // Une écriture à la fois par lot : un double appui ou une date changée deux fois ne part pas deux fois sur la même version.
  const writing = useRef(new Set<string>());
  const [writingIds, setWritingIds] = useState<ReadonlySet<string>>(new Set());
  const markWriting = (id: string, on: boolean) => {
    if (on) writing.current.add(id); else writing.current.delete(id);
    setWritingIds(new Set(writing.current));
  };

  const done = (text: string, commandId?: string | null) =>
    toast(text, commandId ? { duration: UNDO_TOAST_MS, action: { label: 'Annuler', onClick: () => { void undo(commandId); } } } : undefined);
  /** Un refus de version relit le stock, pour que le nouvel essai parte sur la bonne version. */
  const refused = async (failure: unknown) => {
    if (codeOf(failure) === 'CONFLICT') {
      await stock.refetchInventory().catch(() => undefined);
      toast.error('Ce lot a changé entre-temps : vérifie-le puis recommence.');
      return;
    }
    toast.error(messageOf(failure));
  };

  const steps = useStockSteps({
    save: (id, quantity, version) => stock.updateInventoryItem(id, { quantity }, { expectedVersion: version, reportError: false }),
    refetch: () => stock.refetchInventory(),
    onConfirmed: commandId => { done('Quantité mise à jour.', commandId); },
    onRefused: message => { toast.error(message); },
  });
  /** Envoie les gestes en attente, puis lance l'action sur le lot tel qu'il est devenu. */
  const afterSteps = (action: () => void | Promise<void>) => { void steps.flush().then(action); };

  async function undo(commandId: string) {
    setUndoing(true);
    try {
      // Un geste en attente partirait après l'annulation, sur une version qu'elle a changée.
      await steps.flush();
      await undoStockCommand(commandId);
      await stock.refetch();
      toast('C’est annulé : le stock est rétabli.');
    } catch (failure) {
      toast.error(messageOf(failure));
    } finally {
      setUndoing(false);
    }
  }

  /** Une écriture sur un lot : après les gestes en attente, sur sa version du moment, jamais deux à la fois. */
  const writeLot = async (lot: InventoryItem, write: (current: InventoryItem) => Promise<void>) => {
    if (writing.current.has(lot.id)) return;
    markWriting(lot.id, true);
    try {
      await steps.flush();
      await write(fresh(lot));
    } catch (failure) {
      await refused(failure);
    } finally {
      markWriting(lot.id, false);
    }
  };
  const expected = (lot: InventoryItem) => ({ expectedVersion: lot.stock_version ?? 0, reportError: false });

  const finish = (lot: InventoryItem) => writeLot(lot, async current => {
    if (!(current.quantity > 0)) return;
    const result = await stock.updateInventoryItem(current.id, { quantity: 0 }, expected(current));
    done(`${lotName(current)} : il n’en reste plus.`, result.command_id);
  });

  /** « Il en reste » : le lot est confirmé tel quel, ce qui le date de nouveau. */
  const confirmPresence = (lot: InventoryItem) => writeLot(lot, async current => {
    const result = await stock.updateInventoryItem(current.id, {}, expected(current));
    done(`${lotName(current)} : noté, il en reste.`, result.command_id);
  });

  const setDate = (lot: InventoryItem, day: string) => writeLot(lot, async current => {
    if (current.expiry_date && calendarDate(current.expiry_date) === day) return;
    const result = await stock.updateInventoryItem(current.id, { expiry_date: day }, expected(current));
    done('Date enregistrée.', result.command_id);
  });

  /**
   * Déplacer ou marquer ouvert : la confirmation de l'interface actuelle (BulkStockDialog), qui fige le
   * lot à son ouverture. Un refus de version relit le stock et ferme la confirmation : la rouvrir repart sur la bonne version.
   */
  const confirmBulk = async (action: BulkAction, lots: InventoryItem[], change: BulkChange): Promise<boolean> => {
    try {
      const result = await stock.adjustLots(lots.map(lot => ({ id: lot.id, expected_version: lot.stock_version ?? 0,
        ...(action === 'move' ? { location: change.location ?? null } : action === 'open' ? { opened_at: change.opened_at ?? null } : { quantity: 0 }) })));
      done(bulkOutcome(action, lots, change), result.command_id);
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
      const result = await stock.removeInventoryItem(lot.id, lot.stock_version ?? 0);
      removeOwnedValue(ownerId, `correction:${lot.id}`);
      done(`Lot supprimé du stock : ${lotName(lot)}.`, result.command_id);
    } catch (failure) {
      const code = codeOf(failure);
      if (code !== 'CONFLICT' && code !== 'ITEM_NOT_FOUND') throw failure;
      await stock.refetchInventory().catch(() => undefined);
      toast.error(code === 'CONFLICT' ? 'Ce lot a changé entre-temps : vérifie-le avant de le supprimer.' : 'Ce lot n’est plus dans ton stock.');
    }
  };

  const addToShopping = async (lot: InventoryItem, values: { quantity: number; unit: string }) => {
    const result = await addToShoppingList({ productName: lotName(lot), productId: lot.product_id, quantity: values.quantity, unit: values.unit, category: '' }, 'stock_row');
    done(describeShoppingChanges(result.shopping_changes), result.command_id);
  };

  const saveCorrection = async (id: string, updates: Partial<InventoryItem>) => {
    const result = await stock.updateInventoryItem(id, updates);
    removeOwnedValue(ownerId, `correction:${id}`);
    done('Correction enregistrée.', result.command_id);
  };

  const afterDiscard = (commandId?: string | null) => {
    done('Perte enregistrée, stock mis à jour.', commandId);
    void stock.refetch();
  };

  return {
    steps, fresh, freshLots, afterSteps, finish, confirmPresence, setDate, confirmBulk, confirmRemove, addToShopping, saveCorrection, afterDiscard, undoing,
    isWriting: (id: string) => writingIds.has(id),
    failed: (failure: unknown) => { toast.error(messageOf(failure)); },
  };
}
