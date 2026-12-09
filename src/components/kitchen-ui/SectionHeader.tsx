import { forwardRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface SectionHeaderProps {
  /** L'identifiant du titre, que la section reprend dans `aria-labelledby`. */
  id: string;
  title: string;
  /** Un lien vers l'écran complet : « Stock », « Menus »… */
  action?: { label: string; to: string };
}

/** Titre de section de la nouvelle interface, avec son lien « voir tout » à droite. */
export const SectionHeader = forwardRef<HTMLHeadingElement, SectionHeaderProps>(function SectionHeader({ id, title, action }, ref) {
  return (
    <div className="flex items-end justify-between gap-3 px-5 pb-3">
      <h2 ref={ref} id={id} tabIndex={-1} className="scroll-mt-24 text-k22 !font-bold leading-tight !tracking-[-0.02em] text-ink outline-none">{title}</h2>
      {action && (
        <Link to={action.to} className="-mr-1 flex min-h-11 shrink-0 items-center gap-0.5 rounded-full px-1 text-k15 font-semibold text-ink-3 outline-none focus-visible:ring-2 focus-visible:ring-ink">
          {action.label}
          <ChevronRight className="size-4" strokeWidth={2.6} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
});
