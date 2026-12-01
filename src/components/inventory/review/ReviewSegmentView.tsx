import type { Ref } from 'react';
import { REVIEW_SEGMENT_SIZE, type ReviewChoice, type ReviewLot, type ReviewSegment } from '@/lib/inventoryReview';
import { choiceLabel, chosenText, confirmText, segmentTitle } from '@/lib/inventoryReviewText';
import type { ReviewProgress } from '@/services/inventoryReview';
import { Button } from '@/components/ui/button';
import ReviewLotCard from './ReviewLotCard';

export interface ReviewSegmentViewProps {
  segment: ReviewSegment;
  progress: ReviewProgress;
  /** The segment's lots as last read; null before the first read. */
  lots: ReadonlyMap<string, ReviewLot> | null;
  /** The lots are being read (again): the choices wait. */
  reading: boolean;
  now: Date;
  busy: boolean;
  /** Bumped by « Le reste : j'en ai encore », so that each lot shows the choice it was given. */
  revision: number;
  next: ReviewSegment | null;
  headingRef: Ref<HTMLHeadingElement>;
  onChoose: (lotId: string, choice: ReviewChoice | null) => void;
  onKeepRest: () => void;
  onConfirm: () => void;
  onUndo: () => void;
  onVerify: () => void;
  onOpen: (key: string) => void;
}

/**
 * V11-05 E8 — one segment of the review: its lots, each with its action, then one confirmation for all.
 * Confirmed, it is shown with its undo and the next segment; sent without a known outcome, with the
 * check of its confirmation.
 */
export default function ReviewSegmentView({ segment, progress, lots, reading, now, busy, revision, next, headingRef,
  onChoose, onKeepRest, onConfirm, onUndo, onVerify, onOpen }: ReviewSegmentViewProps) {
  const confirmed = Boolean(progress.confirmed[segment.key]);
  const pending = progress.pending?.segment === segment.key;
  const gone = (id: string) => progress.drifts[id]?.kind === 'gone' || (lots !== null && !lots.has(id));
  const live = segment.lots.filter(lot => !gone(lot.id));
  const chosen = live.filter(lot => progress.chosen[lot.id]).length;
  // « Le reste » leaves out the lots told as changed: each asks for its own choice.
  const rest = live.filter(lot => !progress.chosen[lot.id] && !progress.drifts[lot.id]).length;
  const locked = busy || reading || lots === null || confirmed || pending;

  return <section aria-labelledby="review-segment-title" className="space-y-4">
    <h2 id="review-segment-title" ref={headingRef} tabIndex={-1} className="text-lg font-semibold">{segmentTitle(segment, REVIEW_SEGMENT_SIZE)}</h2>
    {lots === null ? reading && <p role="status">Lecture des lots…</p> : <>
      {reading && <p role="status" className="text-sm">Lecture des lots…</p>}
      {pending && <div className="rounded-lg border p-3 space-y-2"><p>Ce segment a été envoyé ; sa confirmation reste à vérifier. Rien ne sera envoyé deux fois.</p>
        <Button className="min-h-11" variant="outline" disabled={busy} onClick={onVerify}>{busy ? 'Vérification…' : 'Vérifier la confirmation'}</Button></div>}
      {confirmed ? <>
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" variant="outline" disabled={busy} onClick={onUndo}>{busy ? 'Annulation…' : 'Annuler ce segment'}</Button>
          {next && <Button className="min-h-11" disabled={busy} onClick={() => onOpen(next.key)}>Continuer : {segmentTitle(next, REVIEW_SEGMENT_SIZE)}</Button>}
        </div>
        <ul className="kitchen-review-summary" aria-label={`Lots confirmés : ${segmentTitle(segment, REVIEW_SEGMENT_SIZE)}`}>
          {segment.lots.flatMap(planned => {
            const choice = progress.chosen[planned.id]?.choice;
            return choice ? [<li key={planned.id}><span className="font-medium">{lots.get(planned.id)?.product?.name ?? 'Produit'}</span>
              <span className="text-sm text-muted-foreground">{choiceLabel(choice)}</span></li>] : [];
          })}
        </ul>
      </> : <ul className="kitchen-review-lots" aria-label={`Lots : ${segmentTitle(segment, REVIEW_SEGMENT_SIZE)}`}>
        {segment.lots.map(planned => <ReviewLotCard key={`${planned.id}:${planned.version}:${revision}`} lot={lots.get(planned.id)}
          chosen={progress.chosen[planned.id]?.choice} drift={progress.drifts[planned.id]} now={now} disabled={locked}
          onChoose={choice => onChoose(planned.id, choice)} />)}
      </ul>}
      {!confirmed && !pending && <div className="kitchen-review-confirm">
        <p className="text-sm">{chosenText(chosen, live.length)}</p>
        <div className="flex flex-wrap gap-2">
          {rest > 0 && <Button className="min-h-11" variant="outline" disabled={locked} onClick={onKeepRest}>Le reste : j’en ai encore</Button>}
          <Button className="min-h-11" disabled={locked || !live.length} onClick={onConfirm}>{busy ? 'Confirmation…' : confirmText(live.length)}</Button>
        </div>
      </div>}
    </>}
  </section>;
}
