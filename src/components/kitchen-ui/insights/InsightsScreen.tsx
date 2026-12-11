import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { LargeTitle } from '../LargeTitle';
import { LossesSection } from './LossesSection';
import { StockMeasures } from './StockMeasures';

/** D'où l'on vient : la déclaration d'une perte dans le stock (`state.from`), sinon le Profil. */
function backLink(state: unknown): { label: string; to: string } {
  const from = typeof state === 'object' && state && 'from' in state ? (state as { from: unknown }).from : null;
  return from === 'stock' ? { label: 'Stock', to: '/pantry/inventory' } : { label: 'Profil', to: '/settings' };
}

/** `/insights` dans la nouvelle interface : ce que ton stock et tes pertes déclarées permettent de mesurer. */
export default function InsightsScreen() {
  const { hash, state } = useLocation();
  const back = backLink(state);
  const [stockSettled, setStockSettled] = useState(false);
  const [lossesSettled, setLossesSettled] = useState(false);
  const settleStock = useCallback(() => setStockSettled(true), []);
  const settleLosses = useCallback(() => setLossesSettled(true), []);
  // L'application ne remonte pas en haut d'un écran à l'autre : venu du bas du Profil, le titre serait hors de vue.
  const [arrivedAtLosses] = useState(hash === '#pertes');
  useLayoutEffect(() => { if (!arrivedAtLosses) window.scrollTo(0, 0); }, [arrivedAtLosses]);
  // « Voir mes pertes » et les anciennes adresses mènent à #pertes. Le stock, au-dessus, change de hauteur en se
  // chargeant : on ne défile qu'une fois les deux sections lues, sinon la section tomberait hors de l'écran.
  useEffect(() => {
    if (hash === '#pertes' && stockSettled && lossesSettled) document.getElementById('pertes')?.scrollIntoView({ block: 'start' });
  }, [hash, stockSettled, lossesSettled]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-[640px] pb-12 font-kitchen text-ink">
        <Link to={back.to} className="ml-2 mt-1 inline-flex min-h-11 items-center gap-0.5 rounded-full px-2 text-k15 font-semibold text-ink-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-ink/40">
          <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" /> {back.label}
        </Link>
        <LargeTitle title="Mes analyses" />
        <p className="-mt-2 px-4 pb-3 text-k15 leading-snug text-ink-3">Ce que ton stock et tes pertes déclarées permettent de mesurer.</p>
        <StockMeasures onSettled={settleStock} />
        <LossesSection onSettled={settleLosses} />
      </div>
    </MotionConfig>
  );
}
