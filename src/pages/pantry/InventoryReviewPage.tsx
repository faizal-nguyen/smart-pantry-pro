import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import KitchenPageHeader from '@/components/layout/KitchenPageHeader';
import ReviewOverview from '@/components/inventory/review/ReviewOverview';
import ReviewSegmentView from '@/components/inventory/review/ReviewSegmentView';
import { Button } from '@/components/ui/button';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import { REVIEW_SEGMENT_SIZE, addedSince, reviewLocations, type ReviewChoice, type ReviewLot } from '@/lib/inventoryReview';
import { choiceSummary, lotsText, reviewedText, segmentButtonId } from '@/lib/inventoryReviewText';
import {
  abandonReview, chooseLot, chooseLots, goneLots, readReviewLots, readReviewProgress, refreshSegment, resumeReview, sendSegment,
  startReview, undoSegment, writeReviewProgress, type ReviewProgress,
} from '@/services/inventoryReview';

type Busy = 'start' | 'resume' | 'send' | 'undo' | 'end' | null;
interface Loaded { progress: ReviewProgress | null; error: string | null }
/** The lots of a segment as last read; `round` tells a read asked again; `lots` stays null after a failed first read. */
interface SegmentRead { key: string; round: number; lots: ReadonlyMap<string, ReviewLot> | null }
const message = (failure: unknown, fallback: string) => failure instanceof Error ? failure.message : fallback;

function load(owner: string): Loaded {
  try { return { progress: readReviewProgress(owner), error: null }; }
  catch (failure) { return { progress: null, error: message(failure, 'L’inventaire en cours ne peut pas être relu.') }; }
}

/**
 * V11-05 E8 — the whole stock reviewed, location by location, 20 lots at a time. Each segment is one
 * command, confirmed at once and undoable. The progress stays on this device, so the review can stop
 * and resume; the segment open is in the address.
 */
