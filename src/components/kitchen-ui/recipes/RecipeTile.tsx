import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { RecipeReference } from '@smart/shared';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useRecipeExposure } from '@/hooks/useRecipeLifecycle';
import { recipeDetailPath } from '@/lib/recipeLinks';
import { cn } from '@/lib/utils';
import { DishPhoto } from '../DishPhoto';
import { Emoji } from '../Emoji';

export interface RecipeTileProps {
  reference: RecipeReference;
  name: string;
  imageUrl?: string | null;
  minutes?: number | null;
  /** La ligne sous le nom : l'origine, une raison, des portions. */
  detail?: string;
  /** Un point à vérifier avant de cuisiner (régime), en couleur d'alerte. */
  warning?: string;
  /** Une seule action, posée sur la photo à côté du lien (jamais dedans). */
  action?: ReactNode;
  /** Une carte de la grille (photo en portrait) ou d'une étagère (plus petite, défilement horizontal). */
  variant?: 'grid' | 'shelf';
  /** Ancre de retour à la liste (id de l'élément parent, useRecipeListReturn) : la position est gardée avant d'ouvrir la recette. */
  anchor?: string;
  onOpen?: (anchor: string) => void;
  priority?: boolean;
  /** Une carte vue une seconde compte comme montrée (V11-03), comme dans l'interface actuelle. */
  trackExposure?: boolean;
}

/** Une recette : sa photo, sa durée, son nom ; toucher ouvre la fiche. */
export function RecipeTile({ reference, name, imageUrl, minutes, detail, warning, action, variant = 'grid', anchor, onOpen, priority, trackExposure }: RecipeTileProps) {
  const location = useLocation();
  const owner = useAuthenticatedUser().id;
  // Une référence « auto » (résolue par le serveur) n'a pas d'historique propre : elle n'est pas comptée.
  const tracked = trackExposure === true && reference.source !== 'auto';
  const exposure = useRecipeExposure<HTMLAnchorElement>(owner, { id: reference.id, source: reference.source === 'auto' ? 'recipes' : reference.source }, 'shown', tracked);
  const shelf = variant === 'shelf';
  return (
    <div className={cn('relative', shelf && 'w-[168px] shrink-0')}>
      <Link ref={exposure} to={recipeDetailPath(reference)} state={{ recipeLibraryUrl: location.pathname + location.search }}
        onClick={() => { if (anchor) onOpen?.(anchor); }} draggable={false}
        className="group block rounded-[24px] text-left outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
        <div className={cn('relative overflow-hidden bg-canvas shadow-card transition-transform duration-200 group-active:scale-[0.97] motion-reduce:transition-none',
          shelf ? 'aspect-square rounded-[22px]' : 'aspect-[4/5] rounded-[24px]')}>
          <DishPhoto imageUrl={imageUrl} priority={priority} fallbackSize={shelf ? 56 : 64} className="absolute inset-0" />
          {minutes != null && minutes > 0 && (
            <span className="absolute bottom-2.5 left-2.5 flex h-7 items-center gap-1 rounded-full bg-elevated/90 px-2.5 text-k12 font-semibold tabular-nums text-ink backdrop-blur">
              <Emoji name="stopwatch" size={14} /> {minutes} min
            </span>
          )}
        </div>
        <span className="mt-2 line-clamp-2 px-0.5 text-k15 font-bold leading-[1.2] tracking-[-0.01em] text-ink">{name}</span>
        {detail && <span className="mt-0.5 line-clamp-2 px-0.5 text-k13 leading-snug text-ink-3">{detail}</span>}
        {warning && <span className="mt-1 block px-0.5 text-k13 font-semibold leading-snug text-amber-ink">{warning}</span>}
      </Link>
      {action && <div className="absolute right-1.5 top-1.5">{action}</div>}
    </div>
  );
}
