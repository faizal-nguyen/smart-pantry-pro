import { Link } from 'react-router-dom';
import { ChefHat, MoreHorizontal, Pencil } from 'lucide-react';
import { formatNumber, pantryDateLabel, type ConservationHint } from '@smart/shared';
import { isUseSoon } from '@/lib/stockOrder';
import { hintLabel, openedLabel } from '@/lib/conservationText';
import type { InventoryItem } from '@/hooks/useInventory';
import { stepsFor, type StockStep } from '@/lib/stockSteps';
import { SWIPE_REVEAL_PX, useSwipeReveal } from '@/hooks/useSwipeReveal';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import NutriScoreBadge from './NutriScoreBadge';
import StockAvatar from './StockAvatar';

export interface StockRowProps {
  item: InventoryItem;
  now: Date;
  /** h3 under a location's heading when the stock is grouped. */
  heading?: 'h2' | 'h3';
  /** V11-05 E4: the conservation marker of a lot without a date (an estimation), if any. */
  hint?: ConservationHint | null;
  highlighted?: boolean;
  photoUrl?: string;
  /** The quantity to show: the one stepped to while the correction waits, or the lot's. */
  quantity: number;
  pending: boolean;
  /** The correction sent has no known outcome (a lost reply): shown as sent, to send again. */
  failed?: boolean;
  onRetry?: () => void;
  disabled?: boolean;
  /** Selection mode (V11-05 E5): a box per row, and no quick step meanwhile. */
  selecting?: boolean;
  selected?: boolean;
  onSelect?: (selected: boolean) => void;
  onStep: (step: StockStep) => void;
  onEdit: () => void;
  onSheet: () => void;
  onShopping: () => void;
  onDiscard: () => void;
  /** « Déplacer… » and « Il n'en reste plus »: from the menu or a swipe, each opens its confirmation. */
  onMove: () => void;
  onEmpty: () => void;
  /** V11-05 E4: « Marquer ouvert… », or the day of an opened lot to correct. */
  onOpen: () => void;
  /** Stock fix 2026-12-06: « Supprimer… », a lot entered by mistake (an empty one too); it opens its confirmation. */
  onRemove: () => void;
}

const STEP_TEXT: Record<StockStep, string> = { minus: '−', plus: '+', half: 'La moitié', empty: 'Il n’en reste plus' };
function stepLabel(step: StockStep, name: string, unit: string): string {
  switch (step) {
    case 'minus': return `Retirer 1 ${unit} de ${name}`;
    case 'plus': return `Ajouter 1 ${unit} à ${name}`;
    case 'half': return `Garder la moitié de ${name}`;
    case 'empty': return `Il n’en reste plus de ${name}`;
  }
}

/**
 * V11-05 E5 — one lot of « Mon stock », in the list or as a card. Its quick steps (D7) change
 * the quantity shown at once; the page sends them together after a pause (useStockSteps). A touch
 * swipe to the left reveals « Il n'en reste plus » and « Déplacer », also in the menu; each opens
 * its confirmation, never validating by itself.
 */
