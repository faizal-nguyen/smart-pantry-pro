import { cn } from '@/lib/utils';
import type { LotFreshness } from './stock/stockLook';

const TONE: Record<LotFreshness['state'], string> = {
  late: 'bg-rose text-rose-ink',
  today: 'bg-amber text-amber-ink',
  soon: 'bg-lemon text-lemon-ink',
  ok: 'bg-canvas text-ink-3',
  unknown: 'bg-canvas text-ink-3',
};

/** Pastille de fraîcheur : rose si dépassée, ambre aujourd'hui, citron bientôt, gris sinon. Le mot dit l'état, la couleur le confirme. */
export function FreshChip({ freshness, className }: { freshness: LotFreshness; className?: string }) {
  if (!freshness.label) return null;
  return (
    <span className={cn('inline-flex h-7 shrink-0 items-center rounded-full px-2.5 text-k13 font-semibold tabular-nums', TONE[freshness.state], className)}>
      {freshness.label}
    </span>
  );
}
