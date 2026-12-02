import { useEffect, useState, type FormEvent } from 'react';
import { formatNumber, isPackagingUnit, samePackagingUnit } from '@smart/shared';
import { parseDecimalInput } from '@/lib/decimalInput';
import { useProductSetting } from '@/hooks/useProductSetting';
import type { ProductSetting } from '@/services/pantryProductSettings';
import UnitSelect from '@/components/shopping/UnitSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Form { isStaple: boolean; quantity: string; unit: string; openedDays: string; hidden: boolean; content: string; contentUnit: string }
/** V11-05 E9: what one packaging holds is a mass or a volume. */
const CONTENT_UNITS = ['g', 'kg', 'ml', 'cl', 'l'];
const MAX_CONTENT = 100000;
const formOf = (setting: ProductSetting | null, defaultUnit: string): Form => ({
  isStaple: setting?.is_staple ?? false,
  quantity: setting?.min_quantity != null ? String(setting.min_quantity) : '',
  unit: setting?.min_unit ?? defaultUnit,
  openedDays: setting?.opened_shelf_life_days != null ? String(setting.opened_shelf_life_days) : '',
  hidden: setting?.conservation_hidden === true,
  ...packagingFields(setting, defaultUnit),
});
/** A packaging saved in another unit than the lot's is not this field's: it starts empty, in grams. */
function packagingFields(setting: ProductSetting | null, defaultUnit: string): Pick<Form, 'content' | 'contentUnit'> {
  const own = setting?.equivalence_quantity != null && samePackagingUnit(setting.equivalence_count_unit, packagingUnitOf(setting, defaultUnit));
  return own ? { content: String(setting!.equivalence_quantity).replace('.', ','), contentUnit: setting!.equivalence_unit ?? 'g' } : { content: '', contentUnit: 'g' };
}
/**
 * The unit a packaging counts in: the lot's when it has no conversion of its own (review 2026-12-02:
 * a lot in boîtes must be able to replace a packaging saved in bouteilles), else the saved one.
 */
function packagingUnitOf(setting: ProductSetting | null, defaultUnit: string): string | null {
  return isPackagingUnit(defaultUnit) ? defaultUnit.trim() : setting?.equivalence_count_unit ?? null;
}

/**
 * V11-05 E3 (D4) — in the product sheet: a staple (always have some), and an optional minimum
 * with its unit. Saved for the account; the restock suggestions that use it come with E7. E4 adds
 * the account's duration after opening; E9 the packaging of a product counted in boîtes, bouteilles…
 */
