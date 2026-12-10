import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Pressable } from '../Pressable';

/** Le titre et la phrase visibles d'une feuille ; VoiceOver lit ceux de la feuille elle-même. */
export function SheetHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div aria-hidden="true">
      <p className="text-k24 font-extrabold leading-tight tracking-[-0.03em] text-ink">{title}</p>
      {description && <p className="mt-1 text-k15 text-ink-3">{description}</p>}
    </div>
  );
}

interface RadioPillsProps<T extends string | number> {
  legend: string;
  name: string;
  options: ReadonlyArray<readonly [T, string]>;
  value: T;
  onChange: (value: T) => void;
  /** Une modification est en cours : le choix attend. */
  disabled?: boolean;
}

/** Un choix unique en pastilles : de vrais boutons radio, que les flèches du clavier parcourent. */
export function RadioPills<T extends string | number>({ legend, name, options, value, onChange, disabled }: RadioPillsProps<T>) {
  return (
    <fieldset className="mt-5 min-w-0">
      <legend className="text-k15 font-bold text-ink">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([option, label]) => (
          <label key={String(option)}
            className="relative inline-flex min-h-11 cursor-pointer items-center rounded-full bg-canvas px-4 text-k14 font-semibold text-ink-2 transition-colors has-[:checked]:bg-ink has-[:checked]:text-white has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink has-[:focus-visible]:ring-offset-2">
            <input type="radio" name={name} value={String(option)} checked={value === option} disabled={disabled} onChange={() => onChange(option)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Ce que la feuille dit du choix en cours (annoncé), et le refus de la dernière tentative. */
export function SheetMessages({ status, error }: { status: ReactNode; error?: string | null }) {
  return (
    <>
      <p role="status" className="mt-5 text-k14 font-medium text-ink-3 empty:mt-0">{status}</p>
      {error && <p role="alert" className="mt-3 rounded-[18px] bg-rose px-4 py-3 text-k14 font-semibold text-rose-ink">{error}</p>}
    </>
  );
}

interface ConfirmButtonProps {
  children: ReactNode;
  onClick: () => void;
  /** Rien à confirmer : le bouton est grisé. */
  disabled?: boolean;
  /** La confirmation est en cours : le bouton garde le focus, sans rien refaire. */
  busy?: boolean;
}

/** L'action principale d'une feuille, en bas. */
export function ConfirmButton({ children, onClick, disabled, busy }: ConfirmButtonProps) {
  return (
    <Pressable onClick={onClick} disabled={disabled} aria-disabled={busy || undefined}
      className={cn('mt-6 flex h-14 w-full items-center justify-center rounded-full bg-ink px-4 text-k16 font-bold text-white disabled:opacity-40', busy && 'opacity-60')}>
      {children}
    </Pressable>
  );
}
