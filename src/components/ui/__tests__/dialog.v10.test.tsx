import { fireEvent, render, screen } from '@testing-library/react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

function Open({ presentation }: { presentation?: 'center' | 'sheet' }) {
  return (
    <Dialog open>
      <DialogContent presentation={presentation}>
        <DialogTitle>Aide pour cette tâche</DialogTitle>
        <DialogDescription>Votre question.</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

describe('DialogContent — présentation basse (V11-06 E2b)', () => {
  it('marks the bottom presentation, which the stylesheet applies under 900 px', () => {
    render(<Open presentation="sheet" />);
    expect(screen.getByRole('dialog')).toHaveAttribute('data-presentation', 'sheet');
  });

  it('keeps every other dialog centred', () => {
    const { unmount } = render(<Open />);
    expect(screen.getByRole('dialog')).not.toHaveAttribute('data-presentation');
    unmount();
    render(<Open presentation="center" />);
    expect(screen.getByRole('dialog')).not.toHaveAttribute('data-presentation');
  });
});

// Adapt 2026-12-07: the iOS sheet gestures, under 900 px.
describe('DialogContent — iOS sheet', () => {
  const realMatchMedia = window.matchMedia;
  // jsdom has no PointerEvent: a MouseEvent that carries the pointer id is enough for the gesture.
  class TestPointerEvent extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; }
  }
  beforeAll(() => { (window as unknown as { PointerEvent: unknown }).PointerEvent = TestPointerEvent; });
  afterAll(() => { delete (window as unknown as { PointerEvent?: unknown }).PointerEvent; });
  beforeEach(() => {
    window.matchMedia = ((query: string) => ({ matches: query.includes('max-width'), media: query, addEventListener: jest.fn(), removeEventListener: jest.fn() })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => { window.matchMedia = realMatchMedia; });

  function Sheet({ expandable = false, onOpenChange = jest.fn() }: { expandable?: boolean; onOpenChange?: (open: boolean) => void }) {
    return <Dialog open onOpenChange={onOpenChange}>
      <DialogContent presentation="sheet" expandable={expandable}>
        <DialogTitle>D’autres idées</DialogTitle>
        <DialogDescription>Les propositions.</DialogDescription>
        <input aria-label="Envie" />
      </DialogContent>
    </Dialog>;
  }
  const grabber = () => document.querySelector('[role="dialog"] > .sheet-grabber') as HTMLElement;

  it('has a grabber, hidden from assistive technologies', () => {
    render(<Sheet />);
    expect(grabber()).toHaveAttribute('aria-hidden', 'true');
    expect(grabber()).toHaveAttribute('data-sheet-handle');
  });

  it('opens an expandable sheet at its medium detent, and a focused field brings it to the large one', () => {
    render(<Sheet expandable />);
    const sheet = screen.getByRole('dialog');
    expect(sheet).toHaveAttribute('data-detent', 'medium');
    fireEvent.focus(screen.getByRole('textbox', { name: 'Envie' }));
    expect(sheet).toHaveAttribute('data-detent', 'large');
  });

  it('closes when dragged down by its grabber, and stays open after a drag from its content', () => {
    const onOpenChange = jest.fn();
    render(<Sheet onOpenChange={onOpenChange} />);
    fireEvent.pointerDown(screen.getByRole('textbox', { name: 'Envie' }), { button: 0, pointerId: 1, clientY: 100 });
    fireEvent.pointerMove(screen.getByRole('dialog'), { pointerId: 1, clientY: 400 });
    fireEvent.pointerUp(screen.getByRole('dialog'), { pointerId: 1, clientY: 400 });
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.pointerDown(grabber(), { button: 0, pointerId: 2, clientY: 100 });
    fireEvent.pointerMove(screen.getByRole('dialog'), { pointerId: 2, clientY: 400 });
    expect(screen.getByRole('dialog').style.getPropertyValue('--sheet-offset')).toBe('300px');
    fireEvent.pointerUp(screen.getByRole('dialog'), { pointerId: 2, clientY: 400 });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps the gesture off on a centred dialog', () => {
    render(<Open />);
    expect(document.querySelector('.sheet-grabber')).toBeNull();
  });
});
