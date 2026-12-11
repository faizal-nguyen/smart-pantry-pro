import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { motion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { spring } from '../motion';
import { MAX_SERVINGS } from './recipeEditModel';
import { inputClass, invalidProps, labelClass } from './recipeEditStyles';

const errorClass = 'mt-1.5 text-k13 font-medium text-rose-ink';

/** Une partie du formulaire, avec son titre. */
export function FormSection({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8 px-4">
      <h2 id={id} className="text-k20 !font-bold !tracking-[-0.02em] text-ink">{title}</h2>
      {hint && <p className="mt-0.5 text-k14 text-ink-3">{hint}</p>}
      <div className="mt-3 space-y-4">{children}</div>
    </section>
  );
}

/** Le message d'erreur d'un champ, relié à lui par aria-describedby. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={`${id}-error`} className={errorClass}>{message}</p> : null;
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Le message est commun à plusieurs champs et rendu ailleurs (`FieldError` de cet identifiant) : le champ s'y relie. */
  errorFor?: string;
}

export function TextField({ id, label, value, onChange, error, errorFor, className, ...rest }: TextFieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input id={id} value={value} onChange={event => onChange(event.target.value)} {...invalidProps(errorFor ?? id, error)} {...rest}
        className={cn(inputClass, 'mt-1.5 h-14')} />
      {!errorFor && <FieldError id={id} message={error} />}
    </div>
  );
}

interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function TextAreaField({ id, label, value, onChange, error, ...rest }: TextAreaFieldProps) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <textarea id={id} value={value} onChange={event => onChange(event.target.value)} rows={3} {...invalidProps(id, error)} {...rest}
        className={cn(inputClass, 'mt-1.5 min-h-24 resize-y py-3.5 leading-snug')} />
      <FieldError id={id} message={error} />
    </div>
  );
}

/** Les portions : moins, le nombre, plus ; de 1 à 100. */
export function ServingsStepper({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const button = 'grid size-11 cursor-pointer place-items-center rounded-full bg-elevated text-ink shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:cursor-default disabled:opacity-40';
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-canvas py-1.5 pl-4 pr-1.5">
      <span id="servings-label" className="text-k17 font-semibold text-ink">Portions</span>
      <div role="group" aria-labelledby="servings-label" className="flex items-center gap-1">
        <button type="button" aria-label="Une portion de moins" disabled={value <= 1} onClick={() => onChange(value - 1)} className={button}>
          <Minus className="size-5" strokeWidth={2.4} aria-hidden="true" />
        </button>
        <output aria-live="polite" className="w-10 text-center text-k20 font-bold tabular-nums text-ink">{value}</output>
        <button type="button" aria-label="Une portion de plus" disabled={value >= MAX_SERVINGS} onClick={() => onChange(value + 1)} className={button}>
          <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Un choix parmi quelques-uns, en contrôle segmenté (comme sur iOS). */
export function Segmented<T extends string | number>({ label, options, value, onChange }: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const thumb = useId();
  return (
    <div>
      <p id={`${thumb}-label`} className={labelClass}>{label}</p>
      <div role="group" aria-labelledby={`${thumb}-label`} className="mt-1.5 grid rounded-full bg-canvas p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(option => {
          const selected = option.value === value;
          return (
            <button key={String(option.value)} type="button" aria-pressed={selected} onClick={() => onChange(option.value)}
              className={cn('relative min-h-11 cursor-pointer rounded-full px-2 text-k15 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink/40',
                selected ? 'text-ink' : 'text-ink-3 hover:text-ink-2')}>
              {selected && <motion.span layoutId={thumb} transition={spring} aria-hidden="true" className="absolute inset-0 rounded-full bg-thumb shadow-[0_1px_3px_rgba(16,16,20,0.12)]" />}
              <span className="relative">{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
