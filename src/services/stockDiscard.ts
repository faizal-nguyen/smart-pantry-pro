import { z } from 'zod';
import { SHOPPING_PRICE_MAX, StockCommandSchema, WasteReasonSchema, type StockCommand, type StockCommandResult } from '@smart/shared';
import type { InventoryItem } from '@/hooks/useInventory';
import { supabase } from '@/integrations/supabase/client';
import { readOwnedValue, writeOwnedValue } from '@/lib/ownedStorage';
import { ApiError } from '@/lib/api';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';
import { formatShoppingQuantity } from '@/lib/shoppingChanges';
import { executeStockCommand, getStockCommandResult } from './stockCommands';
import { isRolledBackRefusal } from './stockCommandRefusal';

/**
 * A loss declared from a lot. V11-05 E8: one review_inventory with one waste item, on the version of
 * the lot: the stock and the loss written together, undone together. A declaration begun before
 * (a consume_inventory, then a loss inserted apart) is finished by that former path.
 */
export const DiscardDraftSchema = z.object({
  owner:z.string().uuid(), event_id:z.string().uuid(), inventory_id:z.string().uuid(), product_id:z.string().uuid(),
  product_name:z.string(), category:z.string().nullable(), quantity:z.string(), unit:z.string(),
  reason:WasteReasonSchema, notes:z.string(), cost:z.string(), occurred_at:z.string(),
  command:StockCommandSchema.nullable(), stock_confirmed:z.boolean(),
  /** V11-05 E8: the version of the lot when the declaration began; absent from a declaration begun before. */
  version:z.number().int().nonnegative().nullable().optional(),
}).strict().superRefine((draft,ctx)=>{
  if (draft.stock_confirmed && !draft.command) ctx.addIssue({ code:z.ZodIssueCode.custom,message:'Confirmation sans commande' });
  if (!draft.command) return;
  const quantity=Number(draft.quantity.replace(',','.')), command=draft.command;
  const legacy=command.command_type==='consume_inventory' && command.payload.items.length===1 && command.payload.items[0].id===draft.inventory_id
    && command.payload.items[0].quantity===quantity && command.payload.items[0].unit===draft.unit;
  const loss=command.command_type==='review_inventory' && command.payload.items.length===1 && command.payload.items[0].id===draft.inventory_id
    && command.payload.items[0].action==='waste' && command.payload.items[0].quantity===quantity && command.payload.items[0].unit===draft.unit && !draft.stock_confirmed;
  if (!(legacy || loss) || command.command_id!==draft.event_id) ctx.addIssue({ code:z.ZodIssueCode.custom,message:'La commande ne correspond pas à la déclaration' });
});
export type DiscardDraft = z.infer<typeof DiscardDraftSchema>;
const key = 'stock-discard';
export function readDiscardDraft(owner:string): DiscardDraft|null {
  const raw = readOwnedValue<unknown>(owner,key,null);
  if (raw===null) return null;
  const parsed=DiscardDraftSchema.safeParse(raw);
  if (!parsed.success || parsed.data.owner!==owner) throw new Error('La déclaration conservée ne peut pas être relue. Elle reste enregistrée.');
  return parsed.data;
}
export function prepareDiscard(owner:string,item:InventoryItem,reason:DiscardDraft['reason']='expired'): DiscardDraft {
  const existing=readDiscardDraft(owner);
  if (existing) {
    if (existing.inventory_id!==item.id) throw new Error('Reprenez la déclaration de perte précédente avant d’en commencer une autre.');
    return existing;
  }
  const draft=DiscardDraftSchema.parse({ owner,event_id:crypto.randomUUID(),inventory_id:item.id,product_id:item.product_id,
    product_name:item.product?.name ?? 'Produit',category:item.product?.category ?? null,quantity:String(item.quantity),unit:(item.unit ?? item.product?.unit_type ?? '').trim(),
    reason,notes:'',cost:'',occurred_at:new Date().toISOString(),command:null,stock_confirmed:false,version:item.stock_version ?? null });
  writeOwnedValue(owner,key,draft);return draft;
}
export function editDiscard(owner:string,patch:Pick<DiscardDraft,'quantity'|'reason'|'notes'|'cost'>) {
  const draft=readDiscardDraft(owner);
  if (!draft || draft.command || draft.stock_confirmed) throw new Error('Vérifiez la déclaration envoyée avant de la modifier.');
  writeOwnedValue(owner,key,DiscardDraftSchema.parse({ ...draft,...patch }));
}
export function abandonDiscardDraft(owner:string) {
  const draft=readDiscardDraft(owner);
  if (draft?.command || draft?.stock_confirmed) throw new Error('Vérifiez la confirmation envoyée avant de terminer cette déclaration.');
  writeOwnedValue(owner,key,null);
}
async function requireOwner(owner:string) {
  if ((await supabase.auth.getSession()).data.session?.user.id!==owner) throw new Error('Reconnectez-vous au compte qui a commencé cette déclaration.');
}
/** The lot as it stands: its quantity, version and unit. */
async function readLot(owner:string,id:string): Promise<{ quantity:number; stock_version:number; unit:string|null }> {
  const { data,error }=await supabase.from('inventory').select('quantity,stock_version,unit').eq('id',id).eq('user_id',owner).maybeSingle();
  if (error) throw new Error('Ce lot ne peut pas être relu. Réessayez.');
  if (!data) throw new Error('Ce lot n’est plus dans votre stock : la déclaration ne peut pas être confirmée.');
  return { quantity:Number(data.quantity),stock_version:Number(data.stock_version),unit:data.unit ?? null };
}