export default function StockRow({ item, now, heading: Heading = 'h2', hint, highlighted, photoUrl, quantity, pending, failed, onRetry, disabled,
  selecting, selected, onSelect, onStep, onEdit, onSheet, onShopping, onDiscard, onMove, onEmpty, onOpen, onRemove }: StockRowProps) {
  const name = item.product?.name ?? 'ce produit';
  const unit = item.unit ?? item.product?.unit_type ?? null;
  const steps = stepsFor(quantity, unit);
  const swipe = useSwipeReveal<HTMLLIElement>(!selecting && !disabled && !pending && !failed);
  const quantityText = Number.isFinite(quantity) ? `${formatNumber(quantity)} ${unit ?? 'unité à vérifier'}` : 'Quantité à vérifier';
  const fromSwipe = (action: () => void) => () => { swipe.close(); action(); };
  return (
    <li ref={swipe.root} id={`stock-${item.id}`} className={`kitchen-stock-row ${highlighted ? 'ring-2 ring-primary' : ''}`} data-selected={selecting ? selected === true : undefined}>
      {swipe.showActions && (
        <div className="kitchen-stock-swipe-actions" style={{ width: SWIPE_REVEAL_PX }}>
          <Button type="button" variant="secondary" className="min-h-11 h-full flex-1 whitespace-normal rounded-none" disabled={item.quantity <= 0}
            aria-label={`Il n’en reste plus de ${name} (confirmation)`} onClick={fromSwipe(onEmpty)}>Il n’en reste plus</Button>
          <Button type="button" className="min-h-11 h-full flex-1 rounded-none" aria-label={`Déplacer ${name}`} onClick={fromSwipe(onMove)}>Déplacer</Button>
        </div>
      )}
      <div className="kitchen-stock-swipe" data-open={swipe.revealed} style={{ transform: swipe.offset ? `translateX(${swipe.offset}px)` : undefined,
        touchAction: swipe.active ? 'pan-y' : undefined }} {...swipe.handlers}>
      {selecting && (
        <label className="flex min-h-11 items-center gap-2 border-b px-4 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={selected === true} onChange={event => onSelect?.(event.target.checked)} />
          Sélectionner {name}
        </label>
      )}
      <div className="kitchen-stock-main">
        <div className="kitchen-stock-identity">
          <StockAvatar key={photoUrl ?? 'none'} name={name} photoUrl={photoUrl} onOpen={onSheet} />
          <div className="min-w-0">
            <Heading className="font-semibold break-words">{item.product?.name ?? 'Produit à vérifier'}<NutriScoreBadge grade={item.product?.nutrition_json?.scores?.nutriScore} /></Heading>
            <p className="font-medium">
              {quantityText}
              {quantity === 0 ? ' · épuisé' : ''}
              {/* Announced at each step with the new quantity, the visible text staying short. */}
              <span className="ml-2 text-xs font-normal text-muted-foreground" aria-live="polite">
                {failed ? 'Non confirmée' : pending ? <>En attente…<span className="sr-only"> {name} : {quantityText}</span></> : ''}
              </span>
            </p>
            {failed && <Button type="button" variant="outline" className="mt-1 min-h-11" aria-label={`Renvoyer la correction de ${name}`} onClick={onRetry}>Renvoyer</Button>}
            <p className="text-sm text-muted-foreground">{item.location || 'Zone non renseignée'}</p>
            {item.notes?.trim() && <p className="whitespace-pre-wrap break-words text-sm">{item.notes}</p>}
            {item.expiry_date || !hint
              ? <p className="kitchen-stock-date" data-soon={isUseSoon(item, now)}>{pantryDateLabel(item.expiry_date, now)}</p>
              : <p className="kitchen-stock-date" data-estimate="true" data-soon={isUseSoon(item, now, hint.from)}>{hintLabel(hint, now)}</p>}
            {item.opened_at && <p className="kitchen-stock-date">{openedLabel(item.opened_at, now)}</p>}
          </div>
        </div>
        <Button variant="outline" className="min-h-11 shrink-0" aria-label={`Corriger ${name}`} onClick={onEdit}><Pencil className="h-4 w-4 mr-2" aria-hidden="true" />Corriger</Button>
      </div>
      <div className="kitchen-stock-commands">
        {steps.length > 0 && (
          <div role="group" aria-label={`Ajuster la quantité de ${name}`} className="flex flex-wrap gap-1 py-1">
            {steps.map(step => (
              <Button key={step} type="button" variant="outline" className="min-h-11 min-w-11" disabled={disabled || selecting || failed || (step !== 'plus' && quantity === 0)}
                aria-label={stepLabel(step, name, unit ?? '')} onClick={() => onStep(step)}>{STEP_TEXT[step]}</Button>
            ))}
          </div>
        )}
        <div className="ml-auto flex items-center">
          <Button variant="ghost" className="min-h-11" asChild><Link to={`/kitchen/recipes?ingredient=${item.product_id}&ingredient_name=${encodeURIComponent(item.product?.name ?? '')}`}><ChefHat className="h-4 w-4 mr-1" aria-hidden="true" />Cuisiner avec</Link></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`Autres actions pour ${name}`}><MoreHorizontal className="h-5 w-5" aria-hidden="true" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="min-h-11" onSelect={onSheet}>Voir la fiche</DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" onSelect={onShopping}>Ajouter aux courses</DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" onSelect={onMove}>Déplacer…</DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" disabled={item.quantity <= 0} onSelect={onOpen}>{item.opened_at ? 'Date d’ouverture…' : 'Marquer ouvert…'}</DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" disabled={item.quantity <= 0} onSelect={onEmpty}>Il n’en reste plus</DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" disabled={item.quantity <= 0} onSelect={onDiscard}>Déclarer une perte</DropdownMenuItem>
              <DropdownMenuItem className="min-h-11 text-destructive focus:text-destructive" onSelect={onRemove}>Supprimer…</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      </div>
    </li>
  );
}
