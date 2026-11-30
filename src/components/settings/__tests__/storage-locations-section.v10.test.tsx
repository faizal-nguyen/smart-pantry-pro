import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import StorageLocationsSection from '../StorageLocationsSection';

const mockCreate = jest.fn(), mockRemove = jest.fn();
let mockHook: Record<string, unknown>;
jest.mock('@/hooks/useStorageLocations', () => ({ useStorageLocations: () => mockHook }));
beforeEach(() => {
  mockCreate.mockReset(); mockRemove.mockReset();
  mockHook = { custom: [{ id: 'c1', name: 'Cave', kind: 'pantry', sort_order: 0 }], available: true, isLoading: false, isError: false,
    create: mockCreate, remove: mockRemove, refetch: jest.fn() };
});

test('the base locations are always there; the account’s own are listed with their kind', () => {
  render(<StorageLocationsSection />);
  expect(screen.getByText(/Frigo, Congélateur et Placard sont toujours proposés/)).toBeTruthy();
  const list = screen.getByRole('list', { name: 'Mes emplacements' });
  expect(within(list).getByText('Cave')).toBeTruthy();
  expect(within(list).getByText('À température ambiante')).toBeTruthy();
  expect(screen.getByText(/ne se renomme pas/)).toBeTruthy();
});

test('a new location is added with its kind, and the field empties', async () => {
  mockCreate.mockResolvedValue('Cellier');
  render(<StorageLocationsSection />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom' }), { target: { value: 'Cellier' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Type' }), { target: { value: 'pantry' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
  await waitFor(() => expect(mockCreate).toHaveBeenCalledWith('Cellier', 'pantry'));
  expect((await screen.findByRole('status')).textContent).toBe('« Cellier » est ajouté.');
  expect((screen.getByRole('textbox', { name: 'Nom' }) as HTMLInputElement).value).toBe('');
});

test('a location still holding lots is refused deletion with the reason', async () => {
  mockRemove.mockRejectedValue(new Error('Des produits y sont encore rangés : déplace-les d’abord.'));
  render(<StorageLocationsSection />);
  fireEvent.click(screen.getByRole('button', { name: 'Supprimer Cave' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Des produits y sont encore rangés : déplace-les d’abord.');
  expect(mockRemove).toHaveBeenCalledWith('c1');
});

test('an empty location is deleted', async () => {
  mockRemove.mockResolvedValue(undefined);
  render(<StorageLocationsSection />);
  fireEvent.click(screen.getByRole('button', { name: 'Supprimer Cave' }));
  expect((await screen.findByRole('status')).textContent).toBe('« Cave » est supprimé.');
});

test('before the database has the locations, the section says so and adds nothing', () => {
  mockHook = { ...mockHook, custom: [], available: false };
  render(<StorageLocationsSection />);
  expect(screen.getByText(/pas encore disponibles/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Ajouter' })).toBeNull();
});
