import { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { APP_LOCALE, formatDate, calendarDate } from '@smart/shared';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import MenuEntryCard, { type MenuCardActions } from './MenuEntryCard';
import type { MenuEntryView, MenuMealType } from '@/hooks/useWeeklyMenu';
import type { MenuSlotRef } from '@/lib/menuEdit';
import { useMenuDrag } from './useMenuDrag';
import type { MenuSlot } from './AddRecipeToMenuDialog';

interface MenuWeekGridProps {
  weekStart: string;
  entries: MenuEntryView[];
  onAddSlot: (slot: MenuSlot) => void;
  /** V11-01 E3b: servings, move, leftovers and removal, from the page. */
  actions: MenuCardActions;
  /** A day of this week tapped on the home (`AAAA-MM-JJ`): open, scrolled to and focused. */
  openDay?: string | null;
}
// Same Monday=0 convention as weekly-menu queries and plan_recipe commands.
const DAYS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
/** Room the title of a day needs at the bottom of the window to count as in view. */
const DAY_TITLE_ROOM=120;
const MEALS: { value:MenuMealType;label:string }[]=[
  {value:'breakfast',label:'Petit-déj.'},{value:'lunch',label:'Déjeuner'},
  {value:'dinner',label:'Dîner'},{value:'snack',label:'Collation'},
];

export default function MenuWeekGrid({weekStart,entries,onAddSlot,actions,openDay=null}:MenuWeekGridProps) {
  const computerDays=useRef<HTMLDivElement>(null), phoneDays=useRef<HTMLDivElement>(null);
  // The day comes on whichever list is shown; the hidden one has no box (the tests have none at all).
  useEffect(()=>{
    if (!openDay) return;
    const found=[computerDays.current,phoneDays.current].map(list=>list?.querySelector<HTMLElement>(`[data-day="${openDay}"]`)).filter((day):day is HTMLElement=>!!day);
    const day=found.find(item=>item.getClientRects().length>0) ?? found[found.length-1];
    if (day?.tagName!=='DETAILS') {
      // The computer grid shows every day side by side: no scroll while the day's title is in view.
      const top=day?.getBoundingClientRect().top ?? -1;
      day?.focus({ preventScroll:top>=0 && top<window.innerHeight-DAY_TITLE_ROOM });
      return;
    }
    // On the phone list, the day is brought to the top; its margin keeps its title clear of the header.
    day.scrollIntoView?.({ block:'start' });
    day.querySelector('summary')?.focus({ preventScroll:true });
  },[openDay]);
  const today=calendarDate(useCalendarNow());
  // V11-01 E3d (D5): on the computer grid, the meal held by the pointer and the slot it is over.
  const { held, slotDrop, cardDrag }=useMenuDrag(weekStart,entries,actions);
  const days=DAYS.map((label,index)=>{
    const date=new Date(`${weekStart}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+index);
    return {label,index,date,key:date.toISOString().slice(0,10)};
  });
  const includesToday=days.some(day=>day.key===today);
  /** The slots of a day; on the computer grid (`pointer`), its cards are held and its slots take a drop. */
  const slots=(day:typeof days[number],pointer=false)=>MEALS.map(meal=>{
    const planned=entries.filter(entry=>entry.day_of_week===day.index && entry.meal_type===meal.value);
    const slot:MenuSlotRef={day_of_week:day.index,meal_type:meal.value};
    const drop=pointer ? slotDrop(slot) : null;
    const hint=drop?.hint ?? null;
    return <div className="kitchen-menu-slot" role="group" aria-label={`${day.label} — ${meal.label}`} key={meal.value} {...drop?.props}>
      <h3>{meal.label}</h3>
      {planned.length ? planned.map(entry=><MenuEntryCard key={entry.id} entry={entry} actions={actions}
        drag={pointer ? cardDrag(entry) : undefined}/>) : <button className="kitchen-menu-empty" onClick={()=>onAddSlot({day_of_week:day.index,meal_type:meal.value,day_label:day.label,meal_label:meal.label})} aria-label={`Ajouter une recette — ${day.label} ${meal.label.toLocaleLowerCase(APP_LOCALE)}`}><Plus className="h-4 w-4" aria-hidden="true"/><span>Choisir une recette</span></button>}
      {hint && <p className="kitchen-menu-drop-hint">{hint}</p>}
    </div>;
  });
  const labelDate=(date:Date)=>formatDate(date,'dayMonthShort');
  return <>
    {/* While a meal is held, a slot's content lets the drag through to the slot itself (Chromium sends its buttons no dragover). */}
    <div ref={computerDays} className="kitchen-menu-days" role="group" aria-label="Menus de la semaine" data-holding={held ? 'true' : undefined}>
      {days.map(day=><section key={day.key} className="kitchen-menu-day" data-today={day.key===today} data-day={day.key} tabIndex={day.key===openDay ? -1 : undefined} aria-label={day.label}>
        <header><h2>{day.label}</h2><p>{labelDate(day.date)}</p></header>{slots(day,true)}
      </section>)}
    </div>
    <div ref={phoneDays} className="kitchen-menu-mobile" role="group" aria-label="Menus de la semaine sur petit écran">
      {days.map(day=>{
        const count=entries.filter(entry=>entry.day_of_week===day.index).length;
        return <details key={day.key} className="kitchen-menu-day" data-today={day.key===today} data-day={day.key} open={openDay ? day.key===openDay : includesToday ? day.key===today : day.index===0}>
          <summary><span><strong>{day.label}</strong><span className="kitchen-menu-date">{labelDate(day.date)}</span></span><span>{count} {count===1 ? 'recette':'recettes'}</span></summary>
          <div className="kitchen-menu-mobile-slots">{slots(day)}</div>
        </details>;
      })}
    </div>
  </>;
}
