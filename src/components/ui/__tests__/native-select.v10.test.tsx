import { fireEvent, render, screen } from '@testing-library/react';
import { NativeSelect } from '@/components/ui/native-select';

// Adapt 2026-12-07: the system picker replaces the web lists.
describe('NativeSelect', () => {
  test('shows its placeholder until a choice is made, without offering it as a choice', () => {
    const onValueChange = jest.fn();
    render(<NativeSelect aria-label="Unité" placeholder="Choisir..." onValueChange={onValueChange}><option value="g">g</option><option value="kg">kg</option></NativeSelect>);
    const select = screen.getByRole('combobox', { name: 'Unité' });
    expect(select).toHaveDisplayValue('Choisir...');
    expect(screen.getByRole('option', { name: 'Choisir...' })).toBeDisabled();
    fireEvent.change(select, { target: { value: 'kg' } });
    expect(onValueChange).toHaveBeenCalledWith('kg');
  });

  test('follows the value it is given', () => {
    const view = render(<NativeSelect aria-label="Repas" value="Dîner" onValueChange={jest.fn()}><option value="Déjeuner">Déjeuner</option><option value="Dîner">Dîner</option></NativeSelect>);
    expect(screen.getByRole('combobox', { name: 'Repas' })).toHaveValue('Dîner');
    view.rerender(<NativeSelect aria-label="Repas" value="Déjeuner" onValueChange={jest.fn()}><option value="Déjeuner">Déjeuner</option><option value="Dîner">Dîner</option></NativeSelect>);
    expect(screen.getByRole('combobox', { name: 'Repas' })).toHaveValue('Déjeuner');
  });

  test('uses 16 px text on the phone, so Safari does not zoom in, and grows with the iOS text size', () => {
    render(<NativeSelect aria-label="Catégorie"><option>Fruits</option></NativeSelect>);
    // Typeset 2026-12-07: 44 px at the default size, taller once the text base grows (index.css).
    expect(screen.getByRole('combobox', { name: 'Catégorie' })).toHaveClass('text-base', 'md:text-sm', 'h-[max(2.75rem,calc(var(--type-base)*1.5+1rem))]');
  });
});
