import { formatMoney, normalizeIngredientName, type ShoppingLineTotal } from '@smart/shared';
import type { ShoppingItem } from '@/hooks/useShoppingList';

/** The unit of the oldest unchecked row of this product: an add in it tops that row up (V11-05 D16). */
export function listedUnit(items: readonly ShoppingItem[], name: string): string | null {
  const key = normalizeIngredientName(name);
  if (!key) return null;
  const row = items.filter(item => !item.is_purchased && normalizeIngredientName(item.product?.name ?? '') === key && (item.unit ?? item.product?.unit_type))
    .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || a.id.localeCompare(b.id))[0];
  return row ? row.unit ?? row.product?.unit_type ?? null : null;
}

/** V11-05 D9: the known line prices of what is left to buy, never presented as complete when some are missing. */
export function totalText({ total, missing }: ShoppingLineTotal): string | null {
  const without = missing ? ` · ${missing} ${missing === 1 ? 'article sans prix' : 'articles sans prix'}` : '';
  if (total === null) return missing ? `Aucun prix renseigné${without}` : null;
  return `${missing ? 'Total partiel' : 'Total estimé'} : ${formatMoney(total)}${without}`;
}

/** The system's share sheet when there is one; closing it is not a failure. Otherwise, or if it fails, a copy. */
export async function shareOrCopy(text: string): Promise<'shared' | 'copied' | 'dismissed'> {
  if (typeof navigator.share === 'function') {
    try { await navigator.share({ title: 'Ma liste de courses', text }); return 'shared'; }
    catch (failure) { if ((failure as { name?: string } | null)?.name === 'AbortError') return 'dismissed'; }
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
