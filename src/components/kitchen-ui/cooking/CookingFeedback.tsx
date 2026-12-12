import { Link } from 'react-router-dom';
import { Clock, Heart, ThumbsDown, type LucideIcon } from 'lucide-react';
import { COOKING_FEEDBACK_CHOICES, useAfterCookingFeedback } from '@/hooks/useAfterCookingFeedback';
import type { CookingSession } from '@/services/cookingSessions';
import { Pressable } from '../Pressable';

const ICONS: Record<(typeof COOKING_FEEDBACK_CHOICES)[number][0], LucideIcon> = { repeat: Heart, too_long: Clock, dislike: ThumbsDown };

/**
 * « À garder pour une prochaine fois ? » : les trois retours de l'ancien écran (pas de note en étoiles),
 * un retour perdu en route se vérifie avant d'en donner un autre. Même logique (useAfterCookingFeedback).
 */
export function CookingFeedback({ owner, recipe }: { owner: string; recipe: CookingSession['recipe'] }) {
  const f = useAfterCookingFeedback(owner, recipe);
  return (
    <section aria-label="Retour après la cuisine" className="mt-6 rounded-[28px] bg-canvas p-4">
      <h2 className="text-k18 font-bold tracking-[-0.01em] text-ink">À garder pour une prochaine fois ?</h2>
      <p className="mt-1 text-k14 text-ink-3">Ton retour aide à choisir les prochaines recettes. Il ne change pas ton profil alimentaire.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {COOKING_FEEDBACK_CHOICES.map(([value, label]) => {
          const Icon = ICONS[value];
          return (
            <Pressable key={value} disabled={f.disabled(value)} onClick={() => void f.record(value)}
              className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[20px] bg-elevated px-1 text-center text-k14 font-semibold leading-tight text-ink shadow-card disabled:opacity-40">
              <Icon className="size-5" strokeWidth={2.2} aria-hidden="true" />{label}
            </Pressable>
          );
        })}
      </div>
      {f.pending && (
        <p role="status" className="mt-3 flex flex-wrap items-center gap-2 text-k14 text-ink-2">
          Un retour reste à confirmer.
          {f.pendingHere
            ? <Pressable disabled={f.busy} onClick={() => void f.record(f.pending!.feedback)} className="min-h-11 rounded-full bg-elevated px-4 font-semibold text-ink shadow-card">Vérifier le retour conservé</Pressable>
            : <Link to="/kitchen" className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">Reprendre depuis Aujourd’hui</Link>}
        </p>
      )}
      {f.error && <p role="alert" className="mt-3 text-k14 font-semibold text-rose-ink">{f.error}</p>}
      {f.message && <p role="status" className="mt-3 text-k14 font-semibold text-mint-ink">{f.message}</p>}
    </section>
  );
}
