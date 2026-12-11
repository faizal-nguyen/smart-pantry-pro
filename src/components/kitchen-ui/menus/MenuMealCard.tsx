import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, GripVertical, MoreHorizontal, Soup } from 'lucide-react';
import { useCookRecipe } from '@/hooks/useCookRecipe';
import { useRefreshWeeklyMenu, type MenuEntryView } from '@/hooks/useWeeklyMenu';
import { leftoverCapacity, servingsBounds, slotLabel } from '@/lib/menuEdit';
import { recipeDetailPath } from '@/lib/recipeLinks';
import { cn } from '@/lib/utils';
import { MENU_ENTRY_DRAG_TYPE, type CardDrag } from '@/components/meal-planning/MenuEntryCard';
import { DishPhoto } from '../DishPhoto';
import { Pressable } from '../Pressable';
import { MealSheet, type MealChoice } from './MealSheet';
import { entryReference, lower, mealLabel, mealMenuId, mealName, portions, type MenuMealActions } from './menusLook';

export interface MenuMealCardProps {
  entry: MenuEntryView;
  actions: MenuMealActions;
  photoUrl: string | null;
  /** Sur la grille d'ordinateur : la carte se saisit au pointeur. */
  drag?: CardDrag;
  /** Un repas est saisi ailleurs sur la grille : la carte laisse passer le glisser jusqu'à son créneau. */
  holding?: boolean;
  /** La version serrée de la grille d'ordinateur. */
  compact?: boolean;
}

/**
 * Un repas du menu dans la nouvelle interface (prototype validé) : sa photo, le repas, son nom, ses
 * portions et s'il est cuisiné. Un appui ouvre la recette ; « … » ouvre sa feuille, qui porte les
 * modifications de la carte actuelle (portions, cuisson, déplacement, restes, retrait), mêmes commandes.
 */
