import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Shuffle } from 'lucide-react';
import { AnimateNumber } from 'motion-plus/react';
import { DishPhoto } from '../DishPhoto';
import { Pressable } from '../Pressable';
import { StockRing } from '../StockRing';
import type { StockCoverage } from './todayLook';

export interface TonightHeroProps {
  /** « Ce soir », sur la photo, en haut à gauche : le bouton du réglage du repas. */
  badge: ReactNode;
  /** D'où vient le repas : « Prévu dans tes menus », « Idée du jour ». */
  origin: string;
  name: string;
  imageUrl?: string | null;
  /** La page de la recette ; null tant qu'elle n'est pas relue. */
  href: string | null;
  /** « 25 min », « 2 personnes »… */
  meta: string[];
  coverage: StockCoverage | null;
  /** Une ligne d'état : recette relue, hors ligne, déjà cuisinée. */
  status?: ReactNode;
  /** L'action principale, en bas de la carte. */
  action: ReactNode;
  onOtherIdeas: () => void;
}

/**
 * Le repas du moment en grand (prototype validé du 2026-12-08) : la photo du plat, son nom, sa durée,
 * l'action principale et la part de la recette que le stock couvre. Toucher la carte ouvre la recette :
 * le lien du nom la couvre entière, les boutons restent au-dessus.
 */
export function TonightHero({ badge, origin, name, imageUrl, href, meta, coverage, status, action, onOtherIdeas }: TonightHeroProps) {
  return (
    <article className="relative isolate flex min-h-[452px] flex-col justify-end overflow-hidden rounded-[34px] bg-[#e9e2d6] dark:bg-[#2a2520] shadow-hero transition-transform duration-200 ease-out has-[h2_a:active]:scale-[0.985] motion-reduce:transition-none">
      <DishPhoto imageUrl={imageUrl} priority fallbackSize={120} className="-z-10" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/20 to-black/10" aria-hidden="true" />
      {badge}
      <Pressable
        aria-label="Autres idées" scale={0.9} onClick={onOtherIdeas}
        className="k-glass-dark absolute right-4 top-4 z-10 grid size-11 place-items-center rounded-full text-white"
      >
        <Shuffle className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
      </Pressable>

      <div className="p-5 pt-20">
        <p className="text-k14 font-medium text-white/80">{origin}</p>
        <h2 className="mt-1 text-k32 !font-extrabold leading-[1.04] !tracking-[-0.035em] text-white [text-wrap:balance]">
          {href ? (
            <Link to={href} className="outline-none after:absolute after:inset-0 after:rounded-[34px] after:content-[''] focus-visible:after:ring-4 focus-visible:after:ring-inset focus-visible:after:ring-white/80">
              {name}
            </Link>
          ) : name}
        </h2>
        {meta.length > 0 && (
          <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-k15 font-medium text-white/85">
            {meta.map((item, index) => (
              <span key={item} className="flex items-center gap-3">
                {index > 0 && <span className="size-1 rounded-full bg-white/50" aria-hidden="true" />}
                {item}
              </span>
            ))}
          </p>
        )}
        {status && <div className="mt-2 text-k14 font-medium text-white/85">{status}</div>}
        <div className="relative z-10 mt-4 flex items-center gap-2.5">
          <div className="min-w-0 flex-1">{action}</div>
          {coverage && <CoverageBadge coverage={coverage} />}
        </div>
      </div>
    </article>
  );
}

/** « 7/8 en stock » : l'anneau et le compte, que VoiceOver lit en une phrase. */
function CoverageBadge({ coverage }: { coverage: StockCoverage }) {
  const { have, total } = coverage;
  return (
    <div className="k-glass-dark flex h-[52px] shrink-0 items-center gap-2 rounded-full pl-1.5 pr-4 text-white">
      <div className="relative grid place-items-center" aria-hidden="true">
        <StockRing have={have} total={total} />
        <span className="absolute inline-flex text-[11px] font-bold tabular-nums">
          <AnimateNumber>{have}</AnimateNumber>/{total}
        </span>
      </div>
      <span aria-hidden="true" className="text-k14 font-semibold leading-tight">en<br />stock</span>
      <span className="sr-only">{have} ingrédients sur {total} en stock</span>
    </div>
  );
}
