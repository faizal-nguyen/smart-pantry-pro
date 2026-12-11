import { useEffect } from 'react';
import { useStockInsights } from '@/hooks/useStockInsights';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { SectionHeader } from '../SectionHeader';
import { EmptyMeasures, MeasuresError, MeasuresLoading } from './InsightsParts';
import { plural, SOON_LABEL, stockCoverage, stockHorizon } from './insightsModel';

interface TileProps {
  emoji: string;
  value: number;
  label: string;
  detail: string;
  className: string;
}

/** Un chiffre du stock : le nombre en grand, ce qu'il compte, et sur quelle période ; lu d'une traite. */
function Tile({ emoji, value, label, detail, className }: TileProps) {
  return (
    <div className={cn('flex flex-col rounded-[26px] p-4', className)}>
      <Emoji name={emoji} size={30} />
      <p className="mt-3">
        <span className="block text-k40 font-extrabold leading-none tracking-[-0.03em] tabular-nums">{value}</span>
        <span className="mt-1 block text-k15 font-semibold leading-snug">{label}</span>
      </p>
      <p className="mt-1 text-k13 font-medium leading-snug">{detail}</p>
    </div>
  );
}

/** Le stock mesuré : ce qui est à utiliser dans la semaine, ce qui est en stock, et ce que ces chiffres laissent de côté. */
export function StockMeasures({ onSettled }: { onSettled?: () => void }) {
  const { status, insights, retry } = useStockInsights();
  useEffect(() => { if (status !== 'loading') onSettled?.(); }, [status, onSettled]);

  let body: React.ReactNode;
  if (status === 'loading') body = <MeasuresLoading label="Chargement de ton stock…" shapes={['h-[168px]']} />;
  else if (status === 'error' || !insights) body = <MeasuresError text="Impossible de lire ton stock pour le moment." onRetry={() => { void retry(); }} />;
  else if (insights.lotsInStock === 0) {
    body = (
      <EmptyMeasures emoji="package" title="Aucun produit en stock"
        text="Ces chiffres se calculent sur ton stock : ils apparaîtront avec ton premier produit."
        action={{ label: 'Ajouter au stock', to: '/pantry/inventory' }} />
    );
  } else {
    body = (
      <>
        <div className="grid grid-cols-2 gap-3 px-4">
          <Tile emoji="stopwatch" value={insights.expiringSoon} className="bg-amber text-amber-ink"
            label={`${plural(insights.expiringSoon, 'lot', 'lots')} ${SOON_LABEL}`} detail={stockHorizon(insights)} />
          <Tile emoji="package" value={insights.lotsInStock} className="bg-canvas text-ink"
            label={`${plural(insights.lotsInStock, 'lot', 'lots')} en stock`} detail="à quantité positive, à ce jour" />
        </div>
        <p className="px-5 pt-2.5 text-k13 leading-snug text-ink-3">{stockCoverage(insights)}</p>
      </>
    );
  }

  return (
    <section aria-labelledby="insights-stock" className="mt-2">
      <SectionHeader id="insights-stock" title="Ton stock" action={status === 'ready' && insights?.lotsInStock ? { label: 'Mon stock', to: '/pantry/inventory' } : undefined} />
      {body}
    </section>
  );
}
