import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { CookingSession } from '@/services/cookingSessions';
import { COOKING_FEEDBACK_CHOICES, useAfterCookingFeedback } from '@/hooks/useAfterCookingFeedback';

export default function AfterCookingFeedback({ owner, recipe }: { owner: string; recipe: CookingSession['recipe'] }) {
  const { busy, error, message, pending, pendingHere, disabled, record } = useAfterCookingFeedback(owner, recipe);
  return <section className="space-y-3 border-t pt-4" aria-label="Retour après la cuisine">
    <h2 className="text-lg font-semibold">À garder pour une prochaine fois ?</h2>
    <p className="text-sm text-muted-foreground">Ton retour aide à choisir les prochaines recettes. Il ne change pas ton profil alimentaire.</p>
    <div className="flex flex-wrap gap-2">{COOKING_FEEDBACK_CHOICES.map(([value, label]) => <Button key={value} className="min-h-11" variant="outline"
      disabled={disabled(value)}
      onClick={() => void record(value)}>{label}</Button>)}</div>
    {pending && <p role="status" className="text-sm">Un retour reste à confirmer. {pendingHere ? <Button variant="outline" className="min-h-11" disabled={busy} onClick={()=>void record(pending.feedback)}>Vérifier le retour conservé</Button> : <Link className="inline-flex min-h-11 items-center underline" to="/kitchen">Reprendre depuis Aujourd’hui</Link>}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}{message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
