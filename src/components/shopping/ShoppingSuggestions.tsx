import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { isDismissed, parseDismissals, type Dismissals } from '@smart/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import UnitSelect from '@/components/shopping/UnitSelect';
import type { FrequentView, RestockView, SuggestionsStatus } from '@/hooks/useShoppingSuggestions';
import { editableQuantity, typedQuantity } from '@/lib/menuShoppingReview';
import { useOwnedValue } from '@/lib/ownedStorage';
import { frequentReason, ofProduct, restockNotes, restockReason, suggestionAmount } from '@/lib/shoppingSuggestionText';

export interface SuggestionAdd { productId: string; name: string; quantity: number; unit: string; origin: 'restock' | 'frequent' }
export interface ShoppingSuggestionsProps {
  owner: string;
  status: SuggestionsStatus;
  restock: RestockView[];
  frequent: FrequentView[];
  /** Products proposed before dismissals: a dismissal of any other is forgotten. */
  candidates: ReadonlySet<string>;
  /** An action of the page runs: nothing else is sent meanwhile. */
  busy: boolean;
  now: Date;
  /** Sends the add; true once confirmed. */
  onAdd: (item: SuggestionAdd) => Promise<boolean>;
  onRetry: () => void;
  /** Where the focus goes when no proposal is left. */
  fallbackFocusId?: string;
}

type Block = 'restock' | 'frequent';
interface Proposal { block: Block; productId: string; name: string; quantity: number | null; unit: string | null; lastStoredAt: string | null;
  counted: number | null; reason: string; notes: string[]; verify: boolean }
interface Editing { productId: string; quantity: string; unit: string; error: string | null }

const TITLES: Record<Block, string> = { restock: 'Réassort', frequent: 'Rachats fréquents' };
const FOLDS = { restock: false, frequent: false };
const DISMISS_REFUSED = 'Ce choix ne peut pas être gardé sur cet appareil : la proposition reste affichée.';

/**
 * V11-05 E7 — « Réassort » (D5) and « Rachats fréquents » (D10) above the list: each proposal is
 * added in one tap, changed first, or dismissed until the product is put away again. Nothing is
 * written without a gesture; the add is announced with its undo by the page.
 */
