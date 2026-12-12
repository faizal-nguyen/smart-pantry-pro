import type { ReactNode, Ref } from 'react';

export interface LargeTitleProps {
  title: string;
  /** Une ligne au-dessus du titre : un compte, une date. */
  kicker?: ReactNode;
  /** L'action principale de l'écran, à droite du titre. */
  trailing?: ReactNode;
  /** Pour y placer le focus à l'ouverture d'une sous-page : le titre devient focalisable par script. */
  titleRef?: Ref<HTMLHeadingElement>;
}

/** Grand titre d'écran de la nouvelle interface, comme les grands titres d'iOS. */
export function LargeTitle({ title, kicker, trailing, titleRef }: LargeTitleProps) {
  return (
    <header className="flex items-end justify-between gap-3 px-4 pb-4 pt-2">
      <div className="min-w-0">
        {kicker && <p className="mb-0.5 text-k15 font-medium text-ink-3">{kicker}</p>}
        {/* `!` : la règle `.kitchen-main h1` d'avant la refonte (index.css) fixe le poids et l'approche. */}
        <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="text-k34 !font-extrabold leading-[1.05] !tracking-[-0.035em] text-ink outline-none">{title}</h1>
      </div>
      {trailing}
    </header>
  );
}
