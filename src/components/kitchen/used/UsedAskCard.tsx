import { useId, useState, type CSSProperties } from 'react';
import type { AskRow, UsedChoice } from '@/lib/cookingReview';
import { recipeText, takenText } from '@/lib/cookingReviewText';
import PackagingPrompt from '@/components/kitchen/PackagingPrompt';
import { asksPackaging, gaugeModel, usedResultText as resultText } from './usedReviewLogic';

interface UsedAskCardProps {
  row: AskRow;
  onChoice: (index: number, choice: UsedChoice | null) => void;
  onEdit: (index: number, opener: HTMLElement) => void;
  onPackagingSaved: (notice: string) => void;
}

/** « Il en reste combien ? »: as before, then down by quarters (a packaging) or by pieces. */
function Gauge({ row, step, onChoice }: { row: AskRow; step: number; onChoice: UsedAskCardProps['onChoice'] }) {
  const { lot } = row;
  const { levels, fill } = gaugeModel(row, step);
  return <div className="kitchen-used-gauge">
    {step < 1 && <span className="kitchen-used-jar" aria-hidden="true"><span style={{ '--used-level': fill } as CSSProperties} /></span>}
    <div className="kitchen-used-gauge-body">
      <div role="group" aria-label={`Ce qu’il reste de ${lot.product_name}`} className="kitchen-chips">
        {levels.map(level => <button key={level.level} type="button" className="kitchen-chip" aria-pressed={level.pressed}
          onClick={() => onChoice(row.index, level.choice)}>{level.label}</button>)}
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
  // Optional: what one packaging holds, so that next time the recipe's grams or litres convert.
  const askPackaging = !later && asksPackaging(row);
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
