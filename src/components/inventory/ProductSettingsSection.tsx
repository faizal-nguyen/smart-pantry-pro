import { useEffect, useState, type FormEvent } from 'react';
import { useProductSetting } from '@/hooks/useProductSetting';
import type { ProductSetting } from '@/services/pantryProductSettings';
import UnitSelect from '@/components/shopping/UnitSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Form { isStaple: boolean; quantity: string; unit: string }
const formOf = (setting: ProductSetting | null, defaultUnit: string): Form => ({
  isStaple: setting?.is_staple ?? false,
  quantity: setting?.min_quantity != null ? String(setting.min_quantity) : '',
  unit: setting?.min_unit ?? defaultUnit,
});

/**
 * V11-05 E3 (D4) — in the product sheet: a staple (always have some), and an optional minimum
 * with its unit. Saved for the account; the restock suggestions that use it come with E7.
 */
export default function ProductSettingsSection({ productId, defaultUnit }: { productId: string; defaultUnit: string }) {
  const setting = useProductSetting(productId);
  const [form, setForm] = useState<Form>(() => formOf(setting.setting, defaultUnit));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState<string | null>(null);
  // What was typed is kept; a setting read again (after a conflict or elsewhere) is shown once nothing is typed.
  useEffect(() => { if (!dirty) setForm(formOf(setting.setting, defaultUnit)); }, [setting.setting, defaultUnit, dirty]);
  const patch = (value: Partial<Form>) => { setForm(current => ({ ...current, ...value })); setDirty(true); setMessage(''); };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(null); setMessage('');
    const typed = form.quantity.trim();
    try {
      const saved = await setting.save({
        isStaple: form.isStaple,
        minimum: typed ? { quantity: Number(typed.replace(',', '.')), unit: form.unit } : null,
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
            <Button type="submit" className="min-h-11" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer le réglage'}</Button>
          </form>
        )}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </section>
  );
}
