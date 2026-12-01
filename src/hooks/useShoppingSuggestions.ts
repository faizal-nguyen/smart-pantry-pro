import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  frequentPurchases, lastStoredAtByProduct, restockSuggestions, type FrequentPurchase, type RestockSuggestion, type SuggestionShoppingRow,
} from '@smart/shared';
import { useAgentDbInvalidation } from '@/lib/agentEvents';
import { readSuggestionData } from '@/services/shoppingSuggestions';
import { useAuthenticatedUser } from './useAuthenticatedUser';
import { useCalendarNow } from './useCalendarNow';
import type { ShoppingItem } from './useShoppingList';

export interface ShoppingSuggestionsInput {
  shoppingList: ShoppingItem[];
  loading: boolean;
  error: string | null;
  pendingTransfer: boolean;
  isTransferring: boolean;
}
export type RestockView = RestockSuggestion & { lastStoredAt: string | null };
export type FrequentView = FrequentPurchase & { name: string };
/**
 * waiting: the list is not read (or waits for its purchases to be put away), nothing can be proposed;
 * refreshing: the stock changed, proposals are shown but not offered until read again.
 */
export type SuggestionsStatus = 'waiting' | 'error' | 'refreshing' | 'ready';

/** The key of the suggestions of an account: product settings saved elsewhere invalidate it too. */
export const shoppingSuggestionsKey = (owner: string) => ['shopping-suggestions', owner] as const;

/**
 * V11-05 E7 — restock (D5) and frequent purchases (D10) of « Mes courses ». The data is read again
 * when the stock changes (a storing, an undo, a correction elsewhere); the list is the live one.
 * Nothing is proposed while the list is not read: a product would look missing from it.
 */
export function useShoppingSuggestions(input: ShoppingSuggestionsInput) {
  const user = useAuthenticatedUser(), client = useQueryClient(), now = useCalendarNow();
  const key = shoppingSuggestionsKey(user.id);
  const query = useQuery({ queryKey: key, staleTime: 0, queryFn: () => readSuggestionData(user.id, new Date()) });
  useAgentDbInvalidation(['inventory'], () => client.invalidateQueries({ queryKey: key }));
  const waiting = input.loading || !!input.error || input.pendingTransfer || input.isTransferring;
  const day = now.toISOString().slice(0, 13);
  const computed = useMemo(() => {
    if (!query.data || waiting) return { restock: [] as RestockView[], frequent: [] as FrequentView[], candidates: new Set<string>() };
    const { settings, lots, storings } = query.data, undone = new Set(query.data.undone);
    const shopping: SuggestionShoppingRow[] = input.shoppingList.map(item => ({ product_id: item.product_id, quantity: Number(item.quantity),
      unit: item.unit ?? null, unit_type: item.product?.unit_type ?? null, is_purchased: item.is_purchased }));
    const last = lastStoredAtByProduct(storings, undone);
    const restock = restockSuggestions({ settings, lots, shopping, storings, undone, now })
      .map(item => ({ ...item, lastStoredAt: last.get(item.productId) ?? null }));
    const names = new Map([...query.data.products.map(product => [product.id, product.name] as const),
      ...settings.map(setting => [setting.product_id, setting.product_name] as const)]);
    const frequent = frequentPurchases({ storings, undone, followed: new Set(settings.map(setting => setting.product_id)), shopping, now })
      .flatMap(item => { const name = names.get(item.productId); return name ? [{ ...item, name }] : []; })
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
    return { restock, frequent, candidates: new Set([...restock, ...frequent].map(item => item.productId)) };
    // `day` changes the result once an hour at most; `now` itself ticks every 30 s.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data, waiting, input.shoppingList, day]);
  // Without data, nothing is ready: a query paused (offline) is neither loading nor failed, and would
  // otherwise read as « nothing to propose » and clear the dismissals kept on the device.
  const status: SuggestionsStatus = waiting ? 'waiting' : !query.data ? (query.isError ? 'error' : 'waiting')
    : query.isFetching ? 'refreshing' : 'ready';
  return { status, retrying: query.isError && query.isFetching, ...computed, now, available: query.data?.available ?? true, refetch: query.refetch };
}
