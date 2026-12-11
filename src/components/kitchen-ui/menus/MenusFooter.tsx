import type { RefObject } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import type { useMenuEdit } from '@/hooks/useMenuEdit';
import { spring } from '../motion';

/** Le bas de la fenêtre, au-dessus de la barre d'onglets et de la zone sûre. */
export const FLOATING_BOTTOM = 'calc(var(--mobile-nav-total-height, 0px) + max(14px, env(safe-area-inset-bottom)))';

interface MenusFooterProps {
  edit: Pick<ReturnType<typeof useMenuEdit>, 'error' | 'lastChange' | 'busyId' | 'undoLast' | 'dismiss'>;
  undoButton: RefObject<HTMLButtonElement>;
  closeButton: RefObject<HTMLButtonElement>;
  /** La proposition de la semaine, quand des déjeuners ou dîners restent à prévoir. */
  proposalPath: string | null;
}

/**
 * Fixé en bas (la semaine est longue sur téléphone, la modification souvent loin du titre) : le message
 * de la dernière modification avec « Annuler », un refus, puis l'action principale de l'écran,
 * « Compléter ma semaine », qui mène à la proposition.
 */
export function MenusFooter({ edit, undoButton, closeButton, proposalPath }: MenusFooterProps) {
  const shown = !!(edit.error || edit.lastChange);
  return (
    <div className="pointer-events-none fixed inset-x-4 z-40 mx-auto flex max-w-[560px] flex-col gap-2.5" style={{ bottom: FLOATING_BOTTOM }}>
      <div className={shown ? 'pointer-events-auto flex items-start gap-1 rounded-[24px] bg-elevated py-1.5 pl-4 pr-1.5 shadow-float ring-1 ring-line' : 'contents'}>
        <div className="min-w-0 flex-1">
          {edit.error && <p role="alert" className="py-2.5 text-k14 font-semibold text-rose-ink">{edit.error}</p>}
          {/* Toujours là, pour qu'une modification confirmée qui s'y écrit soit annoncée. */}
          <div role="status" className={edit.lastChange ? 'flex flex-wrap items-center gap-x-3 gap-y-1' : 'sr-only'}>
            {edit.lastChange && (
              <>
                <p className="min-w-0 flex-[1_1_10rem] py-2.5 text-k14 font-medium text-ink">{edit.lastChange.message}</p>
                {/* Une fois annulée, ce bouton s'en va : le focus passe à « Fermer le message ». */}
                {!edit.lastChange.undone && (
                  <button ref={undoButton} type="button" aria-disabled={!!edit.busyId || undefined} aria-label={`Annuler : ${edit.lastChange.message}`}
                    onClick={() => { if (!edit.busyId) void edit.undoLast().then(() => closeButton.current?.focus()); }}
                    className="min-h-11 rounded-full bg-ink px-4 text-k14 font-semibold text-page outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 aria-disabled:opacity-50">
                    Annuler
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {shown && (
          <button ref={closeButton} type="button" aria-label="Fermer le message" onClick={edit.dismiss}
            className="grid size-11 shrink-0 place-items-center rounded-full text-ink-3 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-ink">
            <X className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
      </div>

      <AnimatePresence>
        {proposalPath && (
          <motion.div key="propose" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={spring} className="pointer-events-auto">
            <Link to={proposalPath}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink text-k16 font-bold text-page shadow-float outline-none transition-transform active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 motion-reduce:transform-none">
              <Sparkles className="size-[18px]" strokeWidth={2.4} aria-hidden="true" /> Compléter ma semaine
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
