import { ApiError } from '@/lib/api';
import { confirmDiscard,editDiscard,prepareDiscard,readDiscardDraft,abandonDiscardDraft } from '../stockDiscard';
import { executeStockCommand,getStockCommandResult } from '../stockCommands';
import type { StockCommand,StockCommandResult } from '@smart/shared';
const A='00000000-0000-4000-8000-000000000001',B='00000000-0000-4000-8000-000000000002',ID='40000000-0000-4000-8000-000000000001',LOT='20000000-0000-4000-8000-000000000001',PRODUCT='10000000-0000-4000-8000-000000000001';
let mockOwner=A,mockEvent:Record<string,unknown>|null=null,mockRecordFailure=false,mockLostStockReply=false,mockLot:Record<string,unknown>|null=null;
const mockInsert=jest.fn();
jest.mock('@/integrations/supabase/client',()=>({ supabase:{
  auth:{ getSession:async()=>({ data:{ session:{ user:{ id:mockOwner } } } }) },
  from:(table:string)=>{ let row:Record<string,unknown>|null=null;const query={ select:()=>query,eq:()=>query,
    maybeSingle:async()=>({ data:table==='inventory' ? mockLot : mockEvent,error:null }),
    insert:(value:Record<string,unknown>)=>{ row=value;mockInsert(value);return query; },single:async()=>{
      if (mockRecordFailure) { mockRecordFailure=false;mockEvent=row;return { data:null,error:{ message:'lost' } }; }
      mockEvent=row;return { data:{ id:row?.id },error:null }; } };return query; },
} }));
jest.mock('../stockCommands',()=>({ executeStockCommand:jest.fn(),getStockCommandResult:jest.fn() }));
jest.mock('@/lib/api',()=>({ ApiError:class extends Error { status:number;code:string;constructor(message:string,options:{ status:number;code:string }) { super(message);this.status=options.status;this.code=options.code; } } }));
jest.mock('@/lib/agentEvents',()=>({ dispatchAgentDbChanged:jest.fn() }));
const item={ id:LOT,product_id:PRODUCT,quantity:.3,unit:'kg',stock_version:4,product:{ id:PRODUCT,name:'Farine',category:'Épicerie',unit_type:'g' } };
const receipts=new Map<string,StockCommandResult>();let debits=0;
beforeEach(()=>{
  localStorage.clear();jest.clearAllMocks();mockOwner=A;mockEvent=null;mockRecordFailure=false;mockLostStockReply=false;mockLot=null;receipts.clear();debits=0;
  Object.defineProperty(crypto,'randomUUID',{ configurable:true,value:()=>ID });
  jest.mocked(executeStockCommand).mockImplementation(async(command:StockCommand)=>{
    const existing=receipts.get(command.command_id);if (existing) return existing;
    debits++;const receipt:StockCommandResult={ command_id:command.command_id,command_type:command.command_type,status:'confirmed',inventory_ids:[LOT],
      affected_tables:['inventory','food_waste_events'],waste_ids:['50000000-0000-4000-8000-000000000001'] };
    receipts.set(command.command_id,receipt);
    if (mockLostStockReply) { mockLostStockReply=false;throw new Error('Réseau coupé'); }
    return receipt;
  });
  jest.mocked(getStockCommandResult).mockImplementation(async(id)=>{
    const receipt=receipts.get(id);if (!receipt) throw new ApiError('Pas de reçu',{ status:404,code:'COMMAND_NOT_FOUND' });return receipt;
  });
  prepareDiscard(A,item);
});

test('a loss is one command: the stock and the loss together, on the version of the lot, in its unit; nothing is inserted apart (V11-05 E8)',async()=>{
  editDiscard(A,{ quantity:'0,2',reason:'spoiled',notes:' moisi ',cost:'1,5' });
  await expect(confirmDiscard(A)).resolves.toEqual({ commandId:ID });
  expect(executeStockCommand).toHaveBeenCalledWith({ command_id:ID,command_type:'review_inventory',payload_version:1,payload:{ items:[
    { id:LOT,expected_version:4,action:'waste',quantity:.2,unit:'kg',reason:'spoiled',cost:1.5,notes:'moisi' }] } },A);
  expect(mockInsert).not.toHaveBeenCalled();
  expect(readDiscardDraft(A)).toBeNull();
});

test('a lost reply is checked before the same command is sent again; the loss is written once',async()=>{
  mockLostStockReply=true;
  await expect(confirmDiscard(A)).rejects.toThrow('Réseau');
  expect(readDiscardDraft(A)?.command?.command_id).toBe(ID);
  expect(()=>editDiscard(A,{ quantity:'1',reason:'other',notes:'',cost:'' })).toThrow('Vérifie');
  await expect(confirmDiscard(A)).resolves.toEqual({ commandId:ID });
  expect(getStockCommandResult).toHaveBeenCalledWith(ID,A);
  expect(debits).toBe(1);expect(mockInsert).not.toHaveBeenCalled();
  expect(readDiscardDraft(A)).toBeNull();
});

