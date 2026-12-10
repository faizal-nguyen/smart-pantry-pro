import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';
import { ABANDON_BUTTON_ID, COOKING_HEADING_ID } from './cookingLook';

export interface AbandonSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

const DESCRIPTION = 'Aucun ingrédient ne sera déduit.';

/**
 * L'abandon se confirme une fois, comme sur l'écran actuel : « Confirmer l'abandon » ou « Continuer la
 * cuisine ». Le focus revient au bouton qui l'a ouverte, ou au titre de l'écran une fois la cuisine abandonnée.
 */
export function AbandonSheet({ open, onOpenChange, onConfirm }: AbandonSheetProps) {
  return (
    <KitchenSheet open={open} onOpenChange={onOpenChange} title="Abandonner cette cuisine ?" description={DESCRIPTION}
      onCloseAutoFocus={event => {
        event.preventDefault();
        (document.getElementById(ABANDON_BUTTON_ID) ?? document.getElementById(COOKING_HEADING_ID))?.focus();
      }}>
      <div className="px-5 pb-6 pt-4">
        {/* Le titre et la phrase sont déjà lus par VoiceOver comme nom et description de la feuille. */}
        <p aria-hidden="true" className="text-k22 font-bold tracking-[-0.02em] text-ink">Abandonner cette cuisine ?</p>
        <p aria-hidden="true" className="mt-2 text-k16 text-ink-2">{DESCRIPTION}</p>
        <div className="mt-5 grid gap-2">
          <Pressable onClick={onConfirm} className="h-12 rounded-full bg-rose-ink text-k16 font-semibold text-white">Confirmer l’abandon</Pressable>
          <Pressable onClick={() => onOpenChange(false)} className="h-12 rounded-full bg-canvas text-k16 font-semibold text-ink">Continuer la cuisine</Pressable>
        </div>
      </div>
    </KitchenSheet>
  );
}
