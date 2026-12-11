import { forwardRef, useId } from 'react';
import { motion } from 'motion/react';
import type { WastePeriod, WasteSummary } from '@/lib/wasteSummary';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { spring } from '../motion';
import { categoryBars, costLine, periodLabel, PERIODS, plural, reasonBars, undatedLabel, type Bar } from './insightsModel';

export interface PeriodSwitchProps {
  period: WastePeriod;
  onChange: (period: WastePeriod) => void;
}

/** La période des chiffres, en contrôle segmenté (comme sur iOS) ; l'historique, lui, montre tout. */
export const PeriodSwitch = forwardRef<HTMLDivElement, PeriodSwitchProps>(function PeriodSwitch({ period, onChange }, ref) {
  const thumb = useId();
  return (
    <div ref={ref} role="group" aria-label="Période" className="mx-4 mb-3 grid grid-cols-2 rounded-full bg-canvas p-1">
      {PERIODS.map(option => {
        const selected = period === option.id;
        return (
          <button key={option.id} type="button" data-period={option.id} aria-pressed={selected} onClick={() => onChange(option.id)}
            className={cn('relative min-h-11 cursor-pointer rounded-full px-2 text-k15 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink/40',
              selected ? 'text-ink' : 'text-ink-3 hover:text-ink-2')}>
            {selected && (
              <motion.span layoutId={thumb} transition={spring} aria-hidden="true"
                className="absolute inset-0 rounded-full bg-thumb shadow-[0_1px_3px_rgba(16,16,20,0.12)]" />
            )}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
});

/** Le total de la période, ce qu'il laisse de côté, et son coût quand il est connu. */
export function LossTotal({ period, summary }: { period: WastePeriod; summary: WasteSummary }) {
  const cost = costLine(summary);
  return (
    <div className="mx-4 rounded-[26px] bg-canvas p-5">
      <div className="flex items-start justify-between gap-3">
        <p>
          <span className="block text-k40 font-extrabold leading-none tracking-[-0.03em] tabular-nums text-ink">{summary.count}</span>
          <span className="mt-1 block text-k15 font-semibold text-ink">{plural(summary.count, 'perte déclarée', 'pertes déclarées')}</span>
        </p>
        <Emoji name="wastebasket" size={40} className="shrink-0" />
      </div>
      <p className="mt-1 text-k13 font-medium text-ink-2">{periodLabel(period, summary)}</p>
      {summary.undatedCount > 0 && <p className="mt-0.5 text-k13 text-ink-3">{undatedLabel(summary.undatedCount)}</p>}
      <div className="mt-4 border-t border-line pt-3.5">
        <p className="text-k13 font-semibold text-ink-3">Coût connu</p>
        {cost.amount
          ? <p className="mt-0.5 text-k15 text-ink-2"><span className="text-k22 font-bold tabular-nums text-ink">{cost.amount}</span> {cost.note}</p>
          : <p className="mt-0.5 text-k15 text-ink-2">{cost.note}</p>}
      </div>
    </div>
  );
}

/** Des comptes en barres : la barre est décorative, la ligne dit le compte. */
function Bars({ id, title, bars }: { id: string; title: string; bars: Bar[] }) {
  const max = Math.max(1, ...bars.map(bar => bar.count));
  return (
    <section aria-labelledby={id} className="rounded-[26px] bg-elevated p-4 shadow-card ring-1 ring-line">
      <h3 id={id} className="text-k15 font-bold text-ink">{title}</h3>
      <ul className="mt-2.5 space-y-2.5">
        {bars.map(bar => (
          <li key={bar.key}>
            <div className="flex items-baseline justify-between gap-3 text-k14">
              <span className="min-w-0 break-words font-medium text-ink-2">{bar.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-ink">{bar.count}</span>
            </div>
            {/* La longueur est fixée ; seule l'entrée glisse (transform), sans animer la largeur. */}
            <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-canvas">
              <div className="h-full overflow-hidden rounded-full" style={{ width: `${(bar.count / max) * 100}%` }}>
                <motion.div className={cn('h-full w-full rounded-full', bar.tone)} initial={{ x: '-100%' }} animate={{ x: 0 }} transition={spring} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LossBreakdown({ summary }: { summary: WasteSummary }) {
  if (summary.count === 0) return null;
  return (
    <div className="mt-3 grid gap-3 px-4 sm:grid-cols-2">
      <Bars id="insights-reasons" title="Par motif" bars={reasonBars(summary)} />
      <Bars id="insights-categories" title="Par catégorie" bars={categoryBars(summary)} />
    </div>
  );
}
