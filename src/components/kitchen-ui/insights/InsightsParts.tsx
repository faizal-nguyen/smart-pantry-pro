import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';

/** Les pièces communes aux deux sections de « Mes analyses ». */

export const secondaryAction = 'inline-flex min-h-11 items-center justify-center rounded-full bg-elevated px-5 text-k15 font-semibold text-ink shadow-card ring-1 ring-line outline-none focus-visible:ring-2 focus-visible:ring-ink/40';

/** Un chargement : des formes, jamais un zéro ; VoiceOver lit ce qui se charge. */
export function MeasuresLoading({ label, shapes }: { label: string; shapes: string[] }) {
  return (
    <div role="status" className="space-y-3 px-4">
      <span className="sr-only">{label}</span>
      {shapes.map((shape, index) => (
        <div key={index} aria-hidden="true" className={cn('animate-pulse rounded-[24px] bg-canvas motion-reduce:animate-none', shape)} />
      ))}
    </div>
  );
}

export function MeasuresError({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div role="alert" className="mx-4 flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-rose px-4 py-3.5">
      <p className="text-k15 font-medium text-rose-ink">{text}</p>
      <Pressable onClick={onRetry} className={secondaryAction}>Réessayer</Pressable>
    </div>
  );
}

export interface EmptyMeasuresProps {
  emoji: string;
  title: string;
  text: string;
  action?: { label: string; to?: string; onClick?: () => void };
}

/** Rien à mesurer encore : ce qui fera apparaître les chiffres, et le geste qui y mène. */
export function EmptyMeasures({ emoji, title, text, action }: EmptyMeasuresProps) {
  return (
    <div className="mx-4 flex flex-col items-start gap-3 rounded-[26px] bg-canvas p-5">
      <Emoji name={emoji} size={36} />
      <div>
        <p className="text-k17 font-bold text-ink">{title}</p>
        <p className="mt-1 text-k15 leading-snug text-ink-2">{text}</p>
      </div>
      {action?.to && <Link to={action.to} className={secondaryAction}>{action.label}</Link>}
      {action?.onClick && <Pressable onClick={action.onClick} className={secondaryAction}>{action.label}</Pressable>}
    </div>
  );
}
