import { useId, useState } from 'react';
import type { StockLot } from '@smart/shared';
import type { AskRow, UsedChoice } from '@/lib/cookingReview';
import { amountText, recipeText, takenText } from '@/lib/cookingReviewText';
import { asksPackaging, gaugeModel, usedResultText } from '@/components/kitchen/used/usedReviewLogic';
import { PACKAGING_CONTENT_UNITS, replacedPackagingText, usePackagingPrompt } from '@/components/kitchen/usePackagingPrompt';
import { Pressable } from '../Pressable';
import { reviewChip } from './cookingLook';

export interface ReviewAskCardProps {
  row: AskRow;
  onChoice: (index: number, choice: UsedChoice | null) => void;
  onEdit: (index: number, opener: HTMLElement) => void;
  onPackagingSaved: (notice: string) => void;
}

/** Le pot ouvert, dessiné à son niveau : 1 ¾ montre ¾, 1 le montre plein. */
function Jar({ fill }: { fill: number }) {
  return (
    <span aria-hidden="true" className="relative mt-1 h-14 w-10 shrink-0 overflow-hidden rounded-[12px] border-2 border-ink/15 bg-elevated">
      <span className="absolute inset-0 origin-bottom bg-amber-ink/60 transition-transform duration-300 motion-reduce:transition-none" style={{ transform: `scaleY(${fill})` }} />
    </span>
  );
}

/**
 * Un ingrédient en stock dans une unité que la recette ne convertit pas (V11-03 E5b) : compté en
 * emballages ou en pièces, « Il en reste combien ? » ; pesé ou mesuré, une quantité dans son unité, dans
 * la feuille. Rien n'y touche par défaut, rien ne bloque.
 */
export function ReviewAskCard({ row, onChoice, onEdit, onPackagingSaved }: ReviewAskCardProps) {
  const id = useId();
  const [later, setLater] = useState(false);
  const { lot } = row;
  const taken = takenText(row.lines);
  return (
    <section aria-labelledby={id} className="mt-4 rounded-[28px] bg-amber/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 id={id} className="min-w-0 break-words text-k17 font-bold text-ink">{row.name}</h3>
        <span className="shrink-0 rounded-full bg-elevated px-2.5 py-1 text-k12 font-bold text-amber-ink">À préciser</span>
      </div>
      {row.step != null ? (
        <>
          <p className="mt-1 text-k15 text-ink-2">La recette dit {recipeText(row)}, ton stock compte en {lot.unit}. <strong className="text-ink">Il en reste combien ?</strong></p>
          <Gauge row={row} step={row.step} onChoice={onChoice} />
        </>
      ) : (
        <>
          <p className="mt-1 text-k15 text-ink-2">La recette dit {recipeText(row)}, ton stock compte {lot.product_name} en {lot.unit}.</p>
          <div role="group" aria-label={row.name} className="mt-3 flex flex-wrap gap-2">
            <button type="button" aria-pressed={!taken} onClick={() => onChoice(row.index, null)} className={reviewChip(!taken)}>Je n’y touche pas</button>
            {/* La quantité visible commence le nom (WCAG 2.5.3). */}
            <button type="button" aria-pressed={!!taken} aria-label={taken ? `${taken}, préciser ${row.name}` : `Préciser ${row.name}`}
              onClick={event => onEdit(row.index, event.currentTarget)} className={reviewChip(!!taken)}>{taken || 'Préciser…'}</button>
          </div>
          <p role="status" className="mt-2 text-k14 font-semibold text-ink-2">{usedResultText(row)}</p>
        </>
      )}
      {!later && asksPackaging(row) && <PackagingQuestion lot={lot} ingredientUnit={row.unit ?? ''} onSaved={onPackagingSaved} onLater={() => setLater(true)} />}
    </section>
  );
}

