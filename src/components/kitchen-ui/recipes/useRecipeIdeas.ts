import { useMemo } from 'react';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import { useDayMealContext } from '@/hooks/useDayMealContext';
import { useRoutineMealIdeas } from '@/hooks/useRoutineMealIdeas';
import type { RecommendedRecipeView, SuggestRecommendationsInput } from '@/services/recommendationsApi';

const IDEAS = 10;

/**
 * Les idées du moment avec le stock, pour l'écran Recettes : la même demande qu'Aujourd'hui (le repas
 * réglé pour la journée), donc la même réponse en cache. Les plats faisables d'abord, puis ceux
 * auxquels il manque peu, chacun par score.
 */
export function useRecipeIdeas(owner: string) {
  const now = useCalendarNow();
  const [context] = useDayMealContext(owner, now);
  const input: SuggestRecommendationsInput = {
    goal: 'tonight', mealType: context.occasion as 'lunch' | 'dinner' | 'snack', craving: context.craving as SuggestRecommendationsInput['craving'],
    ...(context.minutes ? { timeLimitMinutes: Number(context.minutes) } : {}), ...(context.query ? { query: context.query } : {}),
    ...(context.servings ? { servings: Number(context.servings) } : {}),
  };
  const ideas = useRoutineMealIdeas(input, now, true);
  const ranked = useMemo(() => {
    if (!ideas.data) return [];
    const byScore = (list: RecommendedRecipeView[]) => [...list].sort((a, b) => b.score_total - a.score_total);
    const seen = new Set<string>();
    return [...byScore(ideas.data.cookable_now), ...byScore(ideas.data.almost_cookable)].filter(idea => {
      const key = `${idea.reference.source}:${idea.reference.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, IDEAS);
  }, [ideas.data]);
  return { ideas, ranked };
}
