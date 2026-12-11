import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';

const row = 'flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left text-k15 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink';
const smallButton = 'flex h-9 shrink-0 items-center rounded-full px-3.5 text-k14 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ink';

export interface ResumeAction { title: string; detail: string; path: string; cta: string; emoji: string }

/** En tête de l'accueil : une seule chose à reprendre, une cuisine avant des achats à ranger. */
export function ResumeBanner({ next }: { next: ResumeAction }) {
  return (
    <Link to={next.path} className="mx-4 mb-4 flex items-center gap-3 rounded-[26px] bg-ink p-3 pr-3.5 text-page outline-none transition-transform duration-150 active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-ink/30 motion-reduce:transition-none">
      <span className="grid size-[52px] shrink-0 place-items-center rounded-[18px] bg-page/10" aria-hidden="true"><Emoji name={next.emoji} size={34} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-k16 font-semibold">{next.title}</span>
        <span className="block truncate text-k14 text-page/70">{next.detail}</span>
      </span>
      <span className="flex h-10 shrink-0 items-center rounded-full bg-elevated px-4 text-k15 font-semibold text-ink">{next.cta}</span>
    </Link>
  );
}

/** Les lectures en échec, en une alerte ; la toucher relit ce qui peut l'être. */
export function FailureNotice({ failures, onRetry }: { failures: string[]; onRetry?: () => void }) {
  if (failures.length === 0) return null;
  const list = failures.length < 2 ? failures.join('') : `${failures.slice(0, -1).join(', ')} et ${failures[failures.length - 1]}`;
  const text = `Certaines données n’ont pas pu être lues : ${list}.`;
  const className = 'mx-4 mb-4 flex min-h-12 w-[calc(100%-2rem)] items-center rounded-[18px] bg-rose px-4 py-3 text-left text-k15 font-semibold text-rose-ink outline-none focus-visible:ring-2 focus-visible:ring-ink';
  return onRetry
    ? <button type="button" role="alert" onClick={onRetry} className={className}>{text} Toucher pour réessayer.</button>
    : <p role="alert" className={className}>{text}</p>;
}

export interface StaleCooking { id: string; name: string; started: string; abandoned: boolean }

/**
 * « À vérifier », replié : les cuisines laissées de côté (les reprendre ou les abandonner, abandon
 * annulable), un partage de recette en attente, les produits frais à revoir.
 */
export function TodayChecks({ cookings, sharePending, produceCount, onAbandon, onUndo }: {
  cookings: StaleCooking[]; sharePending: boolean; produceCount: number; onAbandon: (id: string) => void; onUndo: () => void;
}) {
  const count = cookings.filter(item => !item.abandoned).length + (sharePending ? 1 : 0) + produceCount;
  if (count === 0 && cookings.length === 0) return null;
  return (
    <details className="group mx-4 mt-9 overflow-hidden rounded-[24px] bg-canvas">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink [&::-webkit-details-marker]:hidden">
        <h2 className="text-k17 !font-bold text-ink">{count ? `À vérifier · ${count}` : 'À vérifier'}</h2>
        <ChevronDown className="size-5 text-ink-3 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <ul className="divide-y divide-ink/5 border-t border-ink/5 bg-elevated">
        {cookings.map(item => <li key={item.id}><CookingRow {...item} onAbandon={() => onAbandon(item.id)} onUndo={onUndo} /></li>)}
        {sharePending && <li><CheckLink to="/share-target" emoji="receipt">Un lien de recette reste à reprendre</CheckLink></li>}
        {produceCount > 0 && (
          <li><CheckLink to="/pantry/inventory#produce-review" emoji="leafy">
            {produceCount} {produceCount === 1 ? 'fruit, légume ou herbe à vérifier' : 'fruits, légumes ou herbes à vérifier'}
          </CheckLink></li>
        )}
      </ul>
    </details>
  );
}

function CheckLink({ to, emoji, children }: { to: string; emoji: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn(row, 'font-medium text-ink')}>
      <Emoji name={emoji} size={28} />
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight className="size-4 shrink-0 text-ink-3" strokeWidth={2.6} aria-hidden="true" />
    </Link>
  );
}

/** Une cuisine laissée de côté : le focus suit l'abandon et son annulation, là où la main a agi. */
function CookingRow({ id, name, started, abandoned, onAbandon, onUndo }: StaleCooking & { onAbandon: () => void; onUndo: () => void }) {
  const root = useRef<HTMLDivElement>(null), shown = useRef(false);
  useEffect(() => {
    if (shown.current) root.current?.focus();
    shown.current = true;
  }, [abandoned]);
  return (
    <div ref={root} tabIndex={-1} className={cn(row, 'flex-wrap')}>
      <Emoji name="cooking" size={28} />
      <p className="min-w-0 flex-1 text-ink">
        {abandoned ? <>« {name} » abandonnée. Aucun ingrédient n’a été déduit.</> : <>« {name} » {started || 'commencée à une date inconnue'}</>}
      </p>
      {abandoned
        ? <Pressable onClick={onUndo} className={cn(smallButton, 'bg-canvas text-ink')}>Annuler l’abandon</Pressable>
        : <span className="flex gap-1.5">
          <Link to={`/kitchen/cooking/${id}`} className={cn(smallButton, 'bg-ink text-page')}>Reprendre<span className="sr-only"> {name}</span></Link>
          <Pressable onClick={onAbandon} className={cn(smallButton, 'bg-canvas text-ink')}>Abandonner<span className="sr-only"> {name}</span></Pressable>
        </span>}
    </div>
  );
}

/** « Mieux manger aujourd'hui », replié : son contenu n'est monté (et lu) qu'une fois ouvert. */
export function LazyDetails({ title, children }: { title: string; children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  return (
    <details className="group mx-4 mt-3 overflow-hidden rounded-[24px] bg-canvas" onToggle={event => { if (event.currentTarget.open) setOpened(true); }}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink [&::-webkit-details-marker]:hidden">
        <h2 className="text-k17 !font-bold text-ink">{title}</h2>
        <ChevronDown className="size-5 text-ink-3 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      {opened && <div className="bg-elevated px-4 py-4">{children}</div>}
    </details>
  );
}

/** Les premiers pas, tant que l'introduction n'est ni faite ni passée. */
export function IntroCard({ saving, onAddStock, onAdvance }: { saving: boolean; onAddStock: () => void; onAdvance: (step: 'done' | 'skipped') => void }) {
  return (
    <section aria-labelledby="today-intro" className="mx-4 mt-3 rounded-[24px] bg-lilac p-4">
      <h2 id="today-intro" className="flex items-center gap-2 text-k17 !font-bold text-ink"><Emoji name="sparkles" size={24} />Prendre tes repères</h2>
      <p className="mt-1 text-k15 text-ink-2">Ajoute quelques ingrédients, puis choisis un repas. Ton profil peut attendre.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Pressable onClick={onAddStock} className={cn(smallButton, 'h-11 bg-ink px-4 text-page')}>Ajouter des ingrédients</Pressable>
        <Link to="/kitchen/recipes" className={cn(smallButton, 'h-11 bg-elevated px-4 text-ink')}>Choisir une recette</Link>
        <Pressable disabled={saving} onClick={() => onAdvance('done')} className={cn(smallButton, 'h-11 text-lilac-ink disabled:opacity-60')}>J’ai pris mes repères</Pressable>
        <Pressable disabled={saving} onClick={() => onAdvance('skipped')} className={cn(smallButton, 'h-11 text-ink-3 disabled:opacity-60')}>Passer l’introduction</Pressable>
      </div>
    </section>
  );
}
