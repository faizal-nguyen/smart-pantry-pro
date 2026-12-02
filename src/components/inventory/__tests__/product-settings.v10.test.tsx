import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ProductSettingsSection from '../ProductSettingsSection';

const mockSave = jest.fn();
let mockHook: Record<string, unknown>;
jest.mock('@/hooks/useProductSetting', () => ({ useProductSetting: () => mockHook }));
const SAVED = { is_staple: true, min_quantity: 2, min_unit: 'paquet', settings_version: 3 };
beforeEach(() => {
  mockSave.mockReset();
  mockHook = { isLoading: false, isError: false, available: true, setting: SAVED, save: mockSave, refetch: jest.fn() };
});
const renderSection = () => render(<ProductSettingsSection productId="p-1" defaultUnit="kg" />);
const staple = () => screen.getByRole('checkbox', { name: 'Produit de base : toujours en avoir' }) as HTMLInputElement;
const minimum = () => screen.getByRole('textbox', { name: 'Garder au moins (facultatif)' }) as HTMLInputElement;
const unit = () => screen.getByRole('combobox', { name: 'Unité du seuil' }) as HTMLSelectElement;

test('shows the saved setting and says where the restock is proposed', () => {
  renderSection();
  expect(staple().checked).toBe(true);
  expect(minimum().value).toBe('2');
  expect(unit().value).toBe('paquet');
  expect(screen.getByText('Quand il en manque, il est proposé dans « Mes courses ».')).toBeTruthy();
});

test('a product without setting starts empty, in the lot’s unit', () => {
  mockHook = { ...mockHook, setting: null };
  renderSection();
  expect(staple().checked).toBe(false);
  expect(minimum().value).toBe('');
  expect(unit().value).toBe('kg');
});

