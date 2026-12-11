import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { toast } from 'sonner';
import type { RecipeEvaluationInput } from '@smart/shared';
import { useRecipeLifecycle } from '@/hooks/useRecipeLifecycle';
import { cn } from '@/lib/utils';
import { Pressable } from '../Pressable';

type RecipeRef = RecipeEvaluationInput['recipe'];

const message = (error: unknown) => error instanceof Error ? error.message : 'Choix non confirmé. Réessaie.';

/**
 * « À cuisiner bientôt » sur une carte, en un geste (correctif recettes 2026-12-06 : sur toutes les
 * cartes, celles du catalogue comprises). `queuedAs` : la référence du catalogue d'une copie enregistrée,
 * une envie posée avant l'enregistrement compte aussi. Même écriture que RecipeLibraryActions.
 */
export function QueueToggle({ recipe, queuedAs, name }: { recipe: RecipeRef; queuedAs?: RecipeRef; name: string }) {
  const life = useRecipeLifecycle();
  const [busy, setBusy] = useState(false);
  const queuedRefs = [recipe, ...(queuedAs ? [queuedAs] : [])].filter(ref => life.stateFor(ref)?.queued_at);
  const queued = queuedRefs.length > 0;
  const write = async (action: 'queue' | 'unqueue', refs: RecipeRef[]) => { for (const ref of refs) await life.save(ref, action); };
  const toggle = async () => {
    if (busy || life.isLoading || life.isError) return;
    setBusy(true);
    try {
      if (queued) {
        await write('unqueue', queuedRefs);
        toast(`« ${name} » retirée de « À cuisiner bientôt »`, { action: { label: 'Annuler', onClick: () => void write('queue', [recipe]).catch(error => toast.error('Action non confirmée', { description: message(error) })) } });
      } else {
        await write('queue', [recipe]);
        toast(`« ${name} » gardée pour bientôt`, { action: { label: 'Annuler', onClick: () => void write('unqueue', [recipe]).catch(error => toast.error('Action non confirmée', { description: message(error) })) } });
      }
    } catch (error) {
      toast.error('Choix non confirmé', { description: message(error) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable onClick={() => void toggle()} disabled={busy || life.isLoading || life.isError} aria-pressed={queued}
      aria-label={`${queued ? 'Retirer de' : 'Ajouter à'} À cuisiner bientôt : ${name}`} scale={0.9}
      className={cn('grid size-11 place-items-center rounded-full shadow-card backdrop-blur disabled:opacity-60', queued ? 'bg-ink text-page' : 'bg-elevated/90 text-ink')}>
      <Bookmark className={cn('size-5', queued && 'fill-current')} strokeWidth={2.3} aria-hidden="true" />
    </Pressable>
  );
}
