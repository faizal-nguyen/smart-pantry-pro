import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

/**
 * A cooking left alone for a day, in « À vérifier » (critique of 2026-12-07, P1 « cuisine périmée »):
 * resume it, or abandon it, which the same place offers to undo. The focus follows each change, so
 * that the hand and VoiceOver stay where they acted.
 */
export default function CookingCheck({ id, name, started, abandoned, onAbandon, onUndo }: {
  id: string; name: string; started: string; abandoned: boolean; onAbandon: () => void; onUndo: () => void;
}) {
  const root = useRef<HTMLDivElement>(null), shown = useRef(false);
  useEffect(() => {
    if (shown.current) root.current?.focus();
    shown.current = true;
  }, [abandoned]);
  return <div ref={root} tabIndex={-1} className="kitchen-notice outline-none">
    {abandoned
      ? <><p>La cuisine « {name} » est abandonnée. Aucun ingrédient n’a été déduit.</p>
        <Button variant="outline" className="min-h-11" onClick={onUndo}>Annuler l’abandon</Button></>
      : <><p>Cuisine « {name} » {started || 'commencée à une date inconnue'} : la reprendre ou l’abandonner ?</p>
        <Button variant="outline" className="min-h-11" asChild><Link to={`/kitchen/cooking/${id}`}>Reprendre<span className="sr-only"> {name}</span></Link></Button>
        <Button variant="ghost" className="min-h-11" onClick={onAbandon}>Abandonner<span className="sr-only"> {name}</span></Button></>}
  </div>;
}
