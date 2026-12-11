import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, ImageUp } from 'lucide-react';
import type { ReceiptScan } from '@smart/shared';
import { receiptAmount, receiptDay } from '@/components/shopping/receipt/receiptFormat';
import { useReceiptCapture } from '@/hooks/useReceiptCapture';
import { useReceiptHistory } from '@/hooks/useReceiptHistory';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { LargeTitle } from '../LargeTitle';
import { Pressable } from '../Pressable';

/** Les lignes du ticket dessiné : des barres, jamais de faux produits. */
const BARS = [72, 54, 86, 61, 78, 47];

interface ReceiptStartProps {
  owner: string;
  onScanned: (scan: ReceiptScan) => void;
}

/** La prise de vue (ou l'image choisie), sa lecture annulable, puis les tickets récents. */
export function ReceiptStart({ owner, onScanned }: ReceiptStartProps) {
  const { reading, error, cancel, picked } = useReceiptCapture(owner, onScanned);
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  return (
    <>
      <LargeTitle title="Scanner le ticket" kicker="Tes achats cochés d’un coup" />
      <section aria-labelledby="receipt-capture-title" className="px-4">
        <div className="relative overflow-hidden rounded-[32px] bg-sky px-6 pb-8 pt-7">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={reading ? 'reading' : 'frame'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              className="text-center" role={reading ? 'status' : undefined}>
              <h2 id="receipt-capture-title" className="text-k24 font-extrabold tracking-[-0.03em] text-sky-ink">
                {reading ? 'Lecture du ticket…' : 'Cadre ton ticket'}
              </h2>
              <p className="mt-1 text-k15 text-sky-ink/75">
                {reading ? 'Cela peut prendre une trentaine de secondes.' : 'À plat, entier et bien éclairé.'}
              </p>
            </motion.div>
          </AnimatePresence>
          <ReceiptDrawing reading={reading} />
        </div>

        <p className="mt-3 px-1 text-k13 text-ink-3">Seul le texte lu est gardé, jamais la photo. Rien n’est écrit avant que tu valides.</p>

        {reading ? (
          <Pressable onClick={cancel} className="mt-5 flex h-14 w-full items-center justify-center rounded-full bg-canvas text-k16 font-bold text-ink">
            Annuler la lecture
          </Pressable>
        ) : (
          <div className="mt-5 grid gap-3">
            <Pressable onClick={() => camera.current?.click()} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink text-k16 font-bold text-page shadow-float">
              <Camera className="size-5" strokeWidth={2.3} aria-hidden="true" /> Prendre une photo
            </Pressable>
            <Pressable onClick={() => picker.current?.click()} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-canvas text-k16 font-bold text-ink">
              <ImageUp className="size-5" strokeWidth={2.3} aria-hidden="true" /> Choisir une image
            </Pressable>
          </div>
        )}
        {/* Les boutons ouvrent ces champs ; ils restent hors de l'ordre de tabulation. */}
        <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Photo du ticket" onChange={picked} />
        <input ref={picker} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-label="Image du ticket" onChange={picked} />

        {error && (
          <div role="alert" className="mt-4 rounded-[24px] bg-rose p-5">
            <p className="text-k15 font-semibold text-rose-ink">{error}</p>
            <Link to="/shopping/list" className="mt-3 inline-flex h-11 items-center rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Cocher mes achats à la main</Link>
          </div>
        )}
      </section>
      <RecentReceipts owner={owner} />
    </>
  );
}

/** Un ticket dessiné dans son cadre ; pendant la lecture, un faisceau le parcourt et les lignes s'allument. */
function ReceiptDrawing({ reading }: { reading: boolean }) {
  const corner = 'absolute size-9 border-sky-ink';
  return (
    <div aria-hidden="true" className="relative mx-auto mt-6 w-[236px]">
      <div className="pointer-events-none absolute -inset-3 z-10">
        <span className={cn(corner, 'left-0 top-0 rounded-tl-[18px] border-l-[3.5px] border-t-[3.5px]')} />
        <span className={cn(corner, 'right-0 top-0 rounded-tr-[18px] border-r-[3.5px] border-t-[3.5px]')} />
        <span className={cn(corner, 'bottom-0 left-0 rounded-bl-[18px] border-b-[3.5px] border-l-[3.5px]')} />
        <span className={cn(corner, 'bottom-0 right-0 rounded-br-[18px] border-b-[3.5px] border-r-[3.5px]')} />
      </div>
      <div className="relative h-[236px] overflow-hidden rounded-[8px] bg-elevated px-5 pt-5 shadow-hero rotate-[-1.5deg]">
        <div className="mx-auto h-2.5 w-24 rounded-full bg-ink/80" />
        <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-ink/15" />
        <div className="mt-4 space-y-2.5">
          {BARS.map((width, index) => (
            <div key={width} className="flex items-center justify-between gap-3">
              <motion.span
                className="h-2 rounded-full bg-ink/15"
                style={{ width: `${width}%` }}
                animate={reading ? { backgroundColor: ['rgba(10,10,10,0.15)', 'rgba(52,199,89,0.55)', 'rgba(10,10,10,0.15)'] } : { backgroundColor: 'rgba(10,10,10,0.15)' }}
                transition={reading ? { duration: 2.4, repeat: Infinity, delay: index * 0.3 } : { duration: 0.2 }}
              />
              <span className="h-2 w-7 rounded-full bg-ink/15" />
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-between border-t border-dashed border-ink/25 pt-3">
          <span className="h-2.5 w-12 rounded-full bg-ink/70" />
          <span className="h-2.5 w-10 rounded-full bg-ink/70" />
        </div>
        <motion.div
          className="pointer-events-none absolute inset-x-2 top-0 h-14 rounded-full bg-gradient-to-b from-transparent via-sky-ink/25 to-transparent blur-md"
          animate={{ y: [-40, 220, -40] }}
          transition={{ duration: reading ? 1.6 : 3.2, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
    </div>
  );
}

function RecentReceipts({ owner }: { owner: string }) {
  const { items, failed } = useReceiptHistory(owner);
  if (failed) return <p className="mt-8 px-5 text-k14 text-ink-3">L’historique des tickets ne peut pas être lu pour le moment.</p>;
  if (!items?.length) return null;
  return (
    <section aria-labelledby="receipt-history-title" className="mt-9 px-4 pb-10">
      <h2 id="receipt-history-title" className="px-1 pb-2.5 text-k20 font-bold tracking-[-0.02em] text-ink">Tickets récents</h2>
      <ul className="overflow-hidden rounded-[24px] bg-elevated shadow-card ring-1 ring-line">
        {items.map(item => {
          const label = [receiptDay(item.purchased_on ?? item.created_at), item.store ?? 'Magasin non lu'].filter(Boolean).join(' · ');
          const details = [receiptAmount(item.total, item.currency), `${item.line_count} ligne${item.line_count > 1 ? 's' : ''}`].filter(Boolean).join(' · ');
          const body = (
            <>
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-canvas"><Emoji name="receipt" size={28} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-k16 font-semibold text-ink">{label}</span>
                <span className="block truncate text-k13 text-ink-3">
                  {item.state === 'read' ? details : `${details} · rapproché le ${receiptDay(item.applied_at)}`}
                </span>
              </span>
            </>
          );
          return (
            <li key={item.id} className="border-b border-line last:border-0">
              {item.state === 'read' ? (
                <Link to={`/shopping/ticket?scan=${item.id}`} aria-label={`Reprendre le ticket ${label}`}
                  className="flex min-h-[68px] items-center gap-3.5 px-3.5 py-3 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink">
                  {body}
                  <span className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-k13 font-bold text-page">Reprendre</span>
                </Link>
              ) : (
                <div className="flex min-h-[68px] items-center gap-3.5 px-3.5 py-3">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