export function MenuMealCard({ entry, actions, photoUrl, drag, holding = false, compact = false }: MenuMealCardProps) {
  const refreshMenu = useRefreshWeeklyMenu();
  const isLeftover = !!entry.leftover_of;
  const origin = isLeftover ? actions.entries.find(item => item.id === entry.leftover_of) ?? null : null;
  const totalTime = entry.prep_time + entry.cook_time;
  // A leftover opens the recipe of its meal; it is never cooked nor counted on its own.
  const reference = entryReference(entry, origin);
  const canOpen = !!reference && (!isLeftover || !!origin);
  // Only a meal planned with its recipe reference can be linked: the server compares them.
  const meal = !isLeftover && entry.recipe_reference
    ? { id: entry.id, version: entry.version, cookedCommandId: entry.cooked_command_id, refresh: refreshMenu }
    : null;
  const cooking = useCookRecipe(!isLeftover && reference ? { ...reference, name: entry.recipe_name, servings: entry.servings } : null, meal);
  const cooked = cooking.status === 'cooked' || cooking.status === 'undoing';
  const busy = actions.busyId === entry.id;
  // One edit at a time: while one runs, every meal's edits wait.
  const locked = actions.busyId !== null;
  const bounds = servingsBounds(entry, actions.entries);
  const canLeftover = !isLeftover && !!entry.recipe_reference && leftoverCapacity(entry, actions.entries) > 0;
  const path = canOpen && reference ? recipeDetailPath(reference, entry.servings, meal?.id) : null;
  const name = mealName(entry);
  const moreId = mealMenuId(entry.id);

  const [sheetOpen, setSheetOpen] = useState(false);
  // The sheet closes first; its choice runs once focus is back on « … », which the page gives it back to.
  const pending = useRef<MealChoice | null>(null);
  const openSheet = () => {
    if (locked) return;
    actions.clearError();
    setSheetOpen(true);
  };
  const choose = (choice: MealChoice) => {
    pending.current = choice;
    setSheetOpen(false);
  };
  const afterSheet = (event: Event) => {
    event.preventDefault();
    document.getElementById(moreId)?.focus();
    const next = pending.current;
    pending.current = null;
    if (next === 'move') actions.onMove(entry);
    else if (next === 'leftover') actions.onLeftover(entry);
    else if (next === 'remove') actions.onRemove(entry);
  };

  const kicker = `${mealLabel(entry.meal_type)}${totalTime > 0 && !isLeftover ? ` · ${totalTime} min` : ''}`;
  const body = (
    <>
      <span className={cn('relative shrink-0 overflow-hidden', compact ? 'size-12 rounded-[14px]' : 'size-16 rounded-[18px]')}>
        <DishPhoto imageUrl={photoUrl} fallbackSize={compact ? 26 : 34} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block font-bold text-ink-3', compact ? 'text-k12' : 'text-k13')}>{kicker}</span>
        <span className={cn('line-clamp-2 font-bold leading-[1.2] tracking-[-0.01em] text-ink', compact ? 'text-k14' : 'text-k16')}>{name}</span>
        <span className={cn('mt-0.5 flex flex-wrap items-center gap-x-2 font-semibold', compact ? 'text-k12' : 'text-k13')}>
          {isLeftover ? (
            <span className="inline-flex items-center gap-1 text-ink-3">
              <Soup className="size-3.5" aria-hidden="true" />
              {origin ? `Reste du ${lower(slotLabel(origin))}` : 'Reste d’un repas d’une autre semaine'}
            </span>
          ) : <span className="text-ink-3">{portions(entry.servings)}</span>}
          {!isLeftover && canOpen && cooked && (
            <span className="inline-flex items-center gap-1 text-mint-ink"><Check className="size-3.5" strokeWidth={3} aria-hidden="true" />Cuisinée</span>
          )}
        </span>
      </span>
    </>
  );

  return (
    <div
      data-menu-entry={entry.id}
      data-dragging={drag?.dragging || undefined}
      aria-busy={busy || undefined}
      draggable={drag?.enabled || undefined}
      onDragStart={drag?.enabled ? event => {
        event.dataTransfer?.setData(MENU_ENTRY_DRAG_TYPE, entry.id);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
        drag.onStart();
      } : undefined}
      onDragEnd={drag ? () => drag.onEnd() : undefined}
      className={cn(
        'relative flex items-center bg-elevated shadow-card ring-1 ring-line transition-opacity motion-reduce:transition-none',
        compact ? 'gap-2.5 rounded-[20px] p-1.5 pr-0.5' : 'gap-3 rounded-[24px] p-2 pr-1',
        drag?.enabled && 'cursor-grab active:cursor-grabbing',
        busy && 'opacity-60', drag?.dragging && 'opacity-45', holding && !drag?.dragging && 'pointer-events-none',
      )}
    >
      {drag?.enabled && <GripVertical className="absolute -left-0.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3/60" aria-hidden="true" />}
      {path ? (
        <Link to={path} draggable={false} className="flex min-w-0 flex-1 items-center gap-3 rounded-[18px] text-left outline-none focus-visible:ring-2 focus-visible:ring-ink">
          {body}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
      )}
      <Pressable id={moreId} scale={0.9} onClick={openSheet} aria-haspopup="dialog" aria-disabled={locked || undefined} aria-label={`Autres actions pour ${name}`}
        className="grid size-11 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-canvas aria-disabled:opacity-40">
        <MoreHorizontal className="size-5" strokeWidth={2.4} aria-hidden="true" />
      </Pressable>

      <MealSheet open={sheetOpen} onOpenChange={setSheetOpen} onCloseAutoFocus={afterSheet} entry={entry} name={name} photoUrl={photoUrl}
        origin={origin} path={path} cooking={!isLeftover && canOpen ? cooking : null} busy={busy} locked={locked} error={actions.error}
        canLess={!locked && entry.servings > bounds.min} canMore={!locked && entry.servings < bounds.max}
        onServings={servings => actions.onServings(entry, servings)} canLeftover={canLeftover} onChoose={choose} />
    </div>
  );
}
