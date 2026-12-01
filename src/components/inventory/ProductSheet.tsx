/**
 * ProductSheet — what the stock knows about one product: the photo kept by
 * its owner, the brand, the lot, and the Open Food Facts details (Nutri-Score,
 * NOVA, allergens, ingredients) with their credit, as the ODbL licence asks.
 */
import { pantryDateLabel, type ConservationHint } from '@smart/shared';
import { hintDuration, hintLabel, hintStart } from '@/lib/conservationText';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { InventoryItem } from '@/hooks/useInventory';
import NutriScoreBadge from './NutriScoreBadge';
import ProductSettingsSection from './ProductSettingsSection';

const NOVA_GROUPS: Record<number, string> = {
  1: 'aliment pas ou peu transformé',
  2: 'ingrédient culinaire transformé',
  3: 'aliment transformé',
  4: 'produit ultra-transformé',
};
const ALLERGENS: Record<string, string> = {
  'en:gluten': 'gluten', 'en:crustaceans': 'crustacés', 'en:eggs': 'œufs', 'en:fish': 'poisson', 'en:peanuts': 'arachides',
  'en:soybeans': 'soja', 'en:milk': 'lait', 'en:nuts': 'fruits à coque', 'en:celery': 'céleri', 'en:mustard': 'moutarde',
  'en:sesame-seeds': 'sésame', 'en:sulphur-dioxide-and-sulphites': 'sulfites', 'en:lupin': 'lupin', 'en:molluscs': 'mollusques',
};
const allergenName = (tag: string) => ALLERGENS[tag] ?? tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');

interface ProductSheetProps {
  item: InventoryItem;
  photoUrl?: string;
  now: Date;
  /** V11-05 E4: the conservation marker of the lot (none with a written date). */
  hint?: ConservationHint | null;
  onClose: () => void;
  /** Opens the correction of the lot, to write the date of its pack. */
  onEditDate?: () => void;
}

/** V11-05 E4 (D1, D3): the marker in full: its range, where it starts from, its source or the account's own duration. */
function ConservationSection({ hint, now, onEditDate }: { hint: ConservationHint; now: Date; onEditDate?: () => void }) {
  return (
    <section aria-labelledby="product-sheet-conservation" className="space-y-2 border-t pt-3 text-sm">
      <h3 id="product-sheet-conservation" className="font-semibold">Repère de conservation</h3>
      <p>{hintLabel(hint, now)}</p>
      <p>Estimation {hintStart(hint)} : {hintDuration(hint)}{hint.state === 'opened' ? ' après ouverture' : ''}.
        {hint.state === 'if_unopened' && ' Ouverture inconnue : calculé comme si le lot n’était pas ouvert.'}</p>
      {hint.source
        ? <p>Source : <a className="underline" href={hint.source.url} target="_blank" rel="noreferrer">{hint.source.title}</a> — {hint.source.line}.</p>
        : <p>Ta durée après ouverture, réglée pour ce produit.</p>}
      {hint.place === 'freezer' && <p>Au congélateur, le repère porte sur la qualité : un aliment gardé à -18 °C reste sûr.</p>}
      <p className="text-xs text-muted-foreground">Ce repère est une estimation : il ne certifie pas l’état du lot. L’étiquette prime. Référentiel {hint.version}.</p>
      {onEditDate && <Button type="button" variant="outline" className="min-h-11" onClick={onEditDate}>Saisir la date de l’emballage</Button>}
    </section>
  );
}

export default function ProductSheet({ item, photoUrl, now, hint, onClose, onEditDate }: ProductSheetProps) {
  const product = item.product;
  const name = product?.name ?? 'Produit';
  const scores = product?.nutrition_json?.scores;
  const allergens = product?.allergens_json?.allergensTags ?? [];
  const offCode = product?.enrichment_status === 'enriched' ? product.off_product_code : null;
  const quantity = Number.isFinite(item.quantity) ? `${item.quantity} ${item.unit ?? product?.unit_type ?? ''}`.trim() : 'à vérifier';
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg min-w-0 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words">{name}</DialogTitle>
          <DialogDescription>{product?.brand ? `Marque : ${product.brand}` : 'Fiche du produit'}</DialogDescription>
        </DialogHeader>
        {photoUrl && <img src={photoUrl} alt={`Photo de ${name}`} className="max-h-[50vh] w-full rounded-lg bg-muted object-contain" />}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Quantité</dt><dd>{quantity}</dd>
          <dt className="text-muted-foreground">Date</dt><dd>{item.expiry_date || !hint ? pantryDateLabel(item.expiry_date, now) : 'Non renseignée (repère ci-dessous)'}</dd>
          {item.opened_at && <><dt className="text-muted-foreground">Ouvert le</dt><dd>{item.opened_at.split('-').reverse().join('/')}</dd></>}
          <dt className="text-muted-foreground">Zone</dt><dd>{item.location || 'non renseignée'}</dd>
          {product?.barcode && <><dt className="text-muted-foreground">Code-barres</dt><dd>{product.barcode}</dd></>}
        </dl>
        {item.notes?.trim() && <section className="border-t pt-3 text-sm" aria-label="Notes du stock">
          <h3 className="font-semibold">À propos de ce lot</h3>
          <p className="whitespace-pre-wrap break-words">{item.notes}</p>
        </section>}
        {hint && <ConservationSection hint={hint} now={now} onEditDate={onEditDate} />}
        <ProductSettingsSection productId={item.product_id} defaultUnit={item.unit ?? product?.unit_type ?? ''} />
        {offCode ? (
          <section aria-labelledby="product-sheet-off" className="space-y-2 border-t pt-3 text-sm">
            <h3 id="product-sheet-off" className="font-semibold">Infos Open Food Facts</h3>
            {scores?.nutriScore && scores.nutriScore !== 'unknown' && <p>Nutri-Score <NutriScoreBadge grade={scores.nutriScore} /></p>}
            {scores?.novaGroup && <p>NOVA {scores.novaGroup} : {NOVA_GROUPS[scores.novaGroup]}</p>}
            {allergens.length > 0 && <p>Allergènes : {allergens.map(allergenName).join(', ')}</p>}
            {product?.ingredients_text && <p><span className="text-muted-foreground">Ingrédients : </span>{product.ingredients_text}</p>}
            <p className="text-xs text-muted-foreground">
              Source : <a className="underline" href={`https://world.openfoodfacts.org/product/${encodeURIComponent(offCode)}`} target="_blank" rel="noreferrer">Open Food Facts</a>, licence ODbL.
            </p>
          </section>
        ) : (product?.brand || product?.barcode) ? (
          <p className="border-t pt-3 text-sm text-muted-foreground">Open Food Facts ne connaît pas encore ce produit : pas de Nutri-Score ni d’allergènes à afficher.</p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
