import type { ReactNode } from 'react';

export interface LargeTitleProps {
  title: string;
  /** Une ligne au-dessus du titre : un compte, une date. */
  kicker?: ReactNode;
  /** L'action principale de l'écran, à droite du titre. */
  trailing?: ReactNode;
}

/** Grand titre d'écran de la nouvelle interface, comme les grands titres d'iOS. */
export function LargeTitle({ title, kicker, trailing }: LargeTitleProps) {
  return (
    <header className="flex items-end justify-between gap-3 px-4 pb-4 pt-2">
      <div className="min-w-0">
        {kicker && <p className="mb-0.5 text-k15 font-medium text-ink-3">{kicker}</p>}
        {/* `!` : la règle `.kitchen-main h1` de l'interface actuelle fixe le poids et l'approche. */}
        <h1 className="text-k34 !font-extrabold leading-[1.05] !tracking-[-0.035em] text-ink">{title}</h1>
      </div>
      {trailing}
    </header>
  );
}
