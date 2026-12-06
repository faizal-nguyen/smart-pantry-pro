import { useId, useState, type FormEvent } from 'react';
import { describeUnit, formatNumber, type StockLot } from '@smart/shared';
import { parseDecimalInput } from '@/lib/decimalInput';
import { amountText } from '@/lib/cookingReviewText';
import { useProductSetting } from '@/hooks/useProductSetting';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const CONTENT_UNITS = ['g', 'kg', 'ml', 'cl', 'l'];
const MAX_CONTENT = 100000;
// The usual sizes, one tap each (V11-03 E5b); any other is typed under « Autre… ».
const PRESETS: Record<'mass' | 'volume', Array<{ quantity: number; unit: string }>> = {
  mass: [{ quantity: 250, unit: 'g' }, { quantity: 400, unit: 'g' }, { quantity: 500, unit: 'g' }, { quantity: 1, unit: 'kg' }],
  volume: [{ quantity: 50, unit: 'cl' }, { quantity: 75, unit: 'cl' }, { quantity: 1, unit: 'l' }],
};

/**
 * V11-05 E9 (D11), optional since V11-03 E5b: a lot counted in a packaging (« 1 bouteille ») meets an
 * ingredient in grams or litres. What one packaging holds is saved as the product's setting, with
 * what it already holds, then the stock is checked again: next time the recipe converts. Never
 * guessed, never required; nothing is shown when the product's setting cannot be read here.
 */
interface PackagingPromptProps {
  lot: StockLot;
  ingredientUnit: string;
  onSaved: (notice: string) => void;
  /** « Plus tard »: the question folds away for this review. */
  onLater: () => void;
}

export default function PackagingPrompt({ lot, ingredientUnit, onSaved, onLater }: PackagingPromptProps) {
  const setting = useProductSetting(lot.product_id);
  const id = useId();
  const countUnit = (lot.unit ?? '').trim();
  const dimension = describeUnit(ingredientUnit)?.dimension === 'volume' ? 'volume' : 'mass';
  const [other, setOther] = useState(false);
  const [content, setContent] = useState('');
  const [unit, setUnit] = useState(dimension === 'volume' ? 'cl' : 'g');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  if (!setting.available || setting.isError) return null;
  const save = async (amount: number, contentUnit: string) => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const saved = setting.setting;
      await setting.save({
        isStaple: saved?.is_staple ?? false,
        minimum: saved?.min_quantity != null && saved.min_unit ? { quantity: Number(saved.min_quantity), unit: saved.min_unit } : null,
        packaging: { countUnit, quantity: amount, unit: contentUnit },
      });
      onSaved(`Conditionnement enregistré : 1 ${countUnit} de ${lot.product_name} = ${formatNumber(amount, { maximumFractionDigits: 3 })} ${contentUnit}.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le conditionnement n’a pas pu être enregistré. Réessaie.');
    } finally { setBusy(false); }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const amount = parseDecimalInput(content) ?? Number.NaN;
    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_CONTENT) {
      setError('Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.');
      return;
    }
    void save(amount, unit);
  };
  const disabled = busy || setting.isLoading;
  return (
    <div role="group" aria-labelledby={`${id}-title`} className="kitchen-used-packaging">
      <p id={`${id}-title`}><strong>Facultatif :</strong> combien contient 1 {countUnit} ? La prochaine fois, je calculerai seul.
        {/* Review 2026-12-02: one packaging per product; the one it replaces is named. */}
        {lot.packaging && <> Il remplace « 1 {lot.packaging.count_unit} = {formatNumber(lot.packaging.quantity, { maximumFractionDigits: 3 })} {lot.packaging.unit} », enregistré pour ce produit.</>}
      </p>
      <div className="kitchen-chips">
        {PRESETS[dimension].map(preset => <button key={`${preset.quantity}${preset.unit}`} type="button" className="kitchen-chip" disabled={disabled}
          aria-label={`1 ${countUnit} = ${amountText(preset.quantity, preset.unit)}`} onClick={() => void save(preset.quantity, preset.unit)}>{amountText(preset.quantity, preset.unit)}</button>)}
        <button type="button" className="kitchen-chip" aria-expanded={other} aria-controls={`${id}-form`} onClick={() => setOther(!other)}>Autre…</button>
        <button type="button" className="kitchen-used-link" onClick={onLater}>Plus tard</button>
      </div>
      {other && <form id={`${id}-form`} aria-label={`Conditionnement de ${lot.product_name}`} className="flex flex-wrap items-end gap-2" onSubmit={submit}>
        <label className="block space-y-1">Contenu de 1 {countUnit}
          <Input className="h-11 w-28" inputMode="decimal" value={content} disabled={disabled}
            aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
            onChange={event => { setContent(event.target.value); setError(null); }} />
        </label>
        <label className="block space-y-1">Unité du contenu
          <select className="block h-11 rounded-md border bg-background px-2" value={unit} disabled={busy} onChange={event => setUnit(event.target.value)}>
            {CONTENT_UNITS.map(option => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <Button type="submit" className="min-h-11" variant="outline" disabled={disabled}>
          {busy ? 'Enregistrement…' : 'Enregistrer le conditionnement'}
        </Button>
      </form>}
      {error && <p id={`${id}-error`} role="alert" className="text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">Lu sur l’étiquette ; enregistré pour ce produit, modifiable dans sa fiche.</p>
    </div>
  );
}
