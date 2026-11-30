import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import LocationPicker from '../LocationPicker';

const mockCreate = jest.fn();
let mockHook = { custom: [{ id: 'c1', name: 'Cave', kind: 'pantry', sort_order: 0 }], available: true, create: mockCreate };
jest.mock('@/hooks/useStorageLocations', () => ({ useStorageLocations: () => mockHook }));
beforeEach(() => {
  mockCreate.mockReset();
  mockHook = { custom: [{ id: 'c1', name: 'Cave', kind: 'pantry', sort_order: 0 }], available: true, create: mockCreate };
});

function Harness({ initial, onChange }: { initial: string; onChange?: (value: string | null) => void }) {
  const [value, setValue] = useState(initial);
  return <form onSubmit={event => { event.preventDefault(); throw new Error('the outer form must not submit'); }}>
    <LocationPicker id="zone" label="Zone" value={value} onChange={next => { onChange?.(next); setValue(next ?? ''); }} />
    <output data-testid="value">{value}</output>
  </form>;
}
const select = () => screen.getByRole('combobox', { name: 'Zone' }) as HTMLSelectElement;

test('the base locations, then the account’s own, then none and a new one', () => {
  render(<Harness initial="" />);
  const groups = within(select()).getAllByRole('group');
  expect(groups.map(group => group.getAttribute('label'))).toEqual(['Emplacements de base', 'Mes emplacements']);
  expect(within(groups[0]).getAllByRole('option').map(option => option.textContent)).toEqual(['Frigo', 'Congélateur', 'Placard']);
  expect(within(groups[1]).getAllByRole('option').map(option => option.textContent)).toEqual(['Cave']);
  expect(select().value).toBe('');
  expect(within(select()).getByRole('option', { name: 'Aucun emplacement' })).toBeTruthy();
  expect(within(select()).getByRole('option', { name: 'Nouvel emplacement…' })).toBeTruthy();
});

test('an older spelling shows its location without rewriting the text; another text stays as the current one', () => {
  const { unmount } = render(<Harness initial="congélateur" />);
  expect(select().value).toBe('Congélateur');
  expect(screen.getByTestId('value').textContent).toBe('congélateur');
  unmount();
  render(<Harness initial="Garage" />);
  expect(select().value).toBe('Garage');
  expect(within(select()).getByRole('group', { name: 'Emplacement actuel' })).toBeTruthy();
});

test('picking a location writes its name; none writes null, never an empty text', () => {
  const changes: Array<string | null> = [];
  render(<Harness initial="Cave" onChange={value => changes.push(value)} />);
  fireEvent.change(select(), { target: { value: 'Frigo' } });
  fireEvent.change(select(), { target: { value: '' } });
  expect(changes).toEqual(['Frigo', null]);
});

test('a new location is created with its kind, then picked; Enter adds it without sending the form', async () => {
  mockCreate.mockResolvedValue('Cellier');
  render(<Harness initial="" />);
  fireEvent.change(select(), { target: { value: '__new__' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom du nouvel emplacement' }), { target: { value: ' Cellier ' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Type d’emplacement' }), { target: { value: 'pantry' } });
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Nom du nouvel emplacement' }), { key: 'Enter' });
  await waitFor(() => expect(screen.getByTestId('value').textContent).toBe('Cellier'));
  expect(mockCreate).toHaveBeenCalledWith(' Cellier ', 'pantry');
  expect(screen.queryByRole('textbox', { name: 'Nom du nouvel emplacement' })).toBeNull();
});

test('a refused creation says why and keeps what was typed', async () => {
  mockCreate.mockRejectedValue(new Error('Donne un nom de 1 à 100 caractères.'));
  render(<Harness initial="" />);
  fireEvent.change(select(), { target: { value: '__new__' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom du nouvel emplacement' }), { target: { value: 'x' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter cet emplacement' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Donne un nom de 1 à 100 caractères.');
  expect((screen.getByRole('textbox', { name: 'Nom du nouvel emplacement' }) as HTMLInputElement).value).toBe('x');
});

test('before the database has the locations, a new name is written as it is, without a kind', async () => {
  mockHook = { custom: [], available: false, create: mockCreate };
  render(<Harness initial="" />);
  fireEvent.change(select(), { target: { value: '__new__' } });
  expect(screen.queryByRole('combobox', { name: 'Type d’emplacement' })).toBeNull();
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom du nouvel emplacement' }), { target: { value: ' Cellier ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter cet emplacement' }));
  await waitFor(() => expect(screen.getByTestId('value').textContent).toBe('Cellier'));
  expect(mockCreate).not.toHaveBeenCalled();
});
