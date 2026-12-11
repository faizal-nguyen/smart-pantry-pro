import { forwardRef, useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import type { WasteEvent } from '@/lib/wasteSummary';
import { Pressable } from '../Pressable';
import { secondaryAction } from './InsightsParts';
import { eventDay, eventDetails } from './insightsModel';

/** Les déclarations montrées d'un coup, puis à chaque « Afficher les plus anciennes ». */
export const HISTORY_PAGE = 20;

export interface LossHistoryProps {
  events: WasteEvent[];
  shown: number;
  onShowMore: () => void;
  onDelete: (event: WasteEvent) => void;
}

/** Le journal des pertes, toutes périodes, le plus récent d'abord ; chaque déclaration se supprime. */
export const LossHistory = forwardRef<HTMLHeadingElement, LossHistoryProps>(function LossHistory({ events, shown, onShowMore, onDelete }, ref) {
  const list = useRef<HTMLUListElement>(null);
  /** La première ligne ajoutée, quand « Afficher les plus anciennes » disparaît à la dernière page. */
  const focusRow = useRef<number | null>(null);
  useEffect(() => {
    const index = focusRow.current;
    if (index === null) return;
    focusRow.current = null;
    list.current?.querySelector<HTMLElement>(`[data-row="${index}"]`)?.focus();
  }, [shown]);
  const showMore = () => {
    // Le bouton reste tant qu'il y a plus ancien (on peut réappuyer) ; sinon le focus irait se perdre.
    if (shown + HISTORY_PAGE >= events.length) focusRow.current = shown;
    onShowMore();
  };
  return (
    <section aria-labelledby="insights-history" className="mt-7 px-4">
      <h3 id="insights-history" ref={ref} tabIndex={-1} className="scroll-mt-24 px-1 pb-2 text-k18 !font-bold !tracking-[-0.02em] text-ink outline-none">
        Historique
      </h3>
      <ul ref={list} aria-labelledby="insights-history" className="overflow-hidden rounded-[24px] bg-elevated shadow-card ring-1 ring-line [&>*+*]:border-t [&>*+*]:border-line">
        {events.slice(0, shown).map((event, index) => (
          <li key={event.id} data-row={index} tabIndex={-1} className="flex items-start gap-2 py-2.5 pl-4 pr-1.5 outline-none focus-visible:bg-canvas">
            <div className="min-w-0 flex-1 py-1">
              <p className="break-words text-k16 font-semibold text-ink">{event.product_name}</p>
              <p className="mt-0.5 text-k13 leading-snug text-ink-3">{eventDetails(event)}</p>
              {event.notes && <p className="mt-1 break-words text-k14 italic text-ink-2">{event.notes}</p>}
            </div>
            <button type="button" data-loss={event.id} onClick={() => onDelete(event)}
              aria-label={`Supprimer la déclaration : ${event.product_name}, ${eventDay(event)}`}
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-3 outline-none hover:bg-canvas hover:text-rose-ink focus-visible:ring-2 focus-visible:ring-ink/40">
              <Trash2 className="size-[18px]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {events.length > shown && (
        <Pressable onClick={showMore} className={`${secondaryAction} mt-3 w-full`}>Afficher les plus anciennes</Pressable>
      )}
    </section>
  );
});
