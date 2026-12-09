import type { ReactNode } from 'react';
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
}

/**
 * Feuille de la nouvelle interface : poignée, glissement vers le bas pour fermer, voile léger
 * (tiroir vaul, comme le Drawer de shadcn).
 */
export function KitchenSheet({ open, onOpenChange, title, description, children, className, onCloseAutoFocus }: KitchenSheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[60] bg-black/30" />
        <Drawer.Content
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn(
            'fixed inset-x-0 bottom-0 z-[61] mx-auto flex max-h-[94dvh] w-full max-w-[560px] flex-col rounded-t-[36px] bg-white pb-[env(safe-area-inset-bottom)] font-kitchen text-ink shadow-[0_-10px_40px_rgba(0,0,0,.12)] outline-none',
            className,
          )}
        >
          <div aria-hidden="true" className="mx-auto mt-2 h-[5px] w-10 shrink-0 rounded-full bg-black/15" />
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          <Drawer.Description className="sr-only">{description ?? title}</Drawer.Description>
          {children}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
