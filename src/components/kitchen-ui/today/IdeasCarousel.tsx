import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Carousel } from 'motion-plus/react';
import { useRecipeExposure } from '@/hooks/useRecipeLifecycle';
import { recipeDetailPath } from '@/lib/recipeLinks';
import type { RecommendedRecipeView } from '@/services/recommendationsApi';
import { DishPhoto } from '../DishPhoto';
import { Emoji } from '../Emoji';
import { SectionHeader } from '../SectionHeader';
import { minutesLabel, namesLine, stockCoverage } from './todayLook';

export interface IdeasCarouselProps {
  owner?: string;
  ideas: readonly RecommendedRecipeView[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  /** L'écran Recettes réutilise le carrousel : son propre titre, sans lien ni carte vers lui-même. */
  title?: string;
  headingId?: string;
  linksToRecipes?: boolean;
}

const RECIPES = '/kitchen/recipes';

/**
 * « Avec ce que tu as » (prototype validé) : les idées faisables avec le stock, en carrousel. Chaque
 * carte ouvre la recette ; une carte vue une seconde compte comme montrée (V11-03).
 */
export const IdeasCarousel = forwardRef<HTMLHeadingElement, IdeasCarouselProps>(function IdeasCarousel({ owner, ideas, loading, failed, onRetry, title, headingId = 'today-ideas', linksToRecipes = true }, heading) {
  let body;
  if (failed) {
    body = (
      <div className="px-4">
        <button type="button" role="alert" onClick={onRetry}
          className="flex min-h-12 w-full items-center rounded-[18px] bg-rose px-4 py-3 text-left text-k15 font-semibold text-rose-ink outline-none focus-visible:ring-2 focus-visible:ring-ink">
          Les idées n’ont pas pu être lues. Toucher pour réessayer.
        </button>
      </div>
    );
  } else if (loading) {
    body = (
      <div role="status" className="flex gap-3 overflow-hidden px-4">
        {[0, 1].map(item => <div key={item} className="h-[232px] w-[272px] shrink-0 animate-pulse rounded-[26px] bg-canvas motion-reduce:animate-none" />)}
        <span className="sr-only">Chargement des idées…</span>
      </div>
    );
  } else if (ideas.length === 0) {
    body = (
      <p className="mx-4 rounded-[22px] bg-canvas px-4 py-4 text-k15 text-ink-3">
        Pas d’autre idée avec ton stock pour le moment.{linksToRecipes && <> <Link to={RECIPES} className="font-semibold text-ink underline underline-offset-2">Voir les recettes</Link></>}
      </p>
    );
  } else {
    body = (
      <Carousel gap={12} loop={false} align="start" className="px-4"
        items={[
          ...ideas.map(idea => <IdeaCard key={`${idea.reference.source}:${idea.reference.id}`} owner={owner} idea={idea} />),
          ...(linksToRecipes ? [<MoreCard key="more" />] : []),
        ]}
      />
    );
  }
  // Toutes les idées demandent un achat : le titre ne promet pas « avec ce que tu as ».
  const complete = ideas.some(idea => (stockCoverage(idea.availability)?.toBuy.length ?? idea.missing_count ?? 0) === 0);
  return (
    <section aria-labelledby={headingId} className="mt-8">
      <SectionHeader ref={heading} id={headingId} title={title ?? (!loading && !failed && ideas.length > 0 && !complete ? 'Presque prêt' : 'Avec ce que tu as')}
        action={linksToRecipes ? { label: 'Recettes', to: RECIPES } : undefined} />
      {body}
    </section>
  );
});

function IdeaCard({ owner, idea }: { owner?: string; idea: RecommendedRecipeView }) {
  const exposure = useRecipeExposure<HTMLDivElement>(owner, idea.reference);
  const coverage = stockCoverage(idea.availability);
  const missing = coverage?.toBuy.map(item => item.ingredient_name) ?? idea.missing_ingredients ?? [];
  const minutes = minutesLabel(idea.duration_minutes);
  return (
    <div ref={exposure} className="w-[272px]">
      <Link to={recipeDetailPath(idea.reference, idea.servings)} draggable={false}
        className="block rounded-[26px] text-left outline-none transition-transform duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ink motion-reduce:transition-none">
        <span className="relative isolate block h-[180px] overflow-hidden rounded-[26px] shadow-card">
          <DishPhoto imageUrl={idea.image_url} fallbackSize={64} className="-z-10" />
          {minutes && (
            <span className="k-glass absolute left-3 top-3 flex h-7 items-center gap-1 rounded-full px-2.5 text-k13 font-semibold text-ink">
              <Emoji name="stopwatch" size={15} /> {minutes}
            </span>
          )}
        </span>
        <span className="mt-2.5 line-clamp-2 block px-1 text-k16 font-bold leading-snug tracking-[-0.01em] text-ink">{idea.name}</span>
        {missing.length === 0
          ? <span className="mt-0.5 flex items-center gap-1.5 px-1 text-k14 font-medium text-mint-ink"><span className="size-1.5 shrink-0 rounded-full bg-fresh" aria-hidden="true" />Tout est dans ton stock</span>
          : <span className="mt-0.5 flex items-center gap-1.5 px-1 text-k14 font-medium text-rose-ink"><span className="size-1.5 shrink-0 rounded-full bg-late" aria-hidden="true" /><span className="truncate">Manque : {namesLine(missing, 1)}</span></span>}
      </Link>
    </div>
  );
}

function MoreCard() {
  return (
    <Link to={RECIPES} draggable={false}
      className="flex h-[180px] w-[156px] flex-col items-center justify-center gap-2 rounded-[26px] bg-canvas text-center text-k15 font-semibold text-ink outline-none transition-transform duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ink motion-reduce:transition-none">
      <Emoji name="pan" size={44} />
      <span className="flex items-center gap-0.5">Toutes les recettes<ChevronRight className="size-4" strokeWidth={2.6} aria-hidden="true" /></span>
    </Link>
  );
}