/** Confirms the declaration; the id of the command to undo (null for a declaration finished by the former path). */
export async function confirmDiscard(owner:string): Promise<{ commandId:string|null }> {
  await requireOwner(owner);
  let draft=readDiscardDraft(owner);
  if (!draft) throw new Error('Aucune déclaration à confirmer.');
  const quantity=Number(draft.quantity.replace(',','.')), cost=draft.cost.trim() ? Number(draft.cost.replace(',','.')) : null;
  if (!draft.quantity.trim() || !Number.isFinite(quantity) || quantity<=0 || quantity>1e9 || !draft.unit.trim()) throw new Error('Indiquez une quantité positive avec une unité connue.');
  if (cost!==null && (!Number.isFinite(cost) || cost<0 || cost>SHOPPING_PRICE_MAX)) throw new Error('Vérifiez le coût estimé (100 000 € au plus) ou laissez-le vide.');
  if (draft.command?.command_type==='consume_inventory') { await finishLegacy(owner,draft,quantity,cost); return { commandId:null }; }
  const wasSent=!!draft.command;
  if (!draft.command) {
    const version=draft.version ?? (await readLot(owner,draft.inventory_id)).stock_version, notes=draft.notes.trim();
    draft={ ...draft,version,command:StockCommandSchema.parse({ command_id:draft.event_id,command_type:'review_inventory',payload_version:1,payload:{ items:[{
      id:draft.inventory_id,expected_version:version,action:'waste',quantity,unit:draft.unit,reason:draft.reason,
      ...(cost!==null ? { cost } : {}),...(notes ? { notes } : {}),
    }] } }) };
    writeOwnedValue(owner,key,draft);
  }
  let commandId:string;
  try {
    if (wasSent) {
      let receipt:StockCommandResult|null=null;
      try { receipt=await getStockCommandResult(draft.command!.command_id,owner); }
      catch (failure) { if (!(failure instanceof ApiError) || failure.status!==404) throw failure; }
      if (receipt?.reversed_by_command_id) {
        // Written, then undone since: nothing is left of it. Declared again under a new identity, the
        // declaration first freed of its command (a lot that cannot be read leaves it abandonable).
        const fresh={ ...draft,command:null,event_id:crypto.randomUUID() };
        writeOwnedValue(owner,key,fresh);
        writeOwnedValue(owner,key,{ ...fresh,version:(await readLot(owner,draft.inventory_id)).stock_version });
        throw new Error('Cette perte a été annulée entre-temps : le stock est rétabli. Confirme de nouveau pour la déclarer.');
      }
    }
    commandId=(await executeStockCommand(draft.command!,owner)).command_id;
  } catch (failure) {
    if (isRolledBackRefusal(failure)) {
      // Refused with its rollback: the declaration waits no more, written before anything is read.
      writeOwnedValue(owner,key,{ ...draft,command:null });
      // The lot changed since the dialog opened: read again, the amount kept within what is left, to confirm again.
      if (failure instanceof ApiError && failure.code==='CONFLICT') {
        const lot=await readLot(owner,draft.inventory_id), kept=Math.min(quantity,lot.quantity);
        writeOwnedValue(owner,key,{ ...draft,command:null,version:lot.stock_version,quantity:formatShoppingQuantity(kept).replace(/[\s\u00a0\u202f]/g,'') });
        throw new Error(`Ce lot a changé entre-temps : il en reste ${formatShoppingQuantity(lot.quantity)} ${draft.unit}. Vérifie la quantité jetée, puis confirme de nouveau.`);
      }
    }
    throw failure;
  }
  await requireOwner(owner);
  writeOwnedValue(owner,key,null);
  return { commandId };
}

