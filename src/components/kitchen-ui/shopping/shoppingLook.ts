import { formatMoney, linePriceOf } from '@smart/shared';
import type { ShoppingItem } from '@/hooks/useShoppingList';
import { formatShoppingQuantity } from '@/lib/shoppingChanges';

/** L'icône de chaque rayon (`SHOPPING_AISLES` de @smart/shared) ; un rayon inconnu prend le panier. */
const AISLE_EMOJI: Record<string, string> = {
  'fruits-et-legumes': 'carrot',
  boulangerie: 'bread',
  'boucherie-poissonnerie': 'chicken',
  'charcuterie-traiteur': 'plate',
  cremerie: 'cheese',
  'epicerie-salee': 'can',
  'epicerie-sucree': 'honey',
  surgeles: 'snowflake',
  boissons: 'milk',
  'hygiene-beaute': 'sparkles',
  'maison-entretien': 'package',
  autres: 'basket',
};

export function aisleEmoji(key: string): string {
  return AISLE_EMOJI[key] ?? 'basket';
}

export function itemName(item: ShoppingItem): string {
  return item.product?.name ?? 'Produit';
}

/** « 2 L », ou l'unité à vérifier quand la ligne n'en a pas. */
export function quantityText(item: ShoppingItem): string {
  return `${formatShoppingQuantity(Number(item.quantity))} ${item.unit ?? item.product?.unit_type ?? 'unité à vérifier'}`;
}

/** Le prix de la ligne quand il est connu, ou le rappel qu'une fusion l'a effacé (V11-05 D9). */
export function priceText(item: ShoppingItem): string | null {
  const price = linePriceOf(item);
  if (price !== null) return formatMoney(price);
  return item.line_price_review ? 'prix à revoir' : null;
}
