import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import QuickStockCorrection from '../QuickStockCorrection';
import { removeOwnedValue } from '@/lib/ownedStorage';
import { pendingIntent } from '@/services/stockCommands';
import { calendarDate } from '@smart/shared';
const OWNER='00000000-0000-4000-8000-000000000001',ID='20000000-0000-4000-8000-000000000001';
jest.mock('@/hooks/useAuthenticatedUser',()=>({ useAuthenticatedUser:()=>({ id:OWNER }) }));
jest.mock('@/services/stockCommands',()=>({ pendingIntent:jest.fn() }));
jest.mock('@/hooks/useStorageLocations',()=>({ useStorageLocations:()=>({ custom:[{ id:'c1',name:'Cave',kind:'pantry',sort_order:0 }],available:true,create:jest.fn() }) }));
const item={ id:ID,product_id:ID,quantity:1,unit:'kg',expiry_date:'2026-10-09',product:{ id:ID,name:'Farine',unit_type:'kg',category:'Épicerie' } };
beforeEach(()=>{ localStorage.clear();jest.clearAllMocks();jest.mocked(pendingIntent).mockResolvedValue(null); });
test('failed corrections retain quantities, units and dates across closing and reopening',async()=>{
  const save=jest.fn().mockRejectedValue(new Error('Stock modifié'));
  const page=render(<QuickStockCorrection item={item} open onOpenChange={jest.fn()} onSave={save}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  expect(screen.getByLabelText('Quantité')).toHaveFocus();
  fireEvent.change(screen.getByLabelText('Quantité'),{ target:{ value:'750' } });
  fireEvent.change(screen.getByLabelText('Unité'),{ target:{ value:'g' } });
  fireEvent.change(screen.getByLabelText('Date utile (facultative)'),{ target:{ value:'2026-10-12' } });
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  await screen.findByRole('alert');
  expect(save).toHaveBeenCalledWith(ID,expect.objectContaining({ quantity:750,unit:'g',expiry_date:'2026-10-12' }));
  page.unmount();render(<QuickStockCorrection item={item} open onOpenChange={jest.fn()} onSave={save}/>);
  expect(screen.getByLabelText('Quantité')).toHaveValue('750');
  expect(screen.getByLabelText('Date utile (facultative)')).toHaveValue('2026-10-12');
});
// Tests sur téléphone (4 décembre 2026) : le pli ne disait pas qu'il s'ouvre, les dates ressemblaient à du texte.
test('the fold with the zone and dates shows its chevron, and both dates are recognisable date fields',async()=>{
  render(<QuickStockCorrection item={item} open onOpenChange={jest.fn()} onSave={jest.fn()}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  expect(screen.getByText('Zone, date et précision').closest('details')).toHaveClass('kitchen-fold');
  expect(screen.getByLabelText('Date utile (facultative)')).toHaveClass('kitchen-date-input');
  expect(screen.getByLabelText('Ouvert le (facultatif)')).toHaveClass('kitchen-date-input');
});
test('confirmation never recreates the draft cleared after the server result',async()=>{
  const close=jest.fn();
  const save=jest.fn(async()=>{ removeOwnedValue(OWNER,`correction:${ID}`); });
  render(<QuickStockCorrection item={item} open onOpenChange={close} onSave={save}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Quantité'),{ target:{ value:'0.8' } });
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  await waitFor(()=>expect(close).toHaveBeenCalledWith(false));
  expect(localStorage.getItem(`v10-routine:${OWNER}:correction:${ID}`)).toBeNull();
});
test('an uncertain correction restores and freezes exactly the saved command values',async()=>{
  jest.mocked(pendingIntent).mockResolvedValue({ command_id:ID,command_type:'adjust_inventory',payload_version:1,payload:{ items:[{ id:ID,expected_version:0,quantity:.6,unit:'kg',expiry_date:null }] } });
  render(<QuickStockCorrection item={item} open onOpenChange={jest.fn()} onSave={jest.fn()}/>);
  await screen.findByRole('button',{ name:'Vérifier la correction' });
  expect(screen.getByLabelText('Quantité')).toHaveValue('0.6');
  expect(screen.getByLabelText('Quantité')).toBeDisabled();
  expect(screen.getByLabelText('Date utile (facultative)')).toHaveValue('');
});
// V11-05 E3: the zone is picked among the locations; « Aucun emplacement » sends null, never an empty text.
test('the zone is picked among the base and own locations; none is sent as null',async()=>{
  const save=jest.fn().mockResolvedValue(undefined);
  render(<QuickStockCorrection item={{ ...item,location:'congélateur' }} open onOpenChange={jest.fn()} onSave={save}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  expect(screen.getByRole('combobox',{ name:'Zone' })).toHaveValue('Congélateur');
  fireEvent.change(screen.getByRole('combobox',{ name:'Zone' }),{ target:{ value:'Cave' } });
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  await waitFor(()=>expect(save).toHaveBeenCalledWith(ID,expect.objectContaining({ location:'Cave' })));
  fireEvent.change(screen.getByRole('combobox',{ name:'Zone' }),{ target:{ value:'' } });
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  await waitFor(()=>expect(save).toHaveBeenLastCalledWith(ID,expect.objectContaining({ location:null })));
});

// V11-05 E4: the day a lot was opened, sent only when it changes; never in the future; empty for « pas encore ouvert ».
test('the day of opening is sent only when it changes, never in the future, and cleared to « pas encore ouvert »',async()=>{
  const later=calendarDate(new Date(Date.now()+3*86_400_000))!;
  const save=jest.fn().mockResolvedValue(undefined);
  const first=render(<QuickStockCorrection item={{ ...item,opened_at:'2026-11-28' }} open onOpenChange={jest.fn()} onSave={save}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  expect(screen.getByLabelText('Ouvert le (facultatif)')).toHaveValue('2026-11-28');
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  await waitFor(()=>expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][1]).not.toHaveProperty('opened_at');
  first.unmount();localStorage.clear();
  render(<QuickStockCorrection item={{ ...item,opened_at:'2026-11-28' }} open onOpenChange={jest.fn()} onSave={save}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Ouvert le (facultatif)'),{ target:{ value:later } });
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  // The field refuses a day after today: the browser does not send the form.
  expect((screen.getByLabelText('Ouvert le (facultatif)') as HTMLInputElement).validity.rangeOverflow).toBe(true);
  expect(save).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Ouvert le (facultatif)'),{ target:{ value:'' } });
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  await waitFor(()=>expect(save).toHaveBeenCalledTimes(2));
  expect(save.mock.calls[1][1]).toMatchObject({ opened_at:null });
});

// Stock fix 2026-12-06: the name of the product corrected with the rest; sent only when it names another product.
test('the name is prefilled, sent only when it names another product, and says which settings the lot takes',async()=>{
  const save=jest.fn().mockResolvedValue(undefined);
  const first=render(<QuickStockCorrection item={item} open onOpenChange={jest.fn()} onSave={save}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  expect(screen.getByLabelText('Nom du produit')).toHaveValue('Farine');
  // The same product, whatever its case or spaces: nothing to rename, nothing said.
  fireEvent.change(screen.getByLabelText('Nom du produit'),{ target:{ value:' FARINE ' } });
  expect(screen.queryByText(/prendra les réglages/)).toBeNull();
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  await waitFor(()=>expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][1]).not.toHaveProperty('product_name');
  first.unmount();localStorage.clear();
  render(<QuickStockCorrection item={item} open onOpenChange={jest.fn()} onSave={save}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Nom du produit'),{ target:{ value:'Farine de blé T65 ' } });
  const help=screen.getByText('Ce lot prendra les réglages de « Farine de blé T65 » (minimum, conditionnement).');
  expect(screen.getByLabelText('Nom du produit')).toHaveAttribute('aria-describedby',help.id);
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  await waitFor(()=>expect(save).toHaveBeenCalledTimes(2));
  expect(save.mock.calls[1][1]).toMatchObject({ quantity:1,unit:'kg',product_name:'Farine de blé T65' });
});
test('an empty name, or punctuation alone, is refused before sending; a correction waiting shows the name it sent',async()=>{
  const save=jest.fn().mockResolvedValue(undefined);
  const first=render(<QuickStockCorrection item={item} open onOpenChange={jest.fn()} onSave={save}/>);
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer la correction' })).toBeEnabled());
  expect(screen.getByLabelText('Nom du produit')).toHaveAttribute('maxLength','120');
  fireEvent.change(screen.getByLabelText('Nom du produit'),{ target:{ value:'   ' } });
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Indique le nom du produit.');
  // Punctuation alone names no product.
  for (const value of ['…','!!!','- / -']) {
    fireEvent.change(screen.getByLabelText('Nom du produit'),{ target:{ value } });
    fireEvent.click(screen.getByRole('button',{ name:'Confirmer la correction' }));
    await waitFor(()=>expect(screen.getByRole('alert').textContent).toBe('Le nom du produit doit contenir une lettre ou un chiffre.'));
  }
  expect(save).not.toHaveBeenCalled();
  first.unmount();localStorage.clear();
  jest.mocked(pendingIntent).mockResolvedValue({ command_id:ID,command_type:'adjust_inventory',payload_version:1,payload:{ items:[{ id:ID,expected_version:0,quantity:1,unit:'kg',product_name:'Farine de seigle' }] } });
  render(<QuickStockCorrection item={item} open onOpenChange={jest.fn()} onSave={save}/>);
  await screen.findByRole('button',{ name:'Vérifier la correction' });
  expect(screen.getByLabelText('Nom du produit')).toHaveValue('Farine de seigle');
  expect(screen.getByLabelText('Nom du produit')).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{ name:'Vérifier la correction' }));
  await waitFor(()=>expect(save).toHaveBeenCalledWith(ID,expect.objectContaining({ product_name:'Farine de seigle' })));
});
