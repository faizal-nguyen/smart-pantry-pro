import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from '@/components/ui/native-select';
import { ShoppingItem } from "@/hooks/useShoppingList";
import { useInventory } from "@/hooks/useInventory";
import { Autocomplete, AutocompleteSuggestion } from "@/components/ui/Autocomplete";
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useOwnedValue,removeOwnedValue } from '@/lib/ownedStorage';
import UnitSelect from './UnitSelect';
import { SHOPPING_AISLES, SHOPPING_PRICE_MAX, formatNumber, knownShoppingAisle, shoppingAisleOf } from '@smart/shared';

interface EditShoppingItemDialogProps {
  item: ShoppingItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, updates: {
    productName: string;
    quantity: number;
    unit: string;
    category: string;
    linePrice?: number | null;
    storeSection?: string;
  }) => Promise<unknown>;
  /** Refonte 2026-12-09 : « Retirer des courses » dans la fiche, quand l'écran n'offre pas d'autre accès au clavier. */
  onRemove?: () => void;
}

const CATEGORIES = [
  "Fruits/Légumes",
  "Viandes",
  "Produits laitiers",
  "Épicerie",
  "Surgelés",
  "Boissons",
  "Hygiène",
  "Autres"
];


const AISLE_NAMES = new Set(SHOPPING_AISLES.map(aisle => aisle.name));
const PRICE_REFUSED = `Indique un prix entre 0 et ${formatNumber(SHOPPING_PRICE_MAX)}\u00a0€, ou laisse le champ vide.`;

/** The line price typed (« 2,40 »): null when left empty (unknown), undefined when it is not a price in bounds. */
function parseLinePrice(text: string): number | null | undefined {
  const value = text.trim().replace(',', '.');
  if (!value) return null;
  if (!/^\d+(\.\d+)?$/.test(value)) return undefined;
  const price = Math.round(Number(value) * 100) / 100;
  return price <= SHOPPING_PRICE_MAX ? price : undefined;
}

/** V11-05 E6 (D8): what the row's aisle field says when no aisle of the list is chosen. */
function aisleHint(section: string, category: string | null | undefined): string | null {
  const chosen = section.trim();
  const deduced = shoppingAisleOf(null, category).name;
  if (!chosen) return `Rayon déduit : ${deduced}`;
  if (AISLE_NAMES.has(chosen)) return null;
  const known = knownShoppingAisle(chosen);
  return known ? `« ${chosen} » est rangé dans ${known.name}.` : `« ${chosen} » n’est plus un rayon : l’article est rangé dans ${deduced}.`;
}