test('a lot changed since the dialog opened is read again: its version and what is left, to confirm again',async()=>{
  editDiscard(A,{ quantity:'0,3',reason:'expired',notes:'',cost:'' });
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new ApiError('Conflit',{ status:409,code:'CONFLICT' }));
  mockLot={ quantity:.25,stock_version:6,unit:'kg' };
  await expect(confirmDiscard(A)).rejects.toThrow('Ce lot a changé entre-temps : il en reste 0,25 kg. Vérifie la quantité jetée, puis confirme de nouveau.');
  expect(readDiscardDraft(A)).toMatchObject({ command:null,version:6,quantity:'0,25' });
  await confirmDiscard(A);
  expect(jest.mocked(executeStockCommand).mock.calls[1][0].payload).toEqual({ items:[expect.objectContaining({ expected_version:6,quantity:.25 })] });
});

test('a declaration begun before E8 is finished by its former path: stock debited by its command, the loss inserted once',async()=>{
  localStorage.clear();
  const legacy={ owner:A,event_id:ID,inventory_id:LOT,product_id:PRODUCT,product_name:'Farine',category:'Épicerie',quantity:'0.3',unit:'kg',reason:'expired',
    notes:'',cost:'',occurred_at:'2026-11-30T10:00:00.000Z',stock_confirmed:true,
    command:{ command_id:ID,command_type:'consume_inventory',payload_version:1,payload:{ items:[{ id:LOT,quantity:.3,unit:'kg' }] } } };
  localStorage.setItem(`v10-routine:${A}:stock-discard`,JSON.stringify(legacy));
  receipts.set(ID,{ command_id:ID,command_type:'consume_inventory',status:'confirmed',affected_tables:['inventory'] });
  mockRecordFailure=true;
  await expect(confirmDiscard(A)).rejects.toThrow('stock est confirmé');
  await expect(confirmDiscard(A)).resolves.toEqual({ commandId:null });
  expect(debits).toBe(0);expect(mockInsert).toHaveBeenCalledTimes(1);
  expect(mockEvent).toMatchObject({ id:ID,user_id:A,quantity:.3,unit_type:'kg',reason:'expired' });
  expect(readDiscardDraft(A)).toBeNull();
});

test('account changes, receipt read failures and local storage refusal prevent an additional write',async()=>{
  mockOwner=B;await expect(confirmDiscard(A)).rejects.toThrow('Reconnecte-toi');expect(debits).toBe(0);
  mockOwner=A;mockLostStockReply=true;await expect(confirmDiscard(A)).rejects.toThrow();
  jest.mocked(getStockCommandResult).mockRejectedValueOnce(new ApiError('Indisponible',{ status:503,code:'MIGRATION_REQUIRED' }));
  await expect(confirmDiscard(A)).rejects.toThrow('Indisponible');expect(debits).toBe(1);
  localStorage.clear();prepareDiscard(A,item);
  const spy=jest.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{ throw new Error('Quota'); });
  await expect(confirmDiscard(A)).rejects.toThrow('conserver');expect(debits).toBe(1);spy.mockRestore();
  expect(mockInsert).not.toHaveBeenCalled();
});

test('a rate-limited loss keeps its command; the retry reads the receipt before resending',async()=>{
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new ApiError('Trop de demandes',{ status:429,code:'RATE_LIMITED' }));
  await expect(confirmDiscard(A)).rejects.toMatchObject({ status:429 });
  expect(readDiscardDraft(A)?.command?.command_id).toBe(ID);
  await confirmDiscard(A);
  expect(getStockCommandResult).toHaveBeenCalledWith(ID,A);
  expect(debits).toBe(1);
});

test('another product cannot replace an unresolved declaration, and an invalid amount or cost never writes anything',async()=>{
  expect(()=>prepareDiscard(A,{ ...item,id:'20000000-0000-4000-8000-000000000002' })).toThrow('précédente');
  editDiscard(A,{ quantity:'',reason:'other',notes:'',cost:'' });await expect(confirmDiscard(A)).rejects.toThrow('quantité positive');
  editDiscard(A,{ quantity:'0,1',reason:'other',notes:'',cost:'100001' });await expect(confirmDiscard(A)).rejects.toThrow('coût estimé');
  expect(debits).toBe(0);
  abandonDiscardDraft(A);expect(readDiscardDraft(A)).toBeNull();
  expect(prepareDiscard(A,{ ...item,id:'20000000-0000-4000-8000-000000000002' }).inventory_id).not.toBe(LOT);
});

// Review 2026-12-01.
test('a lot gone when a conflict is read again: the declaration waits no more and can be abandoned',async()=>{
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new ApiError('Conflit',{ status:409,code:'CONFLICT' }));
  mockLot=null;
  await expect(confirmDiscard(A)).rejects.toThrow('Ce lot n’est plus dans ton stock');
  expect(readDiscardDraft(A)?.command).toBeNull();
  expect(()=>abandonDiscardDraft(A)).not.toThrow();
  expect(readDiscardDraft(A)).toBeNull();
});

test('a loss sent, then undone since, is not taken for done: the lot is read again, to declare again',async()=>{
  mockLostStockReply=true;
  await expect(confirmDiscard(A)).rejects.toThrow('Réseau');
  receipts.set(ID,{ ...receipts.get(ID)!,reversed_by_command_id:'40000000-0000-4000-8000-000000000009' });
  mockLot={ quantity:.3,stock_version:6,unit:'kg' };
  await expect(confirmDiscard(A)).rejects.toThrow('Cette perte a été annulée entre-temps : le stock est rétabli. Confirme de nouveau pour la déclarer.');
  expect(readDiscardDraft(A)).toMatchObject({ command:null,version:6 });
  expect(debits).toBe(1);
});
