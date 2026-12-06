import LotQualificationFields,{ type LotDateKind,type QuantityQuality } from './LotQualificationFields';
import { useState, useEffect, useRef } from 'react';
import { calendarDate, namesProduct, normalizeIngredientName, type StockCommand } from '@smart/shared';
import { pendingIntent } from '@/services/stockCommands';
import { InventoryItem } from '@/hooks/useInventory';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useOwnedValue } from '@/lib/ownedStorage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import LocationPicker from './LocationPicker';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
/**
 * `opened` (V11-05 E4): the day the lot was opened, empty for « pas encore ouvert »; `name` (stock fix
 * 2026-12-06): the product of the lot, renamed. A draft kept before either has none.
 */
interface Fields { quantity:string;unit:string;location:string;date:string;dateKind:LotDateKind;quality:QuantityQuality;opened?:string;name?:string }
/** The longest product name, as the database bounds it. */
const NAME_MAX = 120;
export default function QuickStockCorrection({ item,open,onOpenChange,onSave }: { item:InventoryItem;open:boolean;onOpenChange:(value:boolean)=>void;onSave:(id:string,updates:Partial<InventoryItem> & { product_name?:string })=>Promise<void> }) {
  const user = useAuthenticatedUser();
  const current = item.product?.name ?? '';
  const defaults:Fields = { quantity:String(item.quantity),unit:item.unit ?? item.product?.unit_type ?? '',location:item.location ?? '',date:item.expiry_date ?? '',dateKind:item.date_kind ?? 'unknown',quality:item.quantity_quality ?? 'unknown',opened:item.opened_at ?? '',name:current };
  const [fields,setFields,storageError] = useOwnedValue(user.id,`correction:${item.id}`,defaults);
  const [busy,setBusy] = useState(false), [error,setError] = useState<string|null>(null);
  const [pending,setPending] = useState<StockCommand|null>(null), [loading,setLoading] = useState(true);
  const quantityInput=useRef<HTMLInputElement>(null);
  useEffect(()=>{ if (open && !loading && !pending) quantityInput.current?.focus(); },[open,loading,pending]);
  useEffect(() => {
    let active=true;
    void pendingIntent(`inventory-adjust:${item.id}`).then(command => {
      if (!active) return;
      setPending(command);
      if (command?.command_type==='adjust_inventory') {
        const sent=command.payload.items.find(row=>row.id===item.id);
        if (sent) setFields({ quantity:String(sent.quantity),unit:sent.unit,location:sent.location ?? '',date:sent.expiry_date ?? '',dateKind:sent.date_kind ?? 'unknown',quality:sent.quantity_quality ?? 'unknown',opened:sent.opened_at ?? item.opened_at ?? '',name:sent.product_name ?? current });
      }
    }).catch(failure=>{ if (active) setError((failure as Error).message); }).finally(()=>{ if (active) setLoading(false); });
    return()=>{ active=false; };
  },[item.id,item.opened_at,current,setFields]);
  const name = fields.name ?? current;
  const renamed = !!name.trim() && normalizeIngredientName(name) !== normalizeIngredientName(current);
  const patch = (value:Partial<Fields>) => { try { setFields({ ...fields,...value }); } catch (failure) { setError((failure as Error).message); } };
  const save = async () => {
    if (busy) return; const quantity = Number(fields.quantity.replace(',','.'));
    if (!fields.quantity.trim() || !Number.isFinite(quantity) || quantity<0 || !fields.unit.trim()) { setError('Indique une quantité positive ou nulle et son unité.'); return; }
    const opened = fields.opened ?? item.opened_at ?? '';
    if (opened && opened > (calendarDate() ?? '')) { setError('Un lot ne peut pas être ouvert dans le futur.'); return; }
    if (!name.trim()) { setError('Indique le nom du produit.'); return; }
    if (!namesProduct(name)) { setError('Le nom du produit doit contenir une lettre ou un chiffre.'); return; }
    if (name.trim().length > NAME_MAX) { setError(`Le nom du produit tient en ${NAME_MAX} caractères.`); return; }
    setBusy(true); setError(null);
    try { await onSave(item.id,{ quantity,unit:fields.unit,location:fields.location.trim() || null,expiry_date:fields.date,...(!pending || pending.command_type==='adjust_inventory' && pending.payload.items[0].date_kind!==undefined ? { date_kind:fields.dateKind ?? 'unknown' } : {}),...(!pending || pending.command_type==='adjust_inventory' && pending.payload.items[0].quantity_quality!==undefined ? { quantity_quality:fields.quality ?? 'unknown' } : {}),...(opened !== (item.opened_at ?? '') || pending?.command_type==='adjust_inventory' && pending.payload.items[0].opened_at!==undefined ? { opened_at:opened || null } : {}),...(renamed || pending?.command_type==='adjust_inventory' && pending.payload.items[0].product_name!==undefined ? { product_name:name.trim() } : {}) }); onOpenChange(false); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Correction non confirmée.'); setPending(await pendingIntent(`inventory-adjust:${item.id}`).catch(()=>null)); }
    finally { setBusy(false); }
  };
  return <Dialog open={open} onOpenChange={value => { if (!busy) onOpenChange(value); }}><DialogContent className="routine-dialog"><DialogHeader><DialogTitle>Corriger {item.product?.name}</DialogTitle><DialogDescription>La saisie reste conservée jusqu’à confirmation. La date peut rester inconnue.</DialogDescription></DialogHeader>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
      {pending && <p role="status">Une correction envoyée reste à vérifier. Les valeurs envoyées sont conservées et figées jusqu’au résultat.</p>}
      <fieldset className="space-y-4" disabled={busy || loading || !!pending}>
      <label className="block space-y-1">Nom du produit<Input value={name} maxLength={NAME_MAX} autoComplete="off" aria-describedby={renamed ? `rename-${item.id}` : undefined} onChange={e => patch({ name:e.target.value })} /></label>
      {renamed && <p id={`rename-${item.id}`} className="text-sm text-muted-foreground">Ce lot prendra les réglages de « {name.trim()} » (minimum, conditionnement).</p>}
      <label className="block space-y-1">Quantité<Input ref={quantityInput} inputMode="decimal" value={fields.quantity} onChange={e => patch({ quantity:e.target.value })} /></label>
      <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => patch({ quantity:String(Math.max(0,Number(fields.quantity.replace(',','.'))-1)) })}>− 1</Button><Button type="button" variant="outline" onClick={() => patch({ quantity:String(Number(fields.quantity.replace(',','.'))+1) })}>+ 1</Button><Button type="button" variant="outline" onClick={() => patch({ quantity:'0' })}>Il n’en reste plus</Button></div>
      <label className="block space-y-1">Unité<Input value={fields.unit} onChange={e => patch({ unit:e.target.value })} /></label>
      <details className="kitchen-fold text-base"><summary className="text-sm">Zone, date et précision</summary><div className="gap-4">
      <LocationPicker id={`zone-${item.id}`} label="Zone" value={fields.location} onChange={location => patch({ location:location ?? '' })} />
      <label className="block space-y-1">Date utile (facultative)<DateInput value={fields.date} onChange={e => patch({ date:e.target.value })} /></label>
      <LotQualificationFields dateKind={fields.dateKind ?? 'unknown'} quality={fields.quality ?? 'unknown'} onDateKind={dateKind=>patch({ dateKind })} onQuality={quality=>patch({ quality })} />
      <label className="block space-y-1">Ouvert le (facultatif)<DateInput className="h-11" value={fields.opened ?? item.opened_at ?? ''} max={calendarDate() ?? undefined} onChange={e => patch({ opened:e.target.value })} /></label>
      <p className="text-xs text-muted-foreground">Vide : pas encore ouvert. La date d’ouverture fait repartir le repère de conservation.</p>
      </div></details>
      </fieldset>
      {(error || storageError) && <p role="alert" className="text-destructive">{error || storageError}</p>}
      <div className="routine-dialog-footer space-y-2"><Button className="min-h-11 w-full" type="submit" disabled={busy || loading || !!storageError}>{busy ? 'Vérification…' : pending ? 'Vérifier la correction' : 'Confirmer la correction'}</Button><Button className="min-h-11 w-full" type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Reprendre plus tard</Button></div>
    </form>
  </DialogContent></Dialog>;
}
