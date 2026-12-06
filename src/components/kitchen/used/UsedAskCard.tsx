import { useId, useState, type CSSProperties } from 'react';
import { describeUnit, formatNumber, isPackagingUnit, samePackagingUnit } from '@smart/shared';
import { gaugeLevels, quarterLabel, type AskRow, type UsedChoice } from '@/lib/cookingReview';
import { recipeText, removedText, takenText } from '@/lib/cookingReviewText';
import PackagingPrompt from '@/components/kitchen/PackagingPrompt';

interface UsedAskCardProps {
  row: AskRow;
  onChoice: (index: number, choice: UsedChoice | null) => void;
  onEdit: (index: number, opener: HTMLElement) => void;
  onPackagingSaved: (notice: string) => void;
}

const exact = (value: number) => Math.round(value * 1e9) / 1e9;

/** What this ingredient takes, as the review settled it, in the unit of each lot: the truth whatever was picked. */
function resultText(row: AskRow): string {
  const taken = takenText(row.lines, removedText);
  return taken ? `Je retire ${taken}.` : 'Je n’y touche pas.';
}

/** « Il en reste combien ? »: as before, then down by quarters (a packaging) or by pieces. */
function Gauge({ row, step, onChoice }: { row: AskRow; step: number; onChoice: UsedAskCardProps['onChoice'] }) {
  const { lot, before } = row;
  // A level picked here, « Comme avant » once above what is left now; « Comme avant » when nothing is chosen;
  // none after an amount set in the sheet. A level picked out of the steps shown is added to them.
  const picked = row.choice?.kind === 'left' ? Math.min(row.choice.left, before) : row.choice ? null : before;
  const steps = gaugeLevels(before, step);
  const levels = picked == null || steps.includes(picked) ? steps : [...steps, picked].sort((a, b) => b - a);
  const left = exact(before - row.lines.filter(line => line.lot.id === lot.id).reduce((sum, line) => sum + line.taken, 0));
  const label = (level: number, index: number) => index === 0 ? 'Comme avant'
    : level === 0 ? (step === 1 ? 'Plus rien' : 'Vide') : step === 1 ? formatNumber(level, { maximumFractionDigits: 2 }) : quarterLabel(level);
  // The opened packaging, drawn at its level: 1 ¾ shows ¾, 1 shows full.
  const fill = left <= 0 ? 0 : exact(left % 1) || 1;
  return <div className="kitchen-used-gauge">
    {step < 1 && <span className="kitchen-used-jar" aria-hidden="true"><span style={{ '--used-level': fill } as CSSProperties} /></span>}
    <div className="kitchen-used-gauge-body">
      <div role="group" aria-label={`Ce qu’il reste de ${lot.product_name}`} className="kitchen-chips">
        {levels.map((level, index) => <button key={level} type="button" className="kitchen-chip" aria-pressed={picked === level}
          onClick={() => onChoice(row.index, index === 0 ? null : { kind: 'left', lot: lot.id, left: level })}>{label(level, index)}</button>)}
      </div>
      <p role="status" className="kitchen-used-result">{resultText(row)}</p>
    </div>
  </div>;
}

/**
 * V11-03 E5b: an ingredient in stock in a unit its recipe does not convert to. A lot counted in
 * packagings or pieces asks what is left (the gauge of B); a lot weighed or measured, an amount in
 * its unit (the sheet). Untouched by default, never blocking.
 */
export default function UsedAskCard({ row, onChoice, onEdit, onPackagingSaved }: UsedAskCardProps) {
  const id = useId();
  const [later, setLater] = useState(false);
  const { lot } = row;
  const dimension = describeUnit(row.unit)?.dimension;
  // Optional: what one packaging holds, so that next time the recipe's grams or litres convert.
  const askPackaging = !later && isPackagingUnit(lot.unit) && (dimension === 'mass' || dimension === 'volume')
    && !samePackagingUnit(lot.packaging?.count_unit, lot.unit);
  const taken = takenText(row.lines);
  return <section className="kitchen-used-ask" aria-labelledby={id}>
    <div className="kitchen-used-head">
      <h3 id={id} className="kitchen-used-title">{row.name}</h3>
      <span className="kitchen-used-tag">À préciser</span>
    </div>
    {row.step != null ? <>
      <p className="kitchen-used-question">La recette dit {recipeText(row)}, ton stock compte en {lot.unit}. <strong>Il en reste combien ?</strong></p>
      <Gauge row={row} step={row.step} onChoice={onChoice} />
    </> : <>
      <p className="kitchen-used-question">La recette dit {recipeText(row)}, ton stock compte {lot.product_name} en {lot.unit}.</p>
      <div role="group" aria-label={row.name} className="kitchen-chips">
        <button type="button" className="kitchen-chip" aria-pressed={!taken} onClick={() => onChoice(row.index, null)}>Je n’y touche pas</button>
        {/* The visible amount starts the name (WCAG 2.5.3). */}
        <button type="button" className="kitchen-chip" aria-pressed={!!taken} aria-label={taken ? `${taken}, préciser ${row.name}` : `Préciser ${row.name}`}
          onClick={event => onEdit(row.index, event.currentTarget)}>{taken || 'Préciser…'}</button>
      </div>
      <p role="status" className="kitchen-used-result">{resultText(row)}</p>
    </>}
    {askPackaging && <PackagingPrompt lot={lot} ingredientUnit={row.unit ?? ''} onSaved={onPackagingSaved} onLater={() => setLater(true)} />}
  </section>;
}