export default function InventoryReviewPage() {
  const user = useAuthenticatedUser(), now = useCalendarNow();
  const [params, setParams] = useSearchParams();
  const [initial] = useState(() => load(user.id));
  const [progress, setProgress] = useState<ReviewProgress | null>(initial.progress);
  const [unreadable, setUnreadable] = useState<string | null>(initial.error);
  const [read, setRead] = useState<SegmentRead | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const [busy, setBusy] = useState<Busy>(initial.progress?.pending ? 'resume' : null);
  const [error, setError] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
  const [finished, setFinished] = useState<string | null>(null);
  const [revision, setRevision] = useState(0), [round, setRound] = useState(0);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const headingRef = useRef<HTMLHeadingElement>(null), statusRef = useRef<HTMLDivElement>(null), alertRef = useRef<HTMLDivElement>(null), leftRef = useRef<string | null>(null);
  const segment = progress?.plan.segments.find(item => item.key === params.get('segment')) ?? null;
  const segmentKey = segment?.key ?? null;
  const stepKey = finished ? 'finished' : !progress ? 'start' : segmentKey ?? 'overview';
  const resuming = busy === 'resume';
  const shown = read && read.key === segmentKey ? read : null;
  const lots = shown?.lots ?? null, reading = Boolean(segmentKey) && shown?.round !== round;

  // A segment sent without a known outcome is settled by its receipt before anything else.
  useEffect(() => {
    const kept = progressRef.current;
    if (!kept?.pending) return;
    const key = kept.pending.segment;
    resumeReview(user.id, kept)
      .then(next => { setProgress(next); if (!next.confirmed[key]) setNotice('Le dernier segment envoyé a été annulé depuis : ses lots sont à revoir.'); })
      .catch(failure => {
        // Refused now, the command waits no more: the progress as kept says what is left to do.
        const stored = load(user.id).progress;
        if (stored) setProgress(stored);
        setError(message(failure, 'La confirmation du dernier segment reste à vérifier.'));
      })
      .finally(() => setBusy(null));
  }, [user.id]);
  // The lots added since the start, from the stock as it is now.
  useEffect(() => {
    const kept = progressRef.current;
    if (!kept) return;
    // A hint only: when the stock cannot be read, the count is not shown (each segment reads its own lots).
    readReviewLots(user.id).then(rows => setAdded(addedSince(kept.plan, rows).length)).catch(() => setAdded(null));
  }, [user.id, progress?.started_at]);
  // A segment opened (or read again): its lots as they are now; a lot changed since is told before anything
  // is sent. The choices wait meanwhile, so that the read never overwrites one.
  useEffect(() => {
    const kept = progressRef.current;
    if (!kept || !segmentKey || resuming) return;
    let live = true;
    refreshSegment(user.id, kept, segmentKey)
      .then(fresh => {
        if (!live) return;
        progressRef.current = fresh.progress; setProgress(fresh.progress); setRead({ key: segmentKey, round, lots: fresh.lots });
        if (fresh.reopened) { setRevision(value => value + 1); setNotice('Ce segment a été annulé depuis : ses lots sont à revoir.'); }
      })
      .catch(failure => {
        if (!live) return;
        setError(message(failure, 'Ces lots ne peuvent pas être relus. Réessaie.'));
        setRead(previous => ({ key: segmentKey, round, lots: previous?.key === segmentKey ? previous.lots : null }));
      });
    return () => { live = false; };
  }, [user.id, segmentKey, round, resuming]);
  // Each step starts on its heading; back on the overview, on the segment just left.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    const left = leftRef.current ? document.getElementById(segmentButtonId(leftRef.current)) : null;
    leftRef.current = null;
    (stepKey === 'overview' && left ? left : headingRef.current)?.focus();
  }, [stepKey]);

  const run = async (kind: Exclude<Busy, null>, action: () => Promise<void>, fallback: string) => {
    if (busy) return;
    setBusy(kind); setError(null); setNotice(null);
    try { await action(); }
    catch (failure) {
      setError(message(failure, fallback));
      // The refusal takes the focus: the button pressed may sit far below it, and is disabled meanwhile.
      setTimeout(() => alertRef.current?.focus(), 0);
    }
    finally { setBusy(null); }
  };
  const tell = (text: string) => { setNotice(text); setTimeout(() => statusRef.current?.focus(), 0); };
  const open = (key: string | null) => {
    setError(null); setNotice(null);
    if (!key && segmentKey) leftRef.current = segmentKey;
    setParams(key ? { segment: key } : {});
  };
  const keep = (action: () => ReviewProgress) => {
    try { const next = action(); progressRef.current = next; setProgress(next); setError(null); }
    catch (failure) { setError(message(failure, 'Ce choix n’a pas pu être gardé sur cet appareil.')); }
  };
  /** The stored progress after a failure: the service keeps what is known (a command waiting, the lots changed). */
  const reread = () => { const stored = load(user.id).progress; if (stored) setProgress(stored); return stored; };

  const start = () => run('start', async () => {
    const next = await startReview(user.id);
    if (next.plan.segments.length) { setAdded(0); setProgress(next); return; }
    await abandonReview(user.id, next);
    tell('Aucun lot disponible dans ton stock : rien à revoir.');
  }, 'L’inventaire n’a pas pu commencer. Réessaie.');
  const confirm = () => segment && progress && run('send', async () => {
    try {
      const { progress: next } = await sendSegment(user.id, progress, segment.key);
      const choices = segment.lots.flatMap(lot => next.chosen[lot.id] && !goneLots(next).has(lot.id) ? [next.chosen[lot.id].choice as ReviewChoice] : []);
      setProgress(next);
      tell(`Segment confirmé : ${choiceSummary(choices)} Le stock est à jour.`);
    } catch (failure) {
      const stored = reread();
      if (stored && !stored.pending) { setRevision(value => value + 1); setRound(value => value + 1); }
      throw failure;
    }
  }, 'Le segment n’a pas été confirmé. Réessaie.');
  const undo = () => segment && progress && run('undo', async () => {
    try { setProgress(await undoSegment(user.id, progress, segment.key)); }
    catch (failure) {
      // Undone but not read again: the segment as kept is back to review, its lots read when shown.
      if (reread()?.confirmed[segment.key] === undefined) { setRevision(value => value + 1); setRound(value => value + 1); }
      throw failure;
    }
    setRound(value => value + 1);
    tell('Segment annulé : le stock est rétabli. Ses lots sont à revoir.');
  }, 'Le segment n’a pas pu être annulé. Réessaie.');
  const verify = () => progress && run('resume', async () => {
    const key = progress.pending?.segment;
    const next = await resumeReview(user.id, progress);
    setProgress(next);
    if (key && next.confirmed[key]) tell('Segment confirmé. Le stock est à jour.');
    else { setRound(value => value + 1); tell('Ce segment a été annulé depuis : ses lots sont à revoir.'); }
  }, 'La confirmation reste à vérifier. Réessaie.');
  const end = (done: boolean) => progress && run('end', async () => {
    const locations = reviewLocations(progress.plan, new Set(Object.keys(progress.confirmed)), goneLots(progress));
    const reviewed = locations.reduce((total, location) => total + location.reviewed, 0);
    await abandonReview(user.id, progress);
    setProgress(null); setParams({});
    if (done) { setFinished(`${lotsText(reviewed)} ${reviewed > 1 ? 'revus' : 'revu'} dans ${locations.length} ${locations.length > 1 ? 'emplacements' : 'emplacement'}. Le stock est à jour.`); return; }
    tell('Inventaire arrêté. Les segments confirmés restent dans le stock.');
  }, 'L’inventaire n’a pas pu être arrêté. Réessaie.');
  const discard = () => { try { writeReviewProgress(user.id, null); setUnreadable(null); setProgress(null); } catch (failure) { setError(message(failure, 'L’inventaire n’a pas pu être effacé.')); } };

  const total = progress ? reviewLocations(progress.plan, new Set(Object.keys(progress.confirmed)), goneLots(progress)) : [];
  const reviewed = total.reduce((sum, location) => sum + location.reviewed, 0), lotsCount = total.reduce((sum, location) => sum + location.lots, 0);
  const segments = progress?.plan.segments ?? [];
  const next = segment ? segments.slice(segments.indexOf(segment) + 1).concat(segments.slice(0, segments.indexOf(segment)))
    .find(item => !progress?.confirmed[item.key] && progress?.pending?.segment !== item.key) ?? null : null;

  return <div className="culinary-page kitchen-page kitchen-review-page">
    <KitchenPageHeader title="Inventaire du stock" description={progress ? `Inventaire en cours · ${reviewedText(reviewed, lotsCount)}`
      : 'Passe ton stock en revue, emplacement par emplacement.'} />
    {segment && <div><Button className="min-h-11" variant="ghost" onClick={() => open(null)}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Retour aux emplacements</Button></div>}
    {busy === 'resume' && !segment && <p role="status">Vérification du dernier segment envoyé…</p>}
    {notice && <div ref={statusRef} tabIndex={-1} role="status" className="rounded-lg border p-3"><p>{notice}</p></div>}
    {error && <div ref={alertRef} tabIndex={-1} role="alert" className="rounded-lg border border-destructive p-3 space-y-2"><p>{error}</p>
      {segment && lots === null && !reading && <Button className="min-h-11" variant="outline" onClick={() => { setError(null); setRound(value => value + 1); }}>Relire ces lots</Button>}</div>}
    {unreadable ? <div role="alert" className="rounded-lg border border-destructive p-3 space-y-2"><p>{unreadable}</p>
      <Button className="min-h-11" variant="outline" onClick={discard}>Effacer cet inventaire</Button></div>
    : finished ? <section aria-labelledby="review-finished-title" className="space-y-3">
      <h2 id="review-finished-title" ref={headingRef} tabIndex={-1} className="text-lg font-semibold">Inventaire terminé</h2>
      <p>{finished}</p>
      <Button className="min-h-11" asChild><Link to="/pantry/inventory">Retour à Mon stock</Link></Button>
    </section>
    : !progress ? <section aria-labelledby="review-start-title" className="space-y-3">
      <h2 id="review-start-title" ref={headingRef} tabIndex={-1} className="text-lg font-semibold">Faire l’inventaire</h2>
      <p>Passe ton stock en revue emplacement par emplacement, {REVIEW_SEGMENT_SIZE} lots à la fois. Chaque segment confirmé met le stock à jour aussitôt et peut être annulé.</p>
      <p className="text-sm text-muted-foreground">Tu peux t’arrêter à tout moment : la progression reste sur cet appareil.</p>
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11" disabled={busy !== null} onClick={() => void start()}>{busy === 'start' ? 'Lecture du stock…' : 'Commencer l’inventaire'}</Button>
        <Button className="min-h-11" variant="ghost" asChild><Link to="/pantry/inventory">Retour à Mon stock</Link></Button>
      </div>
    </section>
    : segment ? <ReviewSegmentView segment={segment} progress={progress} lots={lots} reading={reading} now={now} busy={busy !== null} revision={revision} next={next}
      headingRef={headingRef} onChoose={(lotId, choice) => keep(() => chooseLot(user.id, progressRef.current ?? progress, lotId, choice))}
      onKeepRest={() => { keep(() => chooseLots(user.id, progressRef.current ?? progress, segment.key, 'keep-rest')); setRevision(value => value + 1); }}
      onConfirm={() => void confirm()} onUndo={() => void undo()} onVerify={() => void verify()} onOpen={open} />
    : <ReviewOverview progress={progress} added={added} busy={busy !== null} headingRef={headingRef} onOpen={open}
      onFinish={() => void end(true)} onAbandon={() => void end(false)} />}
  </div>;
}
