import { fireEvent, render, screen } from '@testing-library/react';
import { DateInput } from '@/components/ui/date-input';

// Tests sur téléphone (4 décembre 2026) : sur iPhone, un champ date ressemblait à du texte.
describe('DateInput — un champ date qui se reconnaît', () => {
  it('is a date field named by its label, with its value and limits, and a calendar hidden from assistive technology', () => {
    const change = jest.fn();
    render(<label>Ouvert le<DateInput className="h-11" value="2026-12-04" max="2026-12-04" onChange={change} /></label>);

    const field = screen.getByLabelText('Ouvert le');
    expect(field).toHaveAttribute('type', 'date');
    expect(field).toHaveValue('2026-12-04');
    expect(field).toHaveAttribute('max', '2026-12-04');
    expect(field).toHaveClass('kitchen-date-input', 'h-11');
    const calendar = field.parentElement?.querySelector('svg');
    expect(calendar).toHaveAttribute('aria-hidden', 'true');
    // Drawn only on a touch screen (index.css): the class carries that rule and the dimmed disabled state.
    expect(calendar).toHaveClass('kitchen-date-input-icon');
    expect(field.nextElementSibling).toBe(calendar);

    fireEvent.change(field, { target: { value: '2026-12-01' } });
    expect(change).toHaveBeenCalledTimes(1);
  });

  it('forwards its ref and keeps the attributes given', () => {
    const ref = { current: null as HTMLInputElement | null };
    render(<><DateInput ref={ref} aria-label="Date limite" disabled aria-invalid aria-describedby="date-error" /><p id="date-error">Date passée</p></>);
    expect(ref.current).toBe(screen.getByLabelText('Date limite'));
    expect(ref.current).toBeDisabled();
    expect(ref.current).toHaveAttribute('aria-invalid', 'true');
    expect(ref.current).toHaveAccessibleDescription('Date passée');
  });
});