export default function ShoppingSuggestions({ owner, status, restock, frequent, candidates, busy, now, onAdd, onRetry, fallbackFocusId }: ShoppingSuggestionsProps) {
  const [folds, setFolds] = useOwnedValue(owner, 'shopping-suggestions-open', FOLDS);
  const [stored, setStored] = useOwnedValue<unknown>(owner, 'shopping-suggestions-dismissed', {});
  const dismissals: Dismissals = parseDismissals(stored) ?? {};
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<Editing | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sending = useRef(false), root = useRef<HTMLElement>(null);
  const [focusNext, setFocusNext] = useState<{ productId?: string; block?: Block; fallback?: boolean } | null>(null);

  const proposals: Proposal[] = [
    ...restock.map(item => ({ block: 'restock' as const, productId: item.productId, name: item.name, quantity: item.quantity, unit: item.unit,
      lastStoredAt: item.lastStoredAt, counted: item.counted, reason: restockReason(item), notes: restockNotes(item), verify: item.kind === 'verify' })),
    ...frequent.map(item => ({ block: 'frequent' as const, productId: item.productId, name: item.name, quantity: item.quantity, unit: item.unit,
      lastStoredAt: item.lastStoredAt, counted: null, reason: frequentReason(item, now), notes: [], verify: false })),
  ].filter(item => !added.has(item.productId) && !isDismissed(dismissals[item.productId], item.lastStoredAt, item.counted));
  const shown = (block: Block) => proposals.filter(item => item.block === block);

  // A product added stays hidden until the list read again holds it (then it is no more a candidate).
  useEffect(() => {
    setAdded(previous => { const kept = [...previous].filter(id => candidates.has(id)); return kept.length === previous.size ? previous : new Set(kept); });
  }, [candidates]);
  // A dismissal of a product no more proposed (restocked, listed, no more frequent) is forgotten: its next need shows.
  useEffect(() => {
    if (status !== 'ready') return;
    const stale = Object.keys(dismissals).filter(id => !candidates.has(id));
    if (!stale.length) return;
    try { setStored(Object.fromEntries(Object.entries(dismissals).filter(([id]) => candidates.has(id)))); }
    catch { /* Kept for now: the cleaning is tried again on the next reading. */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, candidates, stored]);
  // The focus moves once the proposal has left the screen.
  useEffect(() => {
    if (!focusNext) return;
    setFocusNext(null);
    const scope = root.current;
    const target = (focusNext.productId && scope?.querySelector<HTMLElement>(`[data-suggestion="${focusNext.productId}"] button`))
      || (focusNext.block && scope?.querySelector<HTMLElement>(`[data-suggestion-block="${focusNext.block}"] > summary`))
      || (fallbackFocusId ? document.getElementById(fallbackFocusId) : null);
    target?.focus({ preventScroll: true });
  }, [focusNext, fallbackFocusId]);

  if (status === 'waiting') return null;
  if (status === 'error') return <p className="kitchen-suggestions-error">Suggestions indisponibles.{' '}
    <Button variant="link" className="min-h-11 px-1" onClick={onRetry}>Réessayer</Button></p>;
  if (!proposals.length) return null;

  const locked = busy || status === 'refreshing';
  /** Where the focus goes after this proposal leaves: its neighbour, else the other block, else out. */
  const after = (item: Proposal) => {
    const list = shown(item.block), index = list.findIndex(other => other.productId === item.productId);
    const neighbour = list[index + 1] ?? list[index - 1];
    if (neighbour) return { productId: neighbour.productId };
    const other: Block = item.block === 'restock' ? 'frequent' : 'restock';
    return shown(other).length ? { block: other } : { fallback: true };
  };
  const send = async (item: Proposal, quantity: number, unit: string) => {
    if (sending.current || locked) return;
    sending.current = true;
    try {
      const next = after(item);
      if (await onAdd({ productId: item.productId, name: item.name, quantity, unit, origin: item.block })) {
        setAdded(previous => new Set([...previous, item.productId]));
        setEditing(null);
        setFocusNext(next);
      }
    } finally { sending.current = false; }
  };
  const sendEdited = (item: Proposal) => {
    if (!editing) return;
    const quantity = typedQuantity(editing.quantity), unit = editing.unit.trim();
    if (quantity === null || !unit) { setEditing({ ...editing, error: quantity === null ? 'Indique une quantité positive.' : 'Indique l’unité.' }); return; }
    void send(item, quantity, unit);
  };
  const dismiss = (item: Proposal) => {
    const next = after(item);
    try {
      setStored({ ...dismissals, [item.productId]: { storedAt: item.lastStoredAt, counted: item.counted } });
      setNotice(null);
      setFocusNext(next);
    } catch { setNotice(DISMISS_REFUSED); }
  };
  const toggle = (block: Block) => (event: MouseEvent) => {
    event.preventDefault();
    try { setFolds({ ...FOLDS, ...folds, [block]: !folds[block] }); } catch { setNotice('Ce réglage ne peut pas être gardé sur cet appareil.'); }
  };

  return <section ref={root} className="kitchen-suggestions" aria-label="Suggestions de courses">
    {status === 'refreshing' && <p role="status" className="kitchen-suggestions-status">Mise à jour des suggestions…</p>}
    {notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}
    {(['restock', 'frequent'] as const).map(block => {
      const items = shown(block);
      if (!items.length) return null;
      return <details key={block} className="kitchen-fold kitchen-suggestion-block" data-suggestion-block={block} open={!!folds[block]}>
        <summary tabIndex={0} onClick={toggle(block)}><h2 className="kitchen-fold-title">{TITLES[block]} ({items.length})</h2></summary>
        <div><ul className="kitchen-suggestion-list">{items.map(item => {
          const edit = editing?.productId === item.productId ? editing : null;
          const amount = item.quantity !== null && item.unit ? suggestionAmount(item.quantity, item.unit) : null;
          const errorId = `suggestion-error-${item.productId}`;
          return <li key={item.productId} className="kitchen-suggestion" data-suggestion={item.productId} data-verify={item.verify || undefined}>
            <div className="kitchen-suggestion-text">
              <p className="kitchen-suggestion-name">{item.name}</p>
              <p className="kitchen-suggestion-reason">{item.reason}</p>
              {item.notes.map(note => <p key={note} className="kitchen-suggestion-note">{note}</p>)}
            </div>
            {edit ? <div className="kitchen-suggestion-edit">
              <label className="text-sm space-y-1">Quantité
                <Input className="h-11" inputMode="decimal" aria-label={`Quantité de ${item.name}`} value={edit.quantity} disabled={locked}
                  aria-invalid={!!edit.error} aria-describedby={edit.error ? errorId : undefined}
                  onChange={event => setEditing({ ...edit, quantity: event.target.value, error: null })} />
              </label>
              <UnitSelect id={`suggestion-unit-${item.productId}`} label={`Unité de ${item.name}`} value={edit.unit} disabled={locked}
                onChange={unit => setEditing({ ...edit, unit, error: null })} />
              {edit.error && <p id={errorId} role="alert" className="text-sm text-destructive">{edit.error}</p>}
              <div className="kitchen-suggestion-actions">
                <Button className="min-h-11" disabled={locked} aria-label={`Ajouter ${item.name} aux courses`} onClick={() => sendEdited(item)}>Ajouter</Button>
                <Button className="min-h-11" variant="ghost" disabled={locked} onClick={() => setEditing(null)}>Annuler</Button>
              </div>
            </div> : <div className="kitchen-suggestion-actions">
              {amount ? <Button className="min-h-11" disabled={locked} aria-label={`Ajouter ${amount} ${ofProduct(item.name)} aux courses`}
                onClick={() => void send(item, item.quantity!, item.unit!)}>Ajouter {amount}</Button>
                : <Button className="min-h-11" disabled={locked} aria-label={`Ajouter ${item.name}…`}
                  onClick={() => setEditing({ productId: item.productId, quantity: '', unit: item.unit ?? '', error: null })}>Ajouter…</Button>}
              {amount && <Button className="min-h-11" variant="outline" disabled={locked} aria-label={`Modifier la quantité de ${item.name}`}
                onClick={() => setEditing({ productId: item.productId, quantity: editableQuantity(item.quantity!), unit: item.unit!, error: null })}>Modifier</Button>}
              <Button className="min-h-11" variant="ghost" disabled={locked} aria-label={`Écarter ${item.name}`} onClick={() => dismiss(item)}>Écarter</Button>
              {item.verify && <Link className="kitchen-shopping-stock-link" to="/pantry/inventory">Voir le stock</Link>}
            </div>}
          </li>;
        })}</ul></div>
      </details>;
    })}
  </section>;
}