function Gauge({ row, step, onChoice }: { row: AskRow; step: number; onChoice: ReviewAskCardProps['onChoice'] }) {
  const { levels, fill } = gaugeModel(row, step);
  return (
    <div className="mt-3 flex items-start gap-3">
      {step < 1 && <Jar fill={fill} />}
      <div className="min-w-0 flex-1">
        <div role="group" aria-label={`Ce qu’il reste de ${row.lot.product_name}`} className="flex flex-wrap gap-2">
          {levels.map(level => (
            <button key={level.level} type="button" aria-pressed={level.pressed} onClick={() => onChoice(row.index, level.choice)} className={reviewChip(level.pressed)}>{level.label}</button>
          ))}
        </div>
        <p role="status" className="mt-2 text-k14 font-semibold text-ink-2">{usedResultText(row)}</p>
      </div>
    </div>
  );
}

/** Facultatif : ce que contient un emballage, enregistré pour le produit ; la prochaine fois, la recette convertit seule. */
function PackagingQuestion({ lot, ingredientUnit, onSaved, onLater }: { lot: StockLot; ingredientUnit: string; onSaved: (notice: string) => void; onLater: () => void }) {
  const id = useId();
  const p = usePackagingPrompt(lot, ingredientUnit, onSaved);
  if (!p.available) return null;
  const replaced = replacedPackagingText(lot);
  return (
    <div role="group" aria-labelledby={`${id}-title`} className="mt-4 rounded-[22px] bg-elevated/80 p-3">
      <p id={`${id}-title`} className="text-k14 text-ink-2"><strong className="text-ink">Facultatif :</strong> combien contient 1 {p.countUnit} ? La prochaine fois, je calculerai seul.{replaced && <> {replaced}</>}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {p.presets.map(preset => (
          <button key={`${preset.quantity}${preset.unit}`} type="button" disabled={p.disabled} aria-label={`1 ${p.countUnit} = ${amountText(preset.quantity, preset.unit)}`}
            onClick={() => void p.save(preset.quantity, preset.unit)} className={reviewChip(false)}>{amountText(preset.quantity, preset.unit)}</button>
        ))}
        <button type="button" aria-expanded={p.other} aria-controls={`${id}-form`} onClick={() => p.setOther(!p.other)} className={reviewChip(p.other)}>Autre…</button>
        <button type="button" onClick={onLater} className="min-h-11 rounded-full px-2 text-k14 font-semibold text-ink-3 underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ink/40">Plus tard</button>
      </div>
      {p.other && (
        <form id={`${id}-form`} aria-label={`Conditionnement de ${lot.product_name}`} onSubmit={p.submit} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="block text-k13 font-semibold text-ink-2">Contenu de 1 {p.countUnit}
            <input inputMode="decimal" value={p.content} disabled={p.disabled} onChange={event => p.setContent(event.target.value)}
              aria-invalid={p.error ? true : undefined} aria-describedby={p.error ? `${id}-error` : undefined}
              className="mt-1 block h-11 w-28 rounded-[14px] bg-canvas px-3 text-k16 font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40" />
          </label>
          <label className="block text-k13 font-semibold text-ink-2">Unité du contenu
            <select value={p.unit} disabled={p.busy} onChange={event => p.setUnit(event.target.value)}
              className="mt-1 block h-11 rounded-[14px] bg-canvas px-2 text-k16 font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40">
              {PACKAGING_CONTENT_UNITS.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <Pressable type="submit" disabled={p.disabled} className="h-11 rounded-full bg-ink px-4 text-k14 font-bold text-page disabled:opacity-50">
            {p.busy ? 'Enregistrement…' : 'Enregistrer le conditionnement'}
          </Pressable>
        </form>
      )}
      {p.error && <p id={`${id}-error`} role="alert" className="mt-2 text-k14 font-semibold text-rose-ink">{p.error}</p>}
      <p className="mt-2 text-k12 text-ink-3">Lu sur l’étiquette ; enregistré pour ce produit, modifiable dans sa fiche.</p>
    </div>
  );
}
