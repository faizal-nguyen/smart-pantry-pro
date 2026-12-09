import { useCallback, useMemo } from 'react';
import { conservationHint, type ConservationHint } from '@smart/shared';
import type { InventoryItem } from '@/hooks/useInventory';
import { useConservationSettings } from '@/hooks/useConservationSettings';
import { useStorageLocations } from '@/hooks/useStorageLocations';
import { lotLocationKind } from '@/lib/stockConservation';

export interface LotEstimates {
  /** Le repère de conservation de chaque lot sans date, par identifiant. */
  hints: ReadonlyMap<string, ConservationHint>;
  /** Le début du repère d'un lot : une estimation, jamais écrite comme une date ; null s'il n'y en a pas. */
  estimate: (lot: InventoryItem) => string | null;
}

/**
 * Le repère de conservation des lots sans date, partagé par « Mon stock » et « Aujourd'hui » pour que
 * les deux écrans disent la même fraîcheur d'un même produit.
 */
export function useLotEstimates(inventory: readonly InventoryItem[]): LotEstimates {
  const { custom } = useStorageLocations();
  const conservation = useConservationSettings();
  const hints = useMemo(() => {
    const found = new Map<string, ConservationHint>();
    if (!conservation.ready) return found;
    for (const lot of inventory) {
      if (!(lot.quantity > 0)) continue;
      const hint = conservationHint(lot, { locationKind: lotLocationKind(lot.location, custom), settings: conservation.settings.get(lot.product_id) });
      if (hint) found.set(lot.id, hint);
    }
    return found;
  }, [inventory, custom, conservation.ready, conservation.settings]);
  const estimate = useCallback((lot: InventoryItem) => {
    const hint = hints.get(lot.id);
    return hint && hint.start.kind !== 'added' ? hint.from : null;
  }, [hints]);
  return { hints, estimate };
}
