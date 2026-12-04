import { useState, type FormEvent, type ReactNode } from 'react';
import { describeUnit, formatNumber, type StockLot } from '@smart/shared';
import { parseDecimalInput } from '@/lib/decimalInput';
import { useProductSetting } from '@/hooks/useProductSetting';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const CONTENT_UNITS = ['g', 'kg', 'ml', 'cl', 'l'];
const MAX_CONTENT = 100000;

/**
 * V11-05 E9 (D11) — asked where it is needed: a lot counted in a packaging (« 1 boîte ») meets an
 * ingredient in grams or litres. What one packaging holds is saved as the product's setting, with
 * what it already holds, then the stock is checked again. Never guessed.
 */
interface PackagingPromptProps {
  lot: StockLot;
  ingredientUnit: string;
  onSaved: (notice: string) => void;
  /** Shown instead when the product's setting cannot be read or saved here. */
  fallback?: ReactNode;
}

export default function PackagingPrompt({ lot, ingredientUnit, onSaved, fallback = null }: PackagingPromptProps) {
  const setting = useProductSetting(lot.product_id);
  const countUnit = (lot.unit ?? '').trim();
  const [content, setContent] = useState('');
  const [unit, setUnit] = useState(describeUnit(ingredientUnit)?.dimension === 'volume' ? 'cl' : 'g');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  if (!setting.available || setting.isError) return <>{fallback}</>;
  const id = `packaging-${lot.id}`;
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const amount = parseDecimalInput(content) ?? Number.NaN;
    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_CONTENT) {
      setError('Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.');
      return;
    }
    setBusy(true); setError(null);
    try {
      const saved = setting.setting;
      await setting.save({
        isStaple: saved?.is_staple ?? false,
        minimum: saved?.min_quantity != null && saved.min_unit ? { quantity: Number(saved.min_quantity), unit: saved.min_unit } : null,
        packaging: { countUnit, quantity: amount, unit },
      });
      onSaved(`Conditionnement enregistré : 1 ${countUnit} de ${lot.product_name} = ${formatNumber(amount, { maximumFractionDigits: 3 })} ${unit}.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le conditionnement n’a pas pu être enregistré. Réessaie.');
    } finally { setBusy(false); }
  };
  return (
    <form aria-label={`Conditionnement de ${lot.product_name}`} className="space-y-2 rounded-lg border border-dashed p-3 text-sm" onSubmit={event => void save(event)}>
      <p role="status">Ton stock compte {lot.product_name} en {countUnit} : combien contient 1 {countUnit} ?
        {/* Review 2026-12-02: one packaging per product; the one it replaces is named. */}
        {lot.packaging && <> Il remplace « 1 {lot.packaging.count_unit} = {formatNumber(lot.packaging.quantity, { maximumFractionDigits: 3 })} {lot.packaging.unit} », enregistré pour ce produit.</>}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="block space-y-1">Contenu de 1 {countUnit}
          <Input className="h-11 w-28" inputMode="decimal" value={content} disabled={busy || setting.isLoading}
            aria-invalid={error ? true : undefined} aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
            onChange={event => { setContent(event.target.value); setError(null); }} />
        </label>
        <label className="block space-y-1">Unité du contenu
          <select className="block h-11 rounded-md border bg-background px-2" value={unit} disabled={busy} onChange={event => setUnit(event.target.value)}>
            {CONTENT_UNITS.map(option => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <Button type="submit" className="min-h-11" variant="outline" disabled={busy || setting.isLoading}>
          {busy ? 'Enregistrement…' : 'Enregistrer le conditionnement'}
        </Button>
      </div>
      {error && <p id={`${id}-error`} role="alert" className="text-destructive">{error}</p>}
      <p id={`${id}-help`} className="text-xs text-muted-foreground">Lu sur l’étiquette ; enregistré pour ce produit, modifiable dans sa fiche.</p>
    </form>
  );
}