test('a staple with a minimum is saved with its unit; a decimal comma is read', async () => {
  mockHook = { ...mockHook, setting: null };
  mockSave.mockResolvedValue({ ...SAVED, min_quantity: 1.5, min_unit: 'kg', settings_version: 0 });
  renderSection();
  fireEvent.click(staple());
  fireEvent.change(minimum(), { target: { value: '1,5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ isStaple: true, minimum: { quantity: 1.5, unit: 'kg' }, openedDays: null, hidden: false }));
  expect((await screen.findByRole('status')).textContent).toBe('Réglage enregistré.');
});

test('emptying the case and the minimum removes the setting', async () => {
  mockSave.mockResolvedValue(null);
  renderSection();
  fireEvent.click(staple());
  fireEvent.change(minimum(), { target: { value: '  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ isStaple: false, minimum: null, openedDays: null, hidden: false }));
  expect((await screen.findByRole('status')).textContent).toBe('Réglage retiré.');
});

test('a refused setting says why and keeps what was typed', async () => {
  mockSave.mockRejectedValue(new Error('Indique une quantité supérieure à 0, jusqu’à 100 000.'));
  renderSection();
  fireEvent.change(minimum(), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Indique une quantité supérieure à 0, jusqu’à 100 000.');
  expect(minimum().value).toBe('0');
});

test('a setting changed elsewhere shows its new version instead of what was typed', async () => {
  const { rerender } = renderSection();
  mockSave.mockImplementation(async () => {
    mockHook = { ...mockHook, setting: { ...SAVED, min_quantity: 5, settings_version: 4 } };
    throw Object.assign(new Error('Ce réglage a changé ailleurs : voici sa dernière version, vérifie-la avant d’enregistrer.'), { name: 'SettingConflictError' });
  });
  fireEvent.change(minimum(), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/a changé ailleurs/);
  rerender(<ProductSettingsSection productId="p-1" defaultUnit="kg" />);
  await waitFor(() => expect(minimum().value).toBe('5'));
});

test('before the database has the settings, the section says so and offers nothing to save', () => {
  mockHook = { ...mockHook, available: false, setting: null };
  renderSection();
  expect(screen.getByText(/pas encore disponibles/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Enregistrer le réglage' })).toBeNull();
});

// V11-05 E4 (D3): the account's own duration after opening, and the marker hidden for this product.
test('its own duration after opening and the marker hidden are shown and saved with the setting', async () => {
  mockHook = { ...mockHook, setting: { ...SAVED, opened_shelf_life_days: 4, conservation_hidden: false } };
  mockSave.mockResolvedValue({ ...SAVED, opened_shelf_life_days: 6, conservation_hidden: true, settings_version: 4 });
  renderSection();
  const days = screen.getByRole('textbox', { name: 'Ma durée après ouverture (jours, facultatif)' });
  expect((days as HTMLInputElement).value).toBe('4');
  fireEvent.change(days, { target: { value: '6' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Masquer le repère pour ce produit' }));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ openedDays: 6, hidden: true })));
});

test('a duration that is not a whole number of days from 1 to 365 is said beside its field, nothing saved', async () => {
  renderSection();
  const days = screen.getByRole('textbox', { name: 'Ma durée après ouverture (jours, facultatif)' });
  fireEvent.change(days, { target: { value: '400' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
  const error = await screen.findByText('Indique une durée de 1 à 365 jours, en jours entiers.');
  expect(days).toHaveAttribute('aria-invalid', 'true');
  expect(days.getAttribute('aria-describedby')).toContain(error.id);
  expect(mockSave).not.toHaveBeenCalled();
});

// V11-05 E9: the packaging of a product counted in a unit without conversion (« 1 bouteille = 75 cl »).
describe('packaging', () => {
  const content = (countUnit: string) => screen.getByRole('textbox', { name: `Contenu de 1 ${countUnit}` }) as HTMLInputElement;
  const contentUnit = () => screen.getByRole('combobox', { name: 'Unité du contenu' }) as HTMLSelectElement;
  test('a product in grams has no packaging to set, and its draft leaves the saved one as it is', async () => {
    mockSave.mockResolvedValue(SAVED);
    renderSection();
    expect(screen.queryByRole('group', { name: 'Conditionnement' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave.mock.calls[0][0]).not.toHaveProperty('packaging');
  });
  // Review 2026-12-02: one packaging per product; a lot in another unit replaces it, never by accident.
  test('a packaging saved in another unit than the lot is named, kept when the field stays empty, replaced when filled', async () => {
    mockHook = { ...mockHook, setting: { ...SAVED, equivalence_count_unit: 'bouteille', equivalence_quantity: 0.75, equivalence_unit: 'l' } };
    mockSave.mockResolvedValue(SAVED);
    render(<ProductSettingsSection productId="p-1" defaultUnit="boîte" />);
    expect(content('boîte').value).toBe('');
    expect(screen.getByText('Enregistré pour ce produit : 1 bouteille = 0,75 l. Une valeur pour 1 boîte le remplace.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0]).not.toHaveProperty('packaging');
    fireEvent.change(content('boîte'), { target: { value: '1 000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
    await waitFor(() => expect(mockSave).toHaveBeenLastCalledWith(expect.objectContaining({ packaging: { countUnit: 'boîte', quantity: 1000, unit: 'g' } })));
  });
  test('a product in boîtes takes what one holds, saved with the setting', async () => {
    mockHook = { ...mockHook, setting: null };
    mockSave.mockResolvedValue({ ...SAVED, equivalence_count_unit: 'boîte', equivalence_quantity: 400, equivalence_unit: 'g' });
    render(<ProductSettingsSection productId="p-1" defaultUnit="boîte" />);
    expect(screen.getByRole('group', { name: 'Conditionnement' })).toBeTruthy();
    expect(content('boîte').value).toBe('');
    fireEvent.change(content('boîte'), { target: { value: '400' } });
    fireEvent.change(contentUnit(), { target: { value: 'g' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ packaging: { countUnit: 'boîte', quantity: 400, unit: 'g' } })));
  });
  test('a saved packaging is shown in its own unit; emptied, it is removed', async () => {
    mockHook = { ...mockHook, setting: { ...SAVED, equivalence_count_unit: 'bouteille', equivalence_quantity: 75, equivalence_unit: 'cl' } };
    mockSave.mockResolvedValue(SAVED);
    render(<ProductSettingsSection productId="p-1" defaultUnit="bouteille" />);
    expect(content('bouteille').value).toBe('75');
    expect(contentUnit().value).toBe('cl');
    fireEvent.change(content('bouteille'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ packaging: null })));
  });
  test('an amount that is not above 0 up to 100 000 is said beside its field, nothing saved', async () => {
    render(<ProductSettingsSection productId="p-1" defaultUnit="contenant" />);
    for (const value of ['0', 'beaucoup', '100001', '1e2']) {
      fireEvent.change(content('contenant'), { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le réglage' }));
      const said = await screen.findByText('Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.');
      expect(said.id).toBe('packaging-error-p-1');
      expect(said.getAttribute('role')).toBe('alert');
      expect(content('contenant').getAttribute('aria-invalid')).toBe('true');
    }
    expect(mockSave).not.toHaveBeenCalled();
  });
});
