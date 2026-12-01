import { useRef, useState, type Ref } from 'react';
import { REVIEW_SEGMENT_SIZE, reviewLocations, type ReviewSegment } from '@/lib/inventoryReview';
import { lotsText, reviewedText, segmentButtonId, segmentRange } from '@/lib/inventoryReviewText';
import { goneLots, type ReviewProgress } from '@/services/inventoryReview';
import { Button } from '@/components/ui/button';

export interface ReviewOverviewProps {
  progress: ReviewProgress;
  /** Lots added since the review started (outside it); null while unknown. */
  added: number | null;
  busy: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  onOpen: (key: string) => void;
  onFinish: () => void;
  onAbandon: () => void;
}

const segmentState = (progress: ReviewProgress, segment: ReviewSegment): string => {
  if (progress.confirmed[segment.key]) return 'Confirmé';
  if (progress.pending?.segment === segment.key) return 'Confirmation à vérifier';
  return segment.lots.some(lot => progress.chosen[lot.id]) ? 'En cours' : 'À revoir';
};

/**
 * V11-05 E8 — the review at a glance: each location with what is reviewed, its segments to open, the
 * lots added since (outside the review), then « Terminer » once every location is done, or « Abandonner ».
 */
export default function ReviewOverview({ progress, added, busy, headingRef, onOpen, onFinish, onAbandon }: ReviewOverviewProps) {
  const [asking, setAsking] = useState(false);
  const abandonRef = useRef<HTMLButtonElement>(null);
  /** Back to the review: the focus returns to the button that asked. */
  const keepGoing = () => { setAsking(false); setTimeout(() => abandonRef.current?.focus(), 0); };
  const locations = reviewLocations(progress.plan, new Set(Object.keys(progress.confirmed)), goneLots(progress));
  const segments = new Map(progress.plan.segments.map(segment => [segment.key, segment]));
  const finished = locations.every(location => location.done);

  return <section aria-labelledby="review-overview-title" className="space-y-4">
    <h2 id="review-overview-title" ref={headingRef} tabIndex={-1} className="text-lg font-semibold">Emplacements</h2>
    <ul className="kitchen-review-locations">
      {locations.map(location => <li key={location.key ?? 'a-ranger'} className="kitchen-review-location">
        <h3 className="font-semibold">{location.label}</h3>
        <p className="text-sm">{location.done ? `Terminé · ${lotsText(location.reviewed)} ${location.reviewed > 1 ? 'revus' : 'revu'}` : reviewedText(location.reviewed, location.lots)}</p>
        <progress aria-label={`${location.label} : lots revus`} value={location.reviewed} max={Math.max(1, location.lots)} />
        <div className="kitchen-review-segments">{location.segments.map(key => segments.get(key)!).map(segment =>
          <Button key={segment.key} id={segmentButtonId(segment.key)} className="min-h-11" variant={progress.confirmed[segment.key] ? 'ghost' : 'outline'}
            disabled={busy} onClick={() => onOpen(segment.key)}>
            <span className="sr-only">{location.label}, </span>{segmentRange(segment, REVIEW_SEGMENT_SIZE)} · {segmentState(progress, segment)}
          </Button>)}</div>
      </li>)}
    </ul>
    {added !== null && added > 0 && <p className="text-sm text-muted-foreground">{added > 1
      ? `${added} lots ajoutés depuis le début de l’inventaire n’en font pas partie.`
      : '1 lot ajouté depuis le début de l’inventaire n’en fait pas partie.'}</p>}
    {asking ? <div role="group" aria-labelledby="review-abandon-question" className="rounded-lg border p-3 space-y-2">
      <p id="review-abandon-question">Arrêter l’inventaire ? Les segments déjà confirmés restent dans le stock ; les autres lots ne sont pas modifiés.</p>
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11" variant="destructive" disabled={busy} onClick={() => { setAsking(false); onAbandon(); }}>Arrêter l’inventaire</Button>
        <Button className="min-h-11" variant="outline" autoFocus onClick={keepGoing}>Continuer l’inventaire</Button>
      </div>
    </div> : <div className="flex flex-wrap gap-2">
      {finished && <Button className="min-h-11" disabled={busy} onClick={onFinish}>Terminer l’inventaire</Button>}
      <Button ref={abandonRef} className="min-h-11" variant="ghost" disabled={busy} onClick={() => setAsking(true)}>Abandonner l’inventaire</Button>
    </div>}
  </section>;
}
