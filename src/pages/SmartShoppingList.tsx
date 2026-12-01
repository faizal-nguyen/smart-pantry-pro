import { useEffect, useRef, useState } from 'react';
import KitchenPageHeader from '@/components/layout/KitchenPageHeader';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Plus, CalendarDays, Receipt, ArrowUpDown, Share2 } from 'lucide-react';
import { useShoppingList, type ShoppingChangeNotice, type ShoppingItem } from '@/hooks/useShoppingList';
import { useRoutinePreferences } from '@/hooks/useRoutinePreferences';
import { formatMoney, groupByAisle, lineTotal, normalizeIngredientName, shoppingShareText, type ShoppingLineTotal } from '@smart/shared';
import UnitSelect from '@/components/shopping/UnitSelect';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useOwnedValue } from '@/lib/ownedStorage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ShoppingStorageReview from '@/components/shopping/ShoppingStorageReview';
import EditShoppingItemDialog from '@/components/shopping/EditShoppingItemDialog';
import AisleOrderDialog from '@/components/shopping/AisleOrderDialog';
import ShoppingListRow from '@/components/shopping/ShoppingListRow';
import ShoppingSuggestions, { type SuggestionAdd } from '@/components/shopping/ShoppingSuggestions';
import { useShoppingSuggestions } from '@/hooks/useShoppingSuggestions';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
const defaults = { name:'',quantity:'',unit:'pièce',unitChosen:false };
/** The unit of the oldest unchecked row of this product: an add in it tops that row up (V11-05 D16). */
function listedUnit(items:ShoppingItem[],name:string) {
  const key = normalizeIngredientName(name);
  if (!key) return null;
  const row = items.filter(item => !item.is_purchased && normalizeIngredientName(item.product?.name ?? '')===key && (item.unit ?? item.product?.unit_type))
    .sort((a,b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || a.id.localeCompare(b.id))[0];
  return row ? row.unit ?? row.product?.unit_type ?? null : null;
}
/** V11-05 D9: the known line prices of what is left to buy, never presented as complete when some are missing. */
function totalText({ total, missing }: ShoppingLineTotal): string | null {
  const without = missing ? ` · ${missing} ${missing === 1 ? 'article sans prix' : 'articles sans prix'}` : '';
  if (total === null) return missing ? `Aucun prix renseigné${without}` : null;
  return `${missing ? 'Total partiel' : 'Total estimé'} : ${formatMoney(total)}${without}`;
}
/** The system's share sheet when there is one; closing it is not a failure. Otherwise, or if it fails, a copy. */
async function shareOrCopy(text: string): Promise<'shared' | 'copied' | 'dismissed'> {
  if (typeof navigator.share === 'function') {
    try { await navigator.share({ title:'Ma liste de courses',text }); return 'shared'; }
    catch (failure) { if ((failure as { name?: string } | null)?.name === 'AbortError') return 'dismissed'; }
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
export default function SmartShoppingList() {
  const user = useAuthenticatedUser(), shopping = useShoppingList({ notify:false }), preferences = useRoutinePreferences();
  /** After a check confirmed, the row leaves its list: the focus goes to its neighbour, or to the list's heading. */
  const focusAfter = useRef<{ row?: string; heading?: string }|null>(null);
  // V11-05 E7: the suggestions read the list as it is; a list that cannot be read makes them wait.
  const suggestions = useShoppingSuggestions({ shoppingList:shopping.shoppingList,loading:shopping.loading,
    error:shopping.error && !shopping.shoppingList.length ? shopping.error : null,pendingTransfer:shopping.pendingTransfer,isTransferring:shopping.isTransferring });
  /** A ref, not the state: a second tap in the same frame does not start a second write. */
  const running = useRef(false);
  const [form,setForm,storageError] = useOwnedValue(user.id,'shopping-add',defaults);
  const [search,setSearch] = useState(''), [review,setReview] = useState(false), [editing,setEditing] = useState<ShoppingItem|null>(null);
  const [busy,setBusy] = useState<string|null>(null), [error,setError] = useState<string|null>(null);
  const [message,setMessage] = useState<{ text:string; stockLink?:boolean }|null>(null);
  const [adding,setAdding]=useState(false),[quantityOpen,setQuantityOpen]=useState(false);
  const [ordering,setOrdering]=useState(false),[purchasedOpen,setPurchasedOpen]=useState(false);
  // V11-01 E5b: a receipt applied on its own page arrives with its notice, to undo it here. Read once:
  // the history entry forgets it, so a reload or a way back does not announce it again.
  const location = useLocation(), navigate = useNavigate();
  const received = useRef((location.state as { shoppingChange?: ShoppingChangeNotice } | null)?.shoppingChange ?? null);
  // Then « Annuler » takes the focus: it says what was done, and undoes it.
  const undoButton = useRef<HTMLButtonElement>(null), focusUndo = useRef(false);
  useEffect(() => {
    if (!received.current) return;
    shopping.adoptShoppingChange(received.current);
    focusUndo.current = true;
    navigate(`${location.pathname}${location.search}`, { replace:true, state:null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  },[]);
  useEffect(() => { if (focusUndo.current && shopping.lastShoppingChange) { focusUndo.current = false; undoButton.current?.focus(); } },[shopping.lastShoppingChange]);
  // Once nothing runs (the rows are enabled again), on the list as read after the check.
  useEffect(() => {
    const target = focusAfter.current;
    if (busy || !target) return;
    focusAfter.current = null;
    const node = target.row ? document.querySelector<HTMLElement>(`[data-shopping-row="${target.row}"] input[type="checkbox"]`) : null;
    // Without scrolling: on a phone, the page does not jump while the purchases are checked one by one.
    (node ?? (target.heading ? document.getElementById(target.heading) : null))?.focus({ preventScroll:true });
  },[busy,shopping.shoppingList]);
  const patch = (values:Partial<typeof defaults>) => { try { setForm({ ...form,...values }); } catch (failure) { setError((failure as Error).message); } };
  /** One action at a time; true once it is confirmed. */
  const run = async (id:string,operation:()=>Promise<unknown>):Promise<boolean> => {
    if (busy || running.current) return false;
    running.current = true; setBusy(id); setError(null);
    try { await operation(); return true; }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Action non confirmée.'); return false; }
    finally { running.current = false; setBusy(null); }
  };
  // A suggestion is added on its product, with its origin; a refusal reads the suggestions again and is
  // said on the proposal (null once confirmed).
  const addSuggestion = async (item:SuggestionAdd):Promise<string|null> => {
    let refusal:string|null = null;
    const done = await run(`suggest:${item.productId}`,async () => {
      try { await shopping.addToShoppingList({ productName:item.name,productId:item.productId,quantity:item.quantity,unit:item.unit,category:'' },item.origin); }
      catch (failure) { refusal = failure instanceof Error ? failure.message : 'Ajout non confirmé.'; void suggestions.refetch(); throw failure; }
    });
    return done ? null : refusal ?? 'Une autre action est en cours : réessaie dans un instant.';
  };
  // Until the user picks a unit, the one of the row already listed is proposed.
  const proposedUnit = form.unitChosen===true ? null : listedUnit(shopping.shoppingList,form.name);
  const unit = proposedUnit ?? form.unit;
  const add = async () => {
    const quantity = Number(form.quantity.replace(',','.'));
    if (!form.name.trim() || !form.quantity.trim() || !Number.isFinite(quantity) || quantity<=0 || !unit.trim()) throw new Error('Indique le nom, une quantité positive et l’unité.');
    await shopping.addToShoppingList({ productName:form.name.trim(),quantity,unit:unit.trim(),category:'Autres' });
    // The confirmation (row created or topped up) is the hook's last change, with its undo.
    setForm(defaults); setMessage(null);setAdding(false);setQuantityOpen(false);
  };
  const undo = async () => { await shopping.undoLastShoppingChange(); setMessage({ text:'Action annulée.' }); };
  const change = shopping.lastShoppingChange;
  const matches = (item:ShoppingItem) => (item.product?.name ?? '').toLowerCase().includes(search.toLowerCase());
  // V11-05 E6 (D8): what is left to buy, by aisle in the account's order; the checked purchases fold
  // away while some remain, and show again for a search or once nothing is left.
  const order = preferences.data?.aisle_order ?? null;
  const left = shopping.shoppingList.filter(item => !item.is_purchased);
  const toBuy = left.filter(matches), purchased = shopping.shoppingList.filter(item => item.is_purchased && matches(item));
  const aisles = groupByAisle(toBuy,order);
  const total = totalText(lineTotal(toBuy));
  const purchasesForced = !!search.trim() || !left.length, purchasesShown = purchasesForced || purchasedOpen;
  const bought = shopping.getPurchasedCount();
  const share = async () => {
    setError(null);
    try { if (await shareOrCopy(shoppingShareText(shopping.shoppingList,order))==='copied') setMessage({ text:'Liste copiée.' }); }
    catch { setError('Copie impossible. Tes achats restent consultables.'); }
  };
  const toBuyOrder = aisles.flatMap(group => group.rows.map(item => item.id)), purchasedOrder = purchased.map(item => item.id);
  const neighbour = (id:string,order:string[],heading:string) => { const index = order.indexOf(id); return { row:order[index+1] ?? order[index-1],heading }; };
  const toggle = (item:ShoppingItem,checked:boolean) => {
    const next = checked ? neighbour(item.id,toBuyOrder,'shopping-to-buy-title') : neighbour(item.id,purchasedOrder,'shopping-bought-title');
    void run(item.id,async () => { await shopping.togglePurchased(item.id,checked); focusAfter.current = next; });
  };
  const row = (item:ShoppingItem) => <ShoppingListRow key={item.id} item={item} disabled={!!busy || shopping.pendingTransfer}
    checkDisabled={!!busy || shopping.isTransferring || shopping.pendingTransfer} transferring={shopping.isTransferring}
    onToggle={checked => toggle(item,checked)} onEdit={() => setEditing(item)}
    onRemove={() => void run(item.id,() => shopping.removeFromShoppingList(item.id))} />;
  return <div className={`culinary-page kitchen-page kitchen-shopping-page ${bought>0 || shopping.pendingTransfer ? 'has-purchases':''}`}>
    <KitchenPageHeader title="Mes courses" description="Ta liste, du premier achat jusqu’au rangement." actions={<><Button asChild variant="outline" className="min-h-11 shrink-0"><Link to="/shopping/week"><CalendarDays aria-hidden="true" className="h-4 w-4 mr-1" />Courses du menu</Link></Button><Button asChild variant="outline" className="min-h-11 shrink-0"><Link to="/shopping/ticket"><Receipt aria-hidden="true" className="h-4 w-4 mr-1" />Scanner le ticket</Link></Button><Dialog open={adding} onOpenChange={value=>{ if (!busy) setAdding(value); }}><DialogTrigger asChild><Button className="min-h-11 shrink-0"><Plus aria-hidden="true" className="h-4 w-4 mr-1" />Ajouter</Button></DialogTrigger><DialogContent className="routine-dialog"><DialogHeader><DialogTitle>Ajouter aux courses</DialogTitle><DialogDescription>Commence par le nom. La quantité et l’unité seront confirmées avant l’ajout.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={e=>{ e.preventDefault(); if (!quantityOpen) { setQuantityOpen(true);return; } void run('add',add); }}>
          <label className="block text-sm space-y-1">Ajouter un produit<Input className="h-11" value={form.name} onChange={e=>patch({ name:e.target.value })} placeholder="Nom du produit" disabled={!!busy} /></label>
          {quantityOpen ? <div className="grid grid-cols-2 items-start gap-3"><label className="text-sm space-y-1">Quantité<Input autoFocus className="h-11" inputMode="decimal" value={form.quantity} onChange={e=>patch({ quantity:e.target.value })} placeholder="Quantité" disabled={!!busy} /></label><UnitSelect id="shopping-add-unit" label="Unité" value={unit} disabled={!!busy} onChange={value=>patch({ unit:value,unitChosen:true })} hint={proposedUnit ? 'Unité de la ligne déjà prévue : la quantité s’y ajoutera.' : undefined} /></div> : form.quantity && <p className="text-sm">Saisie conservée : {form.quantity} {unit}.</p>}
          {(error || storageError) && <p role="alert" className="text-sm text-destructive">{error || storageError}</p>}
          <div className="routine-dialog-footer"><Button type="submit" disabled={!!busy || !!storageError || !form.name.trim()} className="min-h-11 w-full">{busy==='add' ? 'Ajout en cours…' : quantityOpen ? 'Ajouter aux courses' : 'Préciser la quantité'}</Button></div>
        </form>
      </DialogContent></Dialog></>}/>
    {(error || shopping.error || storageError) && <div role="alert" className="rounded-lg border border-destructive p-3 space-y-2"><p>{error || shopping.error || storageError}</p><Button variant="outline" className="min-h-11" onClick={() => void run('reload',shopping.refetch)}>Actualiser les courses</Button></div>}
    {change && <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border p-3"><p className="min-w-0 flex-1">{change.message}</p><Button ref={undoButton} className="min-h-11" variant="outline" disabled={!!busy} aria-label={`Annuler : ${change.message}`} onClick={() => void run('undo',undo)}>{busy==='undo' ? 'Annulation en cours…' : 'Annuler'}</Button></div>}
    {message && <p role="status">{message.text}{message.stockLink && <> <Link className="inline-flex min-h-11 items-center underline" to="/pantry/inventory">Voir le stock</Link></>}</p>}

    <div className="kitchen-shopping-layout"><div className="kitchen-shopping-work">
    <ShoppingSuggestions owner={user.id} status={suggestions.status} restock={suggestions.restock} frequent={suggestions.frequent}
      candidates={suggestions.candidates} busy={!!busy} now={suggestions.now} onAdd={addSuggestion} onRetry={() => void suggestions.refetch()} retrying={suggestions.retrying}
      fallbackFocusId="shopping-to-buy-title" />
    <label className="kitchen-search">Rechercher dans les courses<Input className="h-11" type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
    {shopping.loading ? <p role="status">Chargement des courses…</p> : shopping.error && !shopping.shoppingList.length ? null : <>
      <section className="kitchen-shopping-group" aria-labelledby="shopping-to-buy-title">
        <div className="kitchen-shopping-group-head">
          <h2 id="shopping-to-buy-title" tabIndex={-1} className="text-lg font-semibold">À acheter ({toBuy.length})</h2>
          <Button variant="outline" className="min-h-11" disabled={preferences.isLoading} onClick={() => setOrdering(true)}><ArrowUpDown aria-hidden="true" className="h-4 w-4 mr-1" />Ordre des rayons</Button>
        </div>
        {total && <p className="kitchen-shopping-total">{total}</p>}
        {!toBuy.length ? <p className="text-sm text-muted-foreground">{left.length ? 'Aucun achat restant ne correspond à ta recherche.' : 'Aucun achat restant. Utilise Ajouter pour préparer tes courses.'}</p>
          : aisles.map(group => <section key={group.aisle.key} className="kitchen-shopping-aisle" aria-labelledby={`shopping-aisle-${group.aisle.key}`}>
            <h3 id={`shopping-aisle-${group.aisle.key}`}>{group.aisle.name} <span>({group.rows.length})</span></h3>
            <ul className="space-y-1">{group.rows.map(row)}</ul>
          </section>)}
      </section>
      <section className="kitchen-shopping-group" data-purchased="true" aria-labelledby="shopping-bought-title">
        <h2 id="shopping-bought-title" tabIndex={-1} className="text-lg font-semibold">Achetés, à ranger ({purchased.length})</h2>
        {!purchased.length ? <p className="text-sm text-muted-foreground">Tes achats cochés apparaîtront ici.</p> : <>
          {!purchasesForced && <Button variant="ghost" className="min-h-11" aria-expanded={purchasedOpen} aria-controls="shopping-bought-list" onClick={() => setPurchasedOpen(value => !value)}>
            {purchasedOpen ? 'Masquer' : 'Afficher'} les achats cochés ({purchased.length})
          </Button>}
          <ul id="shopping-bought-list" className="space-y-1" hidden={!purchasesShown}>{purchased.map(row)}</ul>
        </>}
      </section>
    </>}
    <Button className="min-h-11 justify-self-start" variant="ghost" disabled={shopping.loading || (!!shopping.error && !shopping.shoppingList.length)} onClick={() => void share()}><Share2 aria-hidden="true" className="h-4 w-4 mr-1" />Partager la liste</Button>
    </div><aside className="kitchen-shopping-summary" data-ready={bought>0 || shopping.pendingTransfer} aria-labelledby="shopping-summary-title">
      <h2 id="shopping-summary-title" className="kitchen-section-title">{bought>0 ? `${bought} ${bought===1 ? 'achat à ranger':'achats à ranger'}` : 'Ton panier'}</h2>
      <div className="kitchen-shopping-note">{shopping.loading ? <p>Chargement des achats…</p> : shopping.error && !shopping.shoppingList.length ? <p>Les achats ne peuvent pas être relus pour le moment.</p> : <><p>{bought} sur {shopping.shoppingList.length} achats cochés</p><progress aria-label="Achats cochés" value={bought} max={Math.max(1,shopping.shoppingList.length)} /><p>Vérifie les quantités et les dates avant de ranger tes achats dans le stock.</p></>}</div>
    {(bought>0 || shopping.pendingTransfer) && <Button className="min-h-11 w-full" disabled={!!busy} onClick={() => setReview(true)}>{shopping.pendingTransfer ? 'Vérifier le rangement' : `Ranger mes achats (${bought})`}</Button>}
      <Link className="kitchen-shopping-stock-link" to="/pantry/inventory">Consulter mon stock</Link>
    </aside></div>
    <ShoppingStorageReview open={review} onOpenChange={setReview} items={shopping.shoppingList} busy={shopping.isTransferring} onConfirm={async values => { const result=await shopping.addAllToInventory(values); if (result) setMessage({ text:'Achats rangés.',stockLink:true }); return result; }} />
    <AisleOrderDialog open={ordering} onOpenChange={setOrdering} order={order} onSave={keys => preferences.update({ aisle_order:keys })} />
    {editing && <EditShoppingItemDialog item={editing} open onOpenChange={value => { if (!value) setEditing(null); }} onSave={shopping.updateShoppingItem} />}
  </div>;
}
