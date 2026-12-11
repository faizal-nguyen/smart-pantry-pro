import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import type { ReceiptScan, StockCommandResult } from '@smart/shared';
import { receiptDay } from '@/components/shopping/receipt/receiptFormat';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useReceiptReview } from '@/hooks/useReceiptReview';
import { useShoppingList } from '@/hooks/useShoppingList';
import { describeShoppingChanges } from '@/lib/shoppingChanges';
import { fetchReceipt } from '@/services/receipts';
import { Emoji } from '../Emoji';
import { LargeTitle } from '../LargeTitle';
import { Pressable } from '../Pressable';
import { ReceiptReviewPanel } from './ReceiptReviewPanel';
import { ReceiptStart } from './ReceiptStart';

/**
 * Refonte 2026-12-09 — « Scanner le ticket » dans la nouvelle interface (/shopping/ticket, ?scan=<id> une
 * fois lu). Le parcours reste celui de l'écran actuel : une photo lue par l'API, rapprochée de la liste,
 * appliquée en un seul envoi, puis Courses s'ouvre avec l'annonce et « Annuler » ; le rangement se fait
 * ensuite depuis Courses.
 */
export default function ReceiptScanScreen() {
  const user = useAuthenticatedUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const scanId = params.get('scan');
  // Le ticket qui vient d'être lu arrive avec la navigation : pas de deuxième lecture.
  const arrived = (location.state as { receiptScan?: ReceiptScan } | null)?.receiptScan ?? null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-[640px] font-kitchen text-ink">
        <Link to="/shopping/list" className="ml-2 mt-1 inline-flex min-h-11 items-center gap-0.5 rounded-full px-2 text-k15 font-semibold text-ink-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-ink">
          <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" /> Courses
        </Link>
        {scanId
          ? <ScanById key={scanId} owner={user.id} scanId={scanId} initial={arrived?.id === scanId ? arrived : null} />
          : <ReceiptStart owner={user.id} onScanned={scan => navigate({ search: `?scan=${scan.id}` }, { state: { receiptScan: scan } })} />}
      </div>
    </MotionConfig>
  );
}

function ScanById({ owner, scanId, initial }: { owner: string; scanId: string; initial: ReceiptScan | null }) {
  const [scan, setScan] = useState<ReceiptScan | null>(initial);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (initial) return;
    const controller = new AbortController();
    fetchReceipt(owner, scanId, controller.signal).then(setScan).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      const status = (failure as { status?: unknown } | null)?.status;
      setError(status === 404 ? 'Ce ticket n’est plus disponible : scanne-le à nouveau.'
        : failure instanceof Error ? failure.message : 'Ce ticket ne peut pas être lu pour le moment.');
    });
    return () => controller.abort();
  }, [owner, scanId, initial]);

  if (error) return (
    <>
      <LargeTitle title="Ticket" />
      <div role="alert" className="mx-4 rounded-[24px] bg-rose p-5">
        <p className="text-k15 font-semibold text-rose-ink">{error}</p>
        <Link to="/shopping/ticket" className="mt-3 inline-flex h-11 items-center rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Scanner un ticket</Link>
      </div>
    </>
  );
  if (!scan) return <Waiting title="Ticket" text="Lecture du ticket…" />;
  if (scan.state === 'applied') return (
    <>
      <LargeTitle title="Ticket" />
      <div className="mx-4 flex flex-col items-center gap-2 rounded-[28px] bg-mint px-6 py-8 text-center">
        <Emoji name="check" size={56} />
        <p className="mt-1 text-k18 font-bold text-mint-ink">Déjà rapproché</p>
        <p className="text-k15 text-mint-ink/80">Ce ticket a été rapproché de ta liste le {receiptDay(scan.applied_at)}.</p>
        <Link to="/shopping/list" className="mt-3 inline-flex h-12 items-center rounded-full bg-ink px-5 text-k15 font-semibold text-page">Voir mes courses</Link>
      </div>
    </>
  );
  return <ScanToReview owner={owner} scan={scan} />;
}

function ScanToReview({ owner, scan }: { owner: string; scan: ReceiptScan }) {
  const navigate = useNavigate();
  // Les intentions de la liste sont reprises par Courses ; cette page renvoie son propre ticket (useReceiptReview).
  const shopping = useShoppingList({ notify: false, resume: false });
  const review = useReceiptReview({ owner, scan, rows: shopping.shoppingList, rowsReady: !shopping.loading, refetchRows: shopping.refetch });
  // La révision est remplacée dans l'historique : un retour en arrière ne montre jamais un ticket déjà appliqué.
  const applied = (result: StockCommandResult) => navigate('/shopping/list', { replace: true, state: { shoppingChange: {
    commandId: result.command_id, message: describeShoppingChanges(result.shopping_changes, result.command_type),
  } } });

  if (shopping.loading) return <Waiting title="Ticket" text="Lecture de ta liste…" />;
  if (shopping.error && !shopping.shoppingList.length) return (
    <>
      <LargeTitle title="Ticket" />
      <div role="alert" className="mx-4 rounded-[24px] bg-rose p-5">
        <p className="text-k15 font-semibold text-rose-ink">{shopping.error}</p>
        <Pressable onClick={() => { void shopping.refetch().catch(() => undefined); }} className="mt-3 h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Relire ma liste</Pressable>
      </div>
    </>
  );
  return <ReceiptReviewPanel scan={scan} rows={shopping.shoppingList} review={review} onApplied={applied} />;
}

function Waiting({ title, text }: { title: string; text: string }) {
  return (
    <>
      <LargeTitle title={title} />
      <div role="status" className="space-y-3 px-4">
        <span className="sr-only">{text}</span>
        {[0, 1, 2, 3].map(index => <div key={index} className="h-16 animate-pulse rounded-[20px] bg-canvas motion-reduce:animate-none" />)}
      </div>
    </>
  );
}