const EditShoppingItemDialog = ({ 
  item, 
  open, 
  onOpenChange, 
  onSave,
  onRemove,
}: EditShoppingItemDialogProps) => {
  const [saving,setSaving] = useState(false);
  const [saveError,setSaveError] = useState<string|null>(null);
  const user=useAuthenticatedUser();
  // V11-05 E6: a draft of its own, the line price typed as text (empty = unknown); drafts saved before it are left aside.
  const draftName = `shopping-edit-e6:${item?.id}`;
  const fresh = {
    version:item?.stock_version ?? 0,
    productName:item?.product?.name ?? '',
    quantity:String(item?.quantity ?? 1),
    unit:item?.unit ?? item?.product?.unit_type ?? 'pièce',
    category:item?.product?.category ?? 'Autres',
    linePrice:item?.estimated_line_price === null || item?.estimated_line_price === undefined ? '' : formatNumber(Number(item.estimated_line_price),{ useGrouping:false }),
    storeSection:item?.store_section ?? '',
  };
  const [stored,saveFormData,storageError] = useOwnedValue(user.id,draftName,fresh);
  // A draft saved for an older version of the row (merged, checked, edited elsewhere since) is set aside:
  // it would bring back a price the base cleared for the new quantity.
  const formData = stored.version === fresh.version ? stored : fresh;
  const legacySection = formData.storeSection.trim() && !AISLE_NAMES.has(formData.storeSection.trim()) ? formData.storeSection.trim() : null;
  const sectionHint = aisleHint(formData.storeSection, item?.product?.category);
  const setFormData=(value:typeof formData)=>{ try { saveFormData(value); } catch (failure) { setSaveError((failure as Error).message); } };

  const { products, loadProducts } = useInventory();

  // Perf audit 2026-05-21 — useInventory() ne charge plus `products` au
  // mount. L'autocomplete en a besoin a l'ouverture du dialog.
  useEffect(() => { void loadProducts(); }, [loadProducts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!item || saving) return;
    setSaving(true); setSaveError(null);
    try {
      const quantity=Number(formData.quantity.replace(',','.'));
      if (!formData.quantity.trim() || !Number.isFinite(quantity) || quantity<=0 || quantity>1e9) throw new Error('Indique une quantité positive.');
      // The line price is sent only when it was changed: left as it is, a row to review stays so, and the
      // base clears a price that a new quantity or unit no longer matches.
      const priceChanged = formData.linePrice.trim() !== fresh.linePrice;
      const linePrice = priceChanged ? parseLinePrice(formData.linePrice) : null;
      if (linePrice === undefined) throw new Error(PRICE_REFUSED);
      const { productName,unit,category,storeSection } = formData;
      await onSave(item.id,{ productName,unit,category,storeSection,quantity,...(priceChanged ? { linePrice } : {}) });
      removeOwnedValue(user.id,draftName);removeOwnedValue(user.id,`shopping-edit:${item.id}`);onOpenChange(false);
    }
    catch (failure) { setSaveError(failure instanceof Error ? failure.message : 'Modification non confirmée.'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={value=>{ if (!saving) onOpenChange(value); }}>
      <DialogContent className="routine-dialog sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>{(saveError || storageError) && <p role="alert" className="text-destructive">{saveError || storageError}</p>}
          <DialogHeader>
            <DialogTitle>Modifier l'article</DialogTitle>
            <DialogDescription>
              Corrige les informations de ce produit dans tes courses.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="productName">Nom du produit</Label>
              <div className="relative">
                <Autocomplete
                  inputId="productName"
                  value={formData.productName}
                  onValueChange={(val) => setFormData({ ...formData, productName: val })}
                  suggestions={(products || []).map(p => ({
                    id: p.id,
                    label: p.name,
                    value: p.name,
                    section: p.category || 'Autres',
                    meta: p.unit_type || undefined,
                    payload: p
                  })) as AutocompleteSuggestion[]}
                  onSelect={(s) => setFormData({ ...formData, productName: s.value, unit: (s.meta as string) || formData.unit, category: s.payload?.category || formData.category })}
                  placeholder="Ex: Tomates"
                  className="relative"
                  inputClassName="w-full border rounded px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="quantity">Quantité</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="0"
                  step="any"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity:e.target.value })}
                  required
                />
              </div>

              {/* The shared units (V11-05); a row's unit outside the list stays selectable. */}
              <UnitSelect id="unit" label="Unité" value={formData.unit} onChange={(unit) => setFormData({ ...formData, unit })} />

            </div>

            <div className="grid gap-2">
              <Label htmlFor="category">Catégorie</Label>
              <NativeSelect value={formData.category} 
                onValueChange={(value) => setFormData({ ...formData, category: value })} id="category">
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </NativeSelect>
            </div>

            {/* V11-05 E6 (D8): the shared aisles; none chosen, the list deduces it from the category. A native
                select opens the system picker on phones. An older name stays as it is until another is chosen. */}
            <div className="grid gap-2">
              <Label htmlFor="storeSection">Rayon du magasin</Label>
              <select
                id="storeSection"
                className="h-11 w-full rounded-md border bg-background px-2"
                value={formData.storeSection.trim()}
                aria-describedby={sectionHint ? 'storeSection-hint' : undefined}
                onChange={(e) => setFormData({ ...formData, storeSection: e.target.value })}
              >
                <option value="">Selon la catégorie</option>
                {SHOPPING_AISLES.map((aisle) => <option key={aisle.key} value={aisle.name}>{aisle.name}</option>)}
                {legacySection && <optgroup label="Rayon actuel"><option value={legacySection}>{legacySection}</option></optgroup>}
              </select>
              {sectionHint && <p id="storeSection-hint" className="text-xs text-muted-foreground">{sectionHint}</p>}
            </div>

            {/* V11-05 E6 (D9): the price of the whole line; empty means unknown, never 0. */}
            <div className="grid gap-2">
              <Label htmlFor="linePrice">Prix de la ligne (€)</Label>
              <Input
                id="linePrice"
                inputMode="decimal"
                autoComplete="off"
                value={formData.linePrice}
                onChange={(e) => setFormData({ ...formData, linePrice: e.target.value })}
                placeholder="Inconnu"
                aria-describedby={item?.line_price_review ? 'linePrice-hint linePrice-review' : 'linePrice-hint'}
              />
              <p id="linePrice-hint" className="text-xs text-muted-foreground">Pour toute la quantité. Laisse vide si tu ne le connais pas.</p>
              {item?.line_price_review && <p id="linePrice-review" className="kitchen-shopping-price-review text-xs">Prix à revoir : la quantité a changé depuis qu’il a été noté.</p>}
            </div>
          </div>

          <DialogFooter>
            {onRemove && (
              <Button type="button" variant="ghost" className="text-destructive sm:mr-auto" disabled={saving}
                onClick={() => { onOpenChange(false); onRemove(); }}>
                Retirer des courses
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button disabled={saving || !!storageError} type="submit">
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditShoppingItemDialog;
