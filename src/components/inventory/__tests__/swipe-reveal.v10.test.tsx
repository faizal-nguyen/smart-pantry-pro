import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { swipeAxis, swipeEnd } from '@/hooks/useSwipeReveal';
import StockRow, { type StockRowProps } from '../StockRow';
import type { InventoryItem } from '@/hooks/useInventory';

// jsdom has no PointerEvent: a mouse event that carries the pointer type is enough here.
class TestPointerEvent extends MouseEvent {
  readonly pointerType: string;
  constructor(type: string, init: MouseEventInit & { pointerType?: string } = {}) {
    super(type, init);
    this.pointerType = init.pointerType ?? 'mouse';
  }
}
let reducedMotion = false;
beforeAll(() => { (window as unknown as { PointerEvent: unknown }).PointerEvent = TestPointerEvent; });
beforeEach(() => {
  reducedMotion = false;
  window.matchMedia = ((query: string) => ({ matches: query.includes('reduced-motion') && reducedMotion, media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined,
    dispatchEvent: () => false })) as typeof window.matchMedia;
});

const NOW = new Date('2026-11-30T10:00:00Z');
const item = { id: 'lot-1', product_id: 'p-1', quantity: 2, unit: 'paquet', location: 'Placard',
  product: { id: 'p-1', name: 'Riz', category: '', unit_type: 'paquet' } } as InventoryItem;
const renderRow = (props: Partial<StockRowProps> = {}) => {
  const handlers = { onStep: jest.fn(), onEdit: jest.fn(), onSheet: jest.fn(), onShopping: jest.fn(), onDiscard: jest.fn(), onMove: jest.fn(), onEmpty: jest.fn(), onOpen: jest.fn(), onRemove: jest.fn() };
  render(<MemoryRouter><ul><StockRow item={item} now={NOW} quantity={2} pending={false} {...handlers} {...props} /></ul></MemoryRouter>);
  return handlers;
};
const surface = () => document.querySelector('.kitchen-stock-swipe') as HTMLElement;
const swipe = (from: [number, number], to: [number, number], pointerType = 'touch') => {
  fireEvent.pointerDown(surface(), { pointerType, clientX: from[0], clientY: from[1] });
  fireEvent.pointerMove(surface(), { pointerType, clientX: to[0], clientY: to[1] });
  fireEvent.pointerUp(surface(), { pointerType, clientX: to[0], clientY: to[1] });
};

test('a gesture is horizontal or vertical once it has moved enough', () => {
  expect(swipeAxis(4, 3)).toBe('undecided');
  expect(swipeAxis(-30, 8)).toBe('horizontal');
  expect(swipeAxis(6, -40)).toBe('vertical');
  expect(swipeEnd(-80, false)).toBe(true);
  expect(swipeEnd(-20, false)).toBe(false);
  expect(swipeEnd(80, true)).toBe(false);
  expect(swipeEnd(20, true)).toBe(true);
});

test('a touch swipe to the left reveals the two actions, which only open their confirmation', () => {
  const { onMove, onEmpty } = renderRow();
  expect(screen.queryByRole('button', { name: 'Déplacer Riz' })).toBeNull();
  swipe([300, 100], [180, 104]);
  fireEvent.click(screen.getByRole('button', { name: 'Il n’en reste plus de Riz (confirmation)' }));
  expect(onEmpty).toHaveBeenCalledTimes(1);
  swipe([300, 100], [180, 104]);
  fireEvent.click(screen.getByRole('button', { name: 'Déplacer Riz' }));
  expect(onMove).toHaveBeenCalledTimes(1);
});

test('a vertical move scrolls, a mouse drag does nothing, a swipe back closes', () => {
  renderRow();
  swipe([300, 100], [290, 220]);
  expect(screen.queryByRole('button', { name: 'Déplacer Riz' })).toBeNull();
  swipe([300, 100], [150, 100], 'mouse');
  expect(screen.queryByRole('button', { name: 'Déplacer Riz' })).toBeNull();
  swipe([300, 100], [180, 100]);
  expect(screen.getByRole('button', { name: 'Déplacer Riz' })).toBeTruthy();
  swipe([180, 100], [300, 100]);
  expect(screen.queryByRole('button', { name: 'Déplacer Riz' })).toBeNull();
});

test('with reduced motion, in selection mode or while writing, no swipe: the menu keeps both actions', () => {
  reducedMotion = true;
  renderRow();
  swipe([300, 100], [150, 100]);
  expect(screen.queryByRole('button', { name: 'Déplacer Riz' })).toBeNull();
  expect(surface().style.touchAction).toBe('');
});

test('the swipe stays off while selecting, while a step waits, or when its outcome is unknown', () => {
  for (const props of [{ selecting: true }, { pending: true }, { failed: true }, { disabled: true }]) {
    const { unmount } = render(<MemoryRouter><ul><StockRow item={item} now={NOW} quantity={2} pending={false} onStep={jest.fn()} onEdit={jest.fn()} onSheet={jest.fn()}
      onShopping={jest.fn()} onDiscard={jest.fn()} onMove={jest.fn()} onEmpty={jest.fn()} onOpen={jest.fn()} onRemove={jest.fn()} {...props} /></ul></MemoryRouter>);
    swipe([300, 100], [150, 100]);
    expect(screen.queryByRole('button', { name: 'Déplacer Riz' })).toBeNull();
    unmount();
  }
});