/** A declaration begun before V11-05 E8: its stock command, then its loss inserted apart, each once. */
async function finishLegacy(owner:string,start:DiscardDraft,quantity:number,cost:number|null): Promise<void> {
  let draft=start;
  try {
    try { await getStockCommandResult(draft.command!.command_id,owner); }
    catch (failure) { if (!(failure instanceof ApiError) || failure.status!==404 || draft.stock_confirmed) throw failure; }
    // A receipt-only replay also checks that a concurrent tab did not submit different amounts.
    await executeStockCommand(draft.command as StockCommand,owner);
  } catch (failure) {
    if (!draft.stock_confirmed && isRolledBackRefusal(failure)) writeOwnedValue(owner,key,{ ...draft,command:null });
    throw failure;
  }
  await requireOwner(owner);
  draft={ ...draft,stock_confirmed:true };writeOwnedValue(owner,key,draft);
  const existing=await supabase.from('food_waste_events').select('id,user_id,product_id,product_name,category,quantity,unit_type,reason,notes,estimated_cost_eur,occurred_at').eq('id',draft.event_id).eq('user_id',owner).maybeSingle();
  await requireOwner(owner);
  if (existing.error) throw new Error('Le stock est confirmé. La perte reste à enregistrer : réessayez cette déclaration.');
  if (existing.data) {
    if (existing.data.user_id!==owner || existing.data.product_id!==draft.product_id || Number(existing.data.quantity)!==quantity || existing.data.unit_type!==draft.unit || existing.data.reason!==draft.reason ||
        existing.data.product_name!==draft.product_name || existing.data.category!==draft.category || existing.data.notes!==(draft.notes.trim() || null) ||
        (cost===null ? existing.data.estimated_cost_eur!==null : Number(existing.data.estimated_cost_eur)!==cost) ||
        new Date(existing.data.occurred_at).getTime()!==new Date(draft.occurred_at).getTime()) throw new Error('Le stock est confirmé, mais cette déclaration doit être vérifiée avant de poursuivre.');
  } else {
    const saved=await supabase.from('food_waste_events').insert({ id:draft.event_id,user_id:owner,product_id:draft.product_id,
      product_name:draft.product_name,category:draft.category,quantity,unit_type:draft.unit,reason:draft.reason,
      notes:draft.notes.trim() || null,estimated_cost_eur:cost,occurred_at:draft.occurred_at }).select('id').single();
    await requireOwner(owner);
    if (saved.error || saved.data?.id!==draft.event_id) throw new Error('Le stock est confirmé. La perte reste à enregistrer : réessayez cette déclaration.');
  }
  writeOwnedValue(owner,key,null);dispatchAgentDbChanged(['food_waste_events']);
}
