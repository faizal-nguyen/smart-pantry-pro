import { useId } from 'react';
import type { StockLot } from '@smart/shared';
import { amountText } from '@/lib/cookingReviewText';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PACKAGING_CONTENT_UNITS as CONTENT_UNITS, replacedPackagingText, usePackagingPrompt } from './usePackagingPrompt';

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
  const id = useId();
  const { available, countUnit, presets, other, setOther, content, setContent, unit, setUnit, busy, error, save, submit, disabled } =
    usePackagingPrompt(lot, ingredientUnit, onSaved);
  if (!available) return null;
  return (
    <div role="group" aria-labelledby={`${id}-title`} className="kitchen-used-packaging">
      <p id={`${id}-title`}><strong>Facultatif :</strong> combien contient 1 {countUnit} ? La prochaine fois, je calculerai seul.
        {/* Review 2026-12-02: one packaging per product; the one it replaces is named. */}
        {lot.packaging && <> {replacedPackagingText(lot)}</>}
      </p>
      <div className="kitchen-chips">
        {presets.map(preset => <button key={`${preset.quantity}${preset.unit}`} type="button" className="kitchen-chip" disabled={disabled}
          aria-label={`1 ${countUnit} = ${amountText(preset.quantity, preset.unit)}`} onClick={() => void save(preset.quantity, preset.unit)}>{amountText(preset.quantity, preset.unit)}</button>)}
        <button type="button" className="kitchen-chip" aria-expanded={other} aria-controls={`${id}-form`} onClick={() => setOther(!other)}>Autre…</button>
        <button type="button" className="kitchen-used-link" onClick={onLater}>Plus tard</button>
      </div>
      {other && <form id={`${id}-form`} aria-label={`Conditionnement de ${lot.product_name}`} className="flex flex-wrap items-end gap-2" onSubmit={submit}>
        <label className="block space-y-1">Contenu de 1 {countUnit}
          <Input className="h-11 w-28" inputMode="decimal" value={content} disabled={disabled}
            aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
            onChange={event => setContent(event.target.value)} />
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
