import { useRef, type ReactNode } from 'react';
import { Drawer } from 'vaul';
import { cn } from '@/lib/utils';

export interface KitchenSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Titre lu par VoiceOver ; l'écran affiche le sien dans `children`. */
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  /** Où rendre le focus à la fermeture, quand l'élément d'origine a disparu (event.preventDefault() puis focus). */
  onCloseAutoFocus?: (event: Event) => void;
  /** Faux pendant un envoi : ni glissement, ni voile, ni Échap ne ferment la feuille (vaul la laisserait à mi-course). */
  dismissible?: boolean;
}

/**
 * Feuille de la nouvelle interface : poignée, glissement vers le bas pour fermer, voile léger
 * (tiroir vaul, comme le Drawer de shadcn).
 */
export function KitchenSheet({ open, onOpenChange, title, description, children, className, onCloseAutoFocus, dismissible = true }: KitchenSheetProps) {
  const content = useRef<HTMLDivElement>(null);
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} dismissible={dismissible}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[60] bg-black/30 dark:bg-black/60" />
        <Drawer.Content
          ref={content}
          // vaul empêche la prise de focus à l'ouverture : le focus resterait sur le bouton, derrière le
          // voile que VoiceOver ignore. La feuille le prend donc elle-même (un champ à autoFocus le garde).
          onOpenAutoFocus={() => content.current?.focus({ preventScroll: true })}
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn(
            'fixed inset-x-0 bottom-0 z-[61] mx-auto flex max-h-[94dvh] w-full max-w-[560px] flex-col rounded-t-[36px] bg-elevated pb-[env(safe-area-inset-bottom)] font-kitchen text-ink shadow-[0_-10px_40px_rgba(0,0,0,.12)] outline-none',
            className,
          )}
        >
          <div aria-hidden="true" className="mx-auto mt-2 h-[5px] w-10 shrink-0 rounded-full bg-black/15 dark:bg-white/25" />
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          <Drawer.Description className="sr-only">{description ?? title}</Drawer.Description>
          {children}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
