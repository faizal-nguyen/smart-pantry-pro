import { useState, type FormEvent } from 'react';
import { describeUnit, formatNumber, type StockLot } from '@smart/shared';
import { parseDecimalInput } from '@/lib/decimalInput';
import { useProductSetting } from '@/hooks/useProductSetting';

export const PACKAGING_CONTENT_UNITS = ['g', 'kg', 'ml', 'cl', 'l'];
const MAX_CONTENT = 100000;
// The usual sizes, one tap each (V11-03 E5b); any other is typed under « Autre… ».
const PRESETS: Record<'mass' | 'volume', Array<{ quantity: number; unit: string }>> = {
  mass: [{ quantity: 250, unit: 'g' }, { quantity: 400, unit: 'g' }, { quantity: 500, unit: 'g' }, { quantity: 1, unit: 'kg' }],
  volume: [{ quantity: 50, unit: 'cl' }, { quantity: 75, unit: 'cl' }, { quantity: 1, unit: 'l' }],
};

/** « Il remplace « 1 boîte = 400 g », enregistré pour ce produit. »: one packaging per product, the one it replaces named. */
export function replacedPackagingText(lot: StockLot): string | null {
  return lot.packaging ? `Il remplace « 1 ${lot.packaging.count_unit} = ${formatNumber(lot.packaging.quantity, { maximumFractionDigits: 3 })} ${lot.packaging.unit} », enregistré pour ce produit.` : null;
}

/**
 * V11-05 E9 (D11), optional since V11-03 E5b — what one packaging holds, saved as the product's setting:
 * the logic of the former `PackagingPrompt` (removed with the old interface, 2026-12-12), used by the cooking mode. `available` is false
 * when the product's setting cannot be read here: nothing is asked then.
 */
export function usePackagingPrompt(lot: StockLot, ingredientUnit: string, onSaved: (notice: string) => void) {
  const setting = useProductSetting(lot.product_id);
  const countUnit = (lot.unit ?? '').trim();
  const dimension = describeUnit(ingredientUnit)?.dimension === 'volume' ? 'volume' : 'mass';
  const [other, setOther] = useState(false);
  const [content, setContent] = useState('');
  const [unit, setUnit] = useState(dimension === 'volume' ? 'cl' : 'g');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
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
  return {
    available: setting.available && !setting.isError,
    countUnit, presets: PRESETS[dimension], other, setOther, content,
    setContent: (value: string) => { setContent(value); setError(null); },
    unit, setUnit, busy, error, save, submit,
    disabled: busy || setting.isLoading,
  };
}
