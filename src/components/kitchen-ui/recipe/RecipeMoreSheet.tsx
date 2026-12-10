import { useRef, type ReactNode } from 'react';
import { Camera, Link2, Pencil, Share, Trash2 } from 'lucide-react';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';

export interface RecipeMoreSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  sharing: boolean;
  onShare: () => void;
  canEdit: boolean;
  onEdit: () => void;
  /** Ta recette : la photo se change et la recette se supprime. */
  owns: boolean;
  uploadingPhoto: boolean;
  onPhoto: (file: File) => void;
  onDelete: () => void;
  /** Le bouton « … » : le focus y revient à la fermeture (Pressable ne transmet pas de référence). */
  returnFocusId: string;
}

/**
 * Les actions rares de la fiche, rangées derrière « … » : partager, modifier, changer la photo,
 * supprimer. L'écran garde ainsi une seule action principale, « Cuisiner ».
 */
export function RecipeMoreSheet(props: RecipeMoreSheetProps) {
  const { open, onOpenChange, name, sharing, onShare, canEdit, onEdit, owns, uploadingPhoto, onPhoto, onDelete, returnFocusId } = props;
  const input = useRef<HTMLInputElement>(null);
  // La suppression ouvre sa propre feuille : seulement une fois celle-ci refermée, jamais les deux à la fois.
  const afterClose = useRef<(() => void) | null>(null);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  // Partager et choisir une photo restent dans le geste : Safari les refuse s'ils partent plus tard.
  const close = (then: () => void) => () => { onOpenChange(false); then(); };
  const closeThen = (then: () => void) => () => { afterClose.current = then; onOpenChange(false); };
  return (
    <KitchenSheet open={open} onOpenChange={onOpenChange} title={`Plus d’actions : ${name}`}
      onCloseAutoFocus={event => {
        event.preventDefault();
        document.getElementById(returnFocusId)?.focus();
        const then = afterClose.current;
        afterClose.current = null;
        then?.();
      }}>
      <div className="px-4 pb-6 pt-3">
        <p className="px-1 pb-2 text-k15 font-semibold text-ink-3">{name}</p>
        <ul className="overflow-hidden rounded-[22px] bg-canvas">
          <Row icon={canShare ? <Share className="size-5" /> : <Link2 className="size-5" />} disabled={sharing} onClick={close(onShare)}>
            {canShare ? 'Partager' : 'Copier le lien de recette'}
          </Row>
          {canEdit && <Row icon={<Pencil className="size-5" />} onClick={close(onEdit)}>Modifier la recette</Row>}
          {owns && (
            <Row icon={<Camera className="size-5" />} disabled={uploadingPhoto} onClick={() => input.current?.click()}>
              {uploadingPhoto ? 'Envoi de la photo…' : 'Changer la photo'}
            </Row>
          )}
          {owns && <Row icon={<Trash2 className="size-5" />} danger onClick={closeThen(onDelete)}>Supprimer la recette</Row>}
        </ul>
        {owns && (
          <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" aria-label="Sélectionner une photo de recette"
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) { onOpenChange(false); onPhoto(file); }
            }} />
        )}
      </div>
    </KitchenSheet>
  );
}

function Row({ icon, children, onClick, disabled, danger }: { icon: ReactNode; children: ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <li className="border-b border-line last:border-0">
      <Pressable scale={0.98} onClick={onClick} disabled={disabled}
        className={`flex min-h-[52px] w-full items-center gap-3 px-4 text-left text-k16 font-semibold disabled:opacity-50 ${danger ? 'text-rose-ink' : 'text-ink'}`}>
        <span aria-hidden="true" className="shrink-0">{icon}</span>
        {children}
      </Pressable>
    </li>
  );
}

export interface DeleteRecipeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  deleting: boolean;
  onConfirm: () => void;
  returnFocusId: string;
}

/** Supprimer est définitif : la feuille le demande une fois, comme l'écran actuel. */
export function DeleteRecipeSheet({ open, onOpenChange, name, deleting, onConfirm, returnFocusId }: DeleteRecipeSheetProps) {
  return (
    <KitchenSheet open={open} onOpenChange={next => { if (!deleting) onOpenChange(next); }} title="Supprimer cette recette ?"
      description={`La recette « ${name} » sera supprimée de ta bibliothèque.`}
      onCloseAutoFocus={event => { event.preventDefault(); document.getElementById(returnFocusId)?.focus(); }}>
      <div className="px-5 pb-6 pt-4">
        {/* Le titre et la phrase sont déjà lus par VoiceOver comme nom et description de la feuille. */}
        <p aria-hidden="true" className="text-k22 font-bold tracking-[-0.02em] text-ink">Supprimer cette recette ?</p>
        <p aria-hidden="true" className="mt-2 text-k16 text-ink-2">La recette « {name} » sera supprimée de ta bibliothèque.</p>
        <div className="mt-5 grid gap-2">
          <Pressable onClick={onConfirm} disabled={deleting} className="h-12 rounded-full bg-rose-ink text-k16 font-semibold text-white disabled:opacity-60">
            {deleting ? 'Suppression…' : 'Supprimer'}
          </Pressable>
          <Pressable onClick={() => onOpenChange(false)} disabled={deleting} className="h-12 rounded-full bg-canvas text-k16 font-semibold text-ink disabled:opacity-60">
            Annuler
          </Pressable>
        </div>
      </div>
    </KitchenSheet>
  );
}
