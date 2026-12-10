import { useEffect, useRef, useState, type DragEvent } from 'react';
import type { MenuEntryView } from '@/hooks/useWeeklyMenu';
import { dropHint, dropTarget, type DropTarget, type MenuSlotRef } from '@/lib/menuEdit';
import type { CardDrag, MenuCardActions } from './MenuEntryCard';

/** What a slot of the computer grid does while a meal is held over it. */
export interface SlotDrop {
  /** What the drop would do there; nothing on the meal's own place or while nothing is held over it. */
  shown: DropTarget | null;
  /** The words the slot shows meanwhile. */
  hint: string | null;
  props: {
    'data-drop'?: DropTarget['kind'];
    onDragOver: (event: DragEvent) => void;
    onDragLeave: (event: DragEvent) => void;
    onDrop: (event: DragEvent) => void;
  };
}

/**
 * V11-01 E3d (D5) — on the computer grid, the meal held by the pointer and the slot it is over; a meal
 * dropped on a slot moves there, or swaps, as « Déplacer… » does. Shared by the current grid and the new
 * interface's (refonte 2026-12-10), moved from MenuWeekGrid without change.
 */
export function useMenuDrag(weekStart: string, entries: MenuEntryView[], actions: MenuCardActions) {
  const [held,setHeld]=useState<MenuEntryView|null>(null);
  const [over,setOver]=useState<string|null>(null);
  /** The meal whose drag started; the state follows on the next task, once the browser has its drag image. */
  const starting=useRef<string|null>(null);
  const canDrag=!!actions.onDrop && actions.busyId===null;
  const letGo=()=>{ starting.current=null;setHeld(null);setOver(null); };
  // The meal as the week shows it now (its version is the one the server checks).
  const live=held ? entries.find(entry=>entry.id===held.id) ?? null : null;
  // Review of E3d: the grid never stays held. Its card left the week or moved (the browser then sends no
  // dragend), another edit started, or the week changed: the meal is let go.
  const moved=!!held && (!live || live.day_of_week!==held.day_of_week || live.meal_type!==held.meal_type);
  useEffect(()=>{ if (moved || (held && actions.busyId!==null)) letGo(); },[moved,held,actions.busyId]);
  useEffect(()=>letGo,[weekStart]);
  // A drop outside the window, or Échap, ends the drag on the card: these catch it even if the card is gone.
  useEffect(()=>{
    if (!held) return;
    const end=()=>letGo();
    window.addEventListener('dragend',end,true);window.addEventListener('drop',end);
    return ()=>{ window.removeEventListener('dragend',end,true);window.removeEventListener('drop',end); };
  },[held]);
  const startDrag=(entry:MenuEntryView)=>{
    starting.current=entry.id;
    window.setTimeout(()=>{ if (starting.current===entry.id) setHeld(entry); },0);
  };
  /** A slot of the computer grid takes a drop where it moves or swaps the meal held. */
  const slotDrop=(slot:MenuSlotRef):SlotDrop=>{
    const key=`${slot.day_of_week}:${slot.meal_type}`;
    const target=live && !moved ? dropTarget(live,slot,entries) : null;
    const accepted=target?.kind==='move' || target?.kind==='swap';
    const shown=over===key && target && target.kind!=='same' ? target : null;
    return { shown, hint:shown ? dropHint(shown) : null, props:{
      'data-drop':shown?.kind,
      onDragOver:(event:DragEvent)=>{
        if (!live) return;
        setOver(key);
        // The drop is allowed only where it moves or swaps; elsewhere the browser shows it is not.
        if (accepted) event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect=accepted ? 'move' : 'none';
      },
      onDragLeave:(event:DragEvent)=>{
        if (!event.currentTarget.contains(event.relatedTarget as Node|null)) setOver(current=>current===key ? null : current);
      },
      onDrop:(event:DragEvent)=>{
        event.preventDefault();
        const entry=live;
        letGo();
        // Judged again on the week as it stands, and only while no other edit runs.
        const now=entry && actions.busyId===null ? dropTarget(entry,slot,entries) : null;
        if (entry && now && (now.kind==='move' || now.kind==='swap')) actions.onDrop?.(entry,slot,now.kind==='swap' ? now.occupant : null);
      },
    } };
  };
  /** A card of the computer grid, held by the pointer; none without a drop to send it to. */
  const cardDrag=(entry:MenuEntryView):CardDrag|undefined=>actions.onDrop
    ? { enabled:canDrag,dragging:held?.id===entry.id,onStart:()=>startDrag(entry),onEnd:letGo } : undefined;
  return { held, slotDrop, cardDrag };
}