export default function ProductSettingsSection({ productId, defaultUnit }: { productId: string; defaultUnit: string }) {
  const setting = useProductSetting(productId);
  const [form, setForm] = useState<Form>(() => formOf(setting.setting, defaultUnit));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState<string | null>(null);
  const [daysError, setDaysError] = useState<string | null>(null), [contentError, setContentError] = useState<string | null>(null);
  const countUnit = packagingUnitOf(setting.setting, defaultUnit);
  // One packaging per product: one saved in another unit is named, kept unless this one is entered.
  const saved = setting.setting;
  const savedElsewhere = countUnit && saved?.equivalence_count_unit && saved.equivalence_quantity != null && saved.equivalence_unit
    && !samePackagingUnit(saved.equivalence_count_unit, countUnit)
    ? `1 ${saved.equivalence_count_unit} = ${formatNumber(Number(saved.equivalence_quantity), { maximumFractionDigits: 3 })} ${saved.equivalence_unit}` : null;
  // What was typed is kept; a setting read again (after a conflict or elsewhere) is shown once nothing is typed.
  useEffect(() => { if (!dirty) setForm(formOf(setting.setting, defaultUnit)); }, [setting.setting, defaultUnit, dirty]);
  const patch = (value: Partial<Form>) => { setForm(current => ({ ...current, ...value })); setDirty(true); setMessage(''); if ('openedDays' in value) setDaysError(null); if ('content' in value) setContentError(null); };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const typed = form.quantity.trim(), days = form.openedDays.trim();
    // Said beside its field, before anything is sent (review 2026-12-01).
    if (days && !/^\d+$/.test(days) || days && (Number(days) < 1 || Number(days) > 365)) {
      setDaysError('Indique une durée de 1 à 365 jours, en jours entiers.');
      return;
    }
    // V11-05 E9: what one packaging holds, said beside its field too; empty, there is none.
    const content = form.content.trim(), contentAmount = parseDecimalInput(content) ?? Number.NaN;
    if (countUnit && content && !(Number.isFinite(contentAmount) && contentAmount > 0 && contentAmount <= MAX_CONTENT)) {
      setContentError('Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.');
      return;
    }
    setBusy(true); setError(null); setMessage('');
    try {
      const saved = await setting.save({
        isStaple: form.isStaple,
        minimum: typed ? { quantity: Number(typed.replace(',', '.')), unit: form.unit } : null,
        // V11-05 E4 (D3): the account's own duration after opening, and the marker hidden.
        openedDays: days ? Number(days) : null,
        hidden: form.hidden,
        // Empty, the field removes this unit's packaging; one saved in another unit is kept.
        ...(countUnit && (content || !savedElsewhere) ? { packaging: content ? { countUnit, quantity: contentAmount, unit: form.contentUnit } : null } : {}),
      });
      setDirty(false);
      setMessage(saved ? 'Réglage enregistré.' : 'Réglage retiré.');
    } catch (failure) {
      if (failure instanceof Error && failure.name === 'SettingConflictError') setDirty(false);
      setError(failure instanceof Error ? failure.message : 'Le réglage n’a pas pu être enregistré. Réessaie.');
    } finally { setBusy(false); }
  };

  return (
    <section aria-labelledby={`product-settings-${productId}`} className="space-y-3 border-t pt-3 text-sm">
      <h3 id={`product-settings-${productId}`} className="font-semibold">Réglages du produit</h3>
      {setting.isLoading ? <p role="status">Chargement du réglage…</p>
        : setting.isError ? <div role="alert" className="space-y-2"><p>Le réglage de ce produit ne peut pas être lu.</p>
            <Button className="min-h-11" variant="outline" onClick={() => void setting.refetch()}>Réessayer</Button></div>
        : !setting.available ? <p>Les réglages par produit ne sont pas encore disponibles. Réessaie un peu plus tard.</p>
        : (
          <form className="space-y-3" onSubmit={event => void save(event)}>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5" checked={form.isStaple} disabled={busy} onChange={event => patch({ isStaple: event.target.checked })} />
              Produit de base : toujours en avoir
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">Garder au moins (facultatif)
                <Input className="h-11" inputMode="decimal" value={form.quantity} disabled={busy} onChange={event => patch({ quantity: event.target.value })} />
              </label>
              <UnitSelect id={`min-unit-${productId}`} label="Unité du seuil" value={form.unit} disabled={busy} onChange={unit => patch({ unit })} />
            </div>
            <p className="text-xs text-muted-foreground">Quand il en manque, il est proposé dans « Mes courses ».</p>
            <fieldset className="space-y-2">
              <legend className="font-medium">Repère de conservation</legend>
              <label className="block space-y-1">Ma durée après ouverture (jours, facultatif)
                <Input className="h-11" inputMode="numeric" value={form.openedDays} disabled={busy} aria-invalid={daysError ? true : undefined}
                  aria-describedby={`opened-days-help-${productId}${daysError ? ` opened-days-error-${productId}` : ''}`}
                  onChange={event => patch({ openedDays: event.target.value })} />
              </label>
              {daysError && <p id={`opened-days-error-${productId}`} role="alert" className="text-sm text-destructive">{daysError}</p>}
              <p id={`opened-days-help-${productId}`} className="text-xs text-muted-foreground">Pour un lot ouvert, ta durée remplace celle du référentiel.</p>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="h-5 w-5" checked={form.hidden} disabled={busy} onChange={event => patch({ hidden: event.target.checked })} />
                Masquer le repère pour ce produit
              </label>
            </fieldset>
            {countUnit && (
              <fieldset className="space-y-2">
                <legend className="font-medium">Conditionnement</legend>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="block space-y-1">Contenu de 1 {countUnit}
                    <Input className="h-11 w-28" inputMode="decimal" value={form.content} disabled={busy} aria-invalid={contentError ? true : undefined}
                      aria-describedby={`packaging-help-${productId}${contentError ? ` packaging-error-${productId}` : ''}`}
                      onChange={event => patch({ content: event.target.value })} />
                  </label>
                  <label className="block space-y-1">Unité du contenu
                    <select className="block h-11 rounded-md border bg-background px-2" value={form.contentUnit} disabled={busy}
                      onChange={event => patch({ contentUnit: event.target.value })}>
                      {CONTENT_UNITS.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                    </select>
                  </label>
                </div>
                {contentError && <p id={`packaging-error-${productId}`} role="alert" className="text-sm text-destructive">{contentError}</p>}
                {savedElsewhere && <p className="text-xs">Enregistré pour ce produit : {savedElsewhere}. Une valeur pour 1 {countUnit} le remplace.</p>}
                <p id={`packaging-help-${productId}`} className="text-xs text-muted-foreground">
                  Ce que contient un emballage, lu sur l’étiquette. Il sert à cuisiner une recette en grammes ou en litres ; laisse vide pour ne pas en avoir.
                </p>
              </fieldset>
            )}
            <Button type="submit" className="min-h-11" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer le réglage'}</Button>
          </form>
        )}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </section>
  );
}
