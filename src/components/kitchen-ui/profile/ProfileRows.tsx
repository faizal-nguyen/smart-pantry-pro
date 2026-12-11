import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';

export interface ProfileGroupProps {
  title?: string;
  /** Une phrase sous le groupe, comme les notes de bas de groupe d'iOS. */
  hint?: string;
  children: ReactNode;
}

/** Groupe de lignes du Profil : un titre, puis une carte blanche aux lignes séparées par un filet. */
export function ProfileGroup({ title, hint, children }: ProfileGroupProps) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined} className="mt-7 px-4">
      {title && <h2 id={id} className="px-1 pb-2 text-k18 !font-bold !tracking-[-0.02em] text-ink">{title}</h2>}
      <div className="overflow-hidden rounded-[24px] bg-elevated shadow-card ring-1 ring-line [&>*+*]:border-t [&>*+*]:border-line">{children}</div>
      {hint && <p className="px-1 pt-2 text-k13 text-ink-3">{hint}</p>}
    </section>
  );
}

const ROW = 'flex min-h-[58px] w-full items-center gap-3 px-3.5 py-2 text-left outline-none transition-colors hover:bg-canvas/70 active:bg-canvas focus-visible:bg-canvas focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink';

interface RowContentProps {
  emoji?: string;
  label: string;
  value?: string;
}

function RowContent({ emoji, label, value }: RowContentProps) {
  return (
    <>
      {emoji && (
        <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-canvas">
          <Emoji name={emoji} size={24} />
        </span>
      )}
      <span className="k-profile-row-text min-w-0 flex-1">
        <span className="k-profile-row-line">
          <span className="text-k16 font-medium text-ink">{label}</span>
          {value && <span className="k-profile-row-value text-k15 text-ink-3">{value}</span>}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink/25" strokeWidth={2.4} aria-hidden="true" />
    </>
  );
}

export interface ProfileLinkRowProps extends RowContentProps {
  to: string;
  /** Retrouve la ligne au retour d'une rubrique, pour y rendre le focus. */
  rowId: string;
}

export function ProfileLinkRow({ to, rowId, ...content }: ProfileLinkRowProps) {
  return (
    <Link to={to} data-profile-row={rowId} className={ROW}>
      <RowContent {...content} />
    </Link>
  );
}

export interface ProfileButtonRowProps extends RowContentProps {
  onClick: () => void;
  /** Retrouve le bouton à la fermeture de sa feuille, pour y rendre le focus. */
  action?: string;
}

export function ProfileButtonRow({ onClick, action, ...content }: ProfileButtonRowProps) {
  return (
    <button type="button" onClick={onClick} data-profile-action={action} className={ROW}>
      <RowContent {...content} />
    </button>
  );
}

/** « Se déconnecter » : une ligne centrée, en rouge, sans chevron (comme dans Réglages d'iOS). */
export function ProfileDangerRow({ label, onClick, action }: { label: string; onClick: () => void; action?: string }) {
  return (
    <button type="button" onClick={onClick} data-profile-action={action} className={cn(ROW, 'justify-center text-k16 font-semibold text-rose-ink')}>
      {label}
    </button>
  );
}
