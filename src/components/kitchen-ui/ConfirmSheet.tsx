import { cn } from '@/lib/utils';
import { KitchenSheet } from './KitchenSheet';
import { Pressable } from './Pressable';

export interface ConfirmSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  text: string;
  confirmLabel: string;
  /** Le bouton qui referme la feuille sans rien faire ; « Annuler » par défaut. */
  cancelLabel?: string;
  /** Rouge pour une action qu'on ne peut pas reprendre d'un geste (la déconnexion). */
  danger?: boolean;
  pending?: boolean;
  pendingLabel?: string;
  error: string | null;
  onConfirm: () => void;
  /** Le bouton qui a ouvert la feuille (`data-profile-action`) : il reprend le focus à la fermeture. */
  opener?: string;
  /** Où rendre le focus à la fermeture, quand l'élément d'origine a disparu (une ligne supprimée) ; passe avant `opener`. */
  focusOnClose?: () => HTMLElement | null;
}

/** Feuille de confirmation : un titre, une phrase qui dit ce qui reste et ce qui part, deux boutons. */
export function ConfirmSheet({ open, onOpenChange, title, text, confirmLabel, cancelLabel = 'Annuler', danger, pending, pendingLabel, error, onConfirm, opener, focusOnClose }: ConfirmSheetProps) {
  const returnFocus = (event: Event) => {
    const target = focusOnClose?.() ?? (opener ? document.querySelector<HTMLElement>(`[data-profile-action="${opener}"]`) : null);
    if (!target) return;
    event.preventDefault();
    target.focus();
  };
  return (
    // Pendant l'envoi, la feuille reste ouverte : la réponse doit pouvoir s'afficher.
    <KitchenSheet open={open} onOpenChange={next => { if (!pending) onOpenChange(next); }} title={title} description={text} onCloseAutoFocus={returnFocus} dismissible={!pending}>
      <div className="px-5 pb-5 pt-4">
        <h2 className="text-k22 !font-extrabold !tracking-[-0.02em] text-ink">{title}</h2>
        <p className="mt-1.5 text-k15 text-ink-2">{text}</p>
        {error && <p role="alert" className="mt-4 rounded-2xl bg-rose px-3.5 py-2.5 text-k15 font-medium text-rose-ink">{error}</p>}
        {/* Pendant l'envoi, le bouton reste focalisable (aria-disabled, pas disabled) : après un échec,
            le clavier et VoiceOver repartent de lui, juste sous l'erreur. */}
        <Pressable
          onClick={() => { if (!pending) onConfirm(); }}
          aria-disabled={pending || undefined}
          aria-busy={pending || undefined}
          className={cn('mt-5 flex h-14 w-full items-center justify-center rounded-full text-k16 font-bold aria-disabled:opacity-60', danger ? 'bg-danger text-white' : 'bg-ink text-page')}
        >
          {pending && pendingLabel ? pendingLabel : confirmLabel}
        </Pressable>
        <Pressable
          onClick={() => onOpenChange(false)}
          disabled={pending}
          className="mt-2 flex h-12 w-full items-center justify-center rounded-full text-k16 font-semibold text-ink-2 disabled:opacity-60"
        >
          {cancelLabel}
        </Pressable>
      </div>
    </KitchenSheet>
  );
}
