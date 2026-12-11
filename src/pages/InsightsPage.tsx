import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { InsightsDashboard, WasteSection } from '@/components/insights';
import KitchenPageHeader from '@/components/layout/KitchenPageHeader';
import { useUiV2 } from '@/hooks/useUiVersion';

// Nouvelle interface : « Mes analyses », chargé à la demande.
const InsightsScreen = lazy(() => import('@/components/kitchen-ui/insights/InsightsScreen'));

/** « Mes analyses » : celui de la nouvelle interface, ou l'écran actuel tant que l'ancienne est choisie. */
export default function InsightsPage() {
  if (useUiV2()) {
    return (
      <Suspense fallback={<p role="status" className="px-4 pt-6 text-sm">Chargement…</p>}>
        <InsightsScreen />
      </Suspense>
    );
  }
  return <LegacyInsightsPage />;
}

/** V11-06 E1b: « Mes analyses », the stock measures and the declared losses on one page (D1). */
function LegacyInsightsPage() {
  const { hash } = useLocation();
  const [stockSettled, setStockSettled] = useState(false);
  const [lossesSettled, setLossesSettled] = useState(false);
  const settleStock = useCallback(() => setStockSettled(true), []);
  const settleLosses = useCallback(() => setLossesSettled(true), []);
  // `/insights/waste` and « Voir mes pertes » lead to #pertes. The stock above it changes height
  // when it loads: scroll only once both sections have answered, or the section lands off screen.
  useEffect(() => {
    if (hash === '#pertes' && stockSettled && lossesSettled) document.getElementById('pertes')?.scrollIntoView({ block: 'start' });
  }, [hash, stockSettled, lossesSettled]);

  return <div className="culinary-page kitchen-page kitchen-insights-page">
    <KitchenPageHeader title="Mes analyses" description="Ce que ton stock et tes pertes déclarées permettent de mesurer." />
    <section aria-labelledby="stock-title" className="space-y-4">
      <h2 id="stock-title" className="kitchen-section-title">Stock</h2>
      <InsightsDashboard onSettled={settleStock} />
    </section>
    <WasteSection onSettled={settleLosses} />
  </div>;
}
