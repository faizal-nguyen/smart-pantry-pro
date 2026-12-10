import { useState } from 'react';
import type { RecommendationFeedback } from '@smart/shared';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';
import { pendingRecipeFeedback, postRecipeFeedback } from '@/services/recommendationsApi';
import type { CookingSession } from '@/services/cookingSessions';

export type CookingFeedbackValue = RecommendationFeedback['feedback'];
/** The three answers after a cooking, in the order shown. */
export const COOKING_FEEDBACK_CHOICES = [['repeat', 'À refaire'], ['too_long', 'Trop long'], ['dislike', 'Je n’aime pas']] as const;

export interface AfterCookingFeedbackState {
  busy: boolean;
  error: string | null;
  message: string;
  /** A feedback sent whose answer was lost: replayed as it was, never replaced by another. */
  pending: RecommendationFeedback | null;
  /** The feedback kept is this recipe's: it can be checked again from here. */
  pendingHere: boolean;
  disabled: (value: CookingFeedbackValue) => boolean;
  record: (value: CookingFeedbackValue) => Promise<void>;
}

/**
 * « À garder pour une prochaine fois ? » after a meal recorded: the logic of
 * `components/recipes/AfterCookingFeedback.tsx`, shared with the cooking mode of the new interface.
 */
export function useAfterCookingFeedback(owner: string, recipe: CookingSession['recipe']): AfterCookingFeedbackState {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [message, setMessage] = useState('');
  let pending: ReturnType<typeof pendingRecipeFeedback> = null;
  try { pending = pendingRecipeFeedback(owner); } catch { /* Replay retains and reports a malformed intent. */ }
  const record = async (feedback: CookingFeedbackValue) => {
    if (busy || recipe.source === 'auto') return;
    setBusy(true); setError(null);
    try {
      await postRecipeFeedback(owner, { recipe: { id: recipe.id, source: recipe.source }, feedback, event_id: null });
      setMessage('Ton retour est enregistré pour les prochaines idées.');
      dispatchAgentDbChanged(['recipe_interactions']);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Retour non confirmé. Réessaie.'); }
    finally { setBusy(false); }
  };
  const kept = pending;
  return {
    busy, error, message, pending,
    pendingHere: !!kept && kept.recipe.id === recipe.id && kept.recipe.source === recipe.source,
    disabled: value => busy || recipe.source === 'auto' || (!!kept && (kept.recipe.id !== recipe.id || kept.recipe.source !== recipe.source || kept.feedback !== value)),
    record,
  };
}
