import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import EditShoppingItemDialog from '../EditShoppingItemDialog';
import type { ShoppingItem } from '@/hooks/useShoppingList';

jest.mock('@/hooks/useInventory', () => ({ useInventory: () => ({ products: [], loadProducts: jest.fn() }) }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));

const row = (unit: string): ShoppingItem => ({ id: 'row', product_id: 'p', quantity: 1, unit, is_purchased: false, priority: 1,
  created_at: '', updated_at: '', product: { id: 'p', name: 'Lait', category: 'Autres', unit_type: 'l' } });

beforeEach(() => localStorage.clear());

describe('editing a shopping row', () => {
  test('a unit of the row outside the shared list is kept as is', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<EditShoppingItemDialog item={row('unité(s)')} open onOpenChange={jest.fn()} onSave={onSave} />);
    expect(screen.getByRole('combobox', { name: 'Unité' })).toHaveValue('unité(s)');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('row', expect.objectContaining({ unit: 'unité(s)' })));
  });

  test('the unit is picked from the shared list', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<EditShoppingItemDialog item={row('l')} open onOpenChange={jest.fn()} onSave={onSave} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Unité' }), { target: { value: 'cl' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('row', expect.objectContaining({ unit: 'cl' })));
  });

  const dairy = (extra: Partial<ShoppingItem> = {}): ShoppingItem => ({ ...row('l'), product: { id: 'p', name: 'Lait', category: 'Produits laitiers', unit_type: 'l' },
    store_section: null, estimated_price: 1.2, estimated_line_price: null, line_price_review: false, ...extra });
  const aisle = () => screen.getByRole('combobox', { name: 'Rayon du magasin' });
  const price = () => screen.getByRole('textbox', { name: 'Prix de la ligne (€)' });

  test('without an aisle chosen, the one deduced from the category is read; the chosen one is sent', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<EditShoppingItemDialog item={dairy()} open onOpenChange={jest.fn()} onSave={onSave} />);
    expect(aisle()).toHaveValue('');
    expect(screen.getByText('Rayon déduit : Crèmerie')).toBeInTheDocument();
    expect(Array.from((aisle() as HTMLSelectElement).options).map(option => option.textContent)).not.toEqual(expect.arrayContaining(['Entrée', 'Caisses']));
    fireEvent.change(aisle(), { target: { value: 'Boissons' } });
    expect(screen.queryByText(/Rayon déduit/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('row', expect.objectContaining({ storeSection: 'Boissons' })));
  });

  test('an old aisle name is kept as chosen, and said where the row is listed; « Selon la catégorie » clears it', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<EditShoppingItemDialog item={dairy({ store_section: 'Caisses' })} open onOpenChange={jest.fn()} onSave={onSave} />);
    expect(aisle()).toHaveValue('Caisses');
    expect(screen.getByText('« Caisses » n’est plus un rayon : l’article est rangé dans Crèmerie.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith('row', expect.objectContaining({ storeSection: 'Caisses' })));
    fireEvent.change(aisle(), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith('row', expect.objectContaining({ storeSection: '' })));
  });

  test('the line price: emptied, it is sent as null, never 0; a comma is read; out of bounds is refused', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    const { unmount } = render(<EditShoppingItemDialog item={dairy()} open onOpenChange={jest.fn()} onSave={onSave} />);
    // The historical unit price is not the line's: it is not shown.
    expect(price()).toHaveValue('');
    unmount();
    render(<EditShoppingItemDialog item={dairy({ estimated_line_price: 3.5 })} open onOpenChange={jest.fn()} onSave={onSave} />);
    fireEvent.change(price(), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith('row', expect.objectContaining({ linePrice: null })));
    for (const value of ['-1', '100001', 'deux']) {
      fireEvent.change(price(), { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Indique un prix entre 0 et 100 000 €, ou laisse le champ vide.');
    }
    expect(onSave).toHaveBeenCalledTimes(1);
    fireEvent.change(price(), { target: { value: '2,40' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith('row', expect.objectContaining({ linePrice: 2.4 })));
  });

  test('the line price is sent only when it was changed: a row to review stays so, and the base judges a new quantity', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<EditShoppingItemDialog item={dairy({ estimated_line_price: 3.5 })} open onOpenChange={jest.fn()} onSave={onSave} />);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Quantité' }), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('row', expect.objectContaining({ quantity: 2 })));
    expect(onSave.mock.calls[0][1]).not.toHaveProperty('linePrice');
  });

  test('a draft saved for an older version of the row is set aside: a price a merge cleared does not come back', () => {
    const { unmount } = render(<EditShoppingItemDialog item={dairy({ estimated_line_price: 2.4, stock_version: 1 })} open onOpenChange={jest.fn()} onSave={jest.fn()} />);
    fireEvent.change(price(), { target: { value: '2,60' } });
    unmount();
    render(<EditShoppingItemDialog item={dairy({ estimated_line_price: null, line_price_review: true, stock_version: 2 })} open onOpenChange={jest.fn()} onSave={jest.fn()} />);
    expect(price()).toHaveValue('');
  });

  test('a known line price is shown the French way; one a merge cleared is flagged for review', () => {
    const { unmount } = render(<EditShoppingItemDialog item={dairy({ estimated_line_price: 3.5 })} open onOpenChange={jest.fn()} onSave={jest.fn()} />);
    expect(price()).toHaveValue('3,5');
    expect(screen.queryByText(/Prix à revoir/)).not.toBeInTheDocument();
    unmount();
    render(<EditShoppingItemDialog item={dairy({ line_price_review: true })} open onOpenChange={jest.fn()} onSave={jest.fn()} />);
    expect(screen.getByText('Prix à revoir : la quantité a changé depuis qu’il a été noté.')).toBeInTheDocument();
  });
});
