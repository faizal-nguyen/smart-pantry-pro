import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { barTitle, isUnderBar, useCollapsingTitle } from '@/hooks/useCollapsingTitle';

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void;
const observers: { callback: Callback; targets: Element[] }[] = [];
class FakeObserver {
  targets: Element[] = [];
  constructor(callback: Callback) { observers.push({ callback, targets: this.targets }); }
  observe(target: Element) { this.targets.push(target); }
  unobserve(target: Element) { this.targets.splice(this.targets.indexOf(target), 1); }
  disconnect() { this.targets.length = 0; }
}
const rect = (top: number, bottom: number) => ({ top, bottom }) as DOMRect;
const under = { isIntersecting: false, boundingClientRect: rect(-60, -10), rootBounds: rect(44, 800) };
const visible = { isIntersecting: true, boundingClientRect: rect(60, 100), rootBounds: rect(44, 800) };
const watching = (selector: string) => observers.find(entry => entry.targets.some(target => target.matches(selector)))!;

function Shell({ title }: { title: string }) {
  const bar = useRef<HTMLElement>(null), state = useCollapsingTitle(bar, 'content', '/kitchen');
  return <>
    <header ref={bar} data-testid="bar" data-collapsed={String(state.collapsed)} data-scrolled={String(state.scrolled)}>{state.title}</header>
    <main id="content"><span data-scroll-edge="" /><h1 data-bar-title={title === 'long' ? 'Court' : undefined}>{title}</h1></main>
  </>;
}

describe('the navigation bar follows the large title (adapt 2026-12-07)', () => {
  beforeEach(() => { observers.length = 0; (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = FakeObserver; });
  afterEach(() => { delete (window as unknown as { IntersectionObserver?: unknown }).IntersectionObserver; });

  test('a title is the h1 text, or the shorter title the page gives the bar', () => {
    const heading = document.createElement('h1');
    heading.innerHTML = 'Mes <span>courses</span>\n';
    expect(barTitle(heading)).toBe('Mes courses');
    heading.dataset.barTitle = 'Aujourd’hui';
    expect(barTitle(heading)).toBe('Aujourd’hui');
    expect(barTitle(null)).toBe('');
  });

  test('only an element above the bar counts as under it, not one still below the screen', () => {
    expect(isUnderBar(under, 44)).toBe(true);
    expect(isUnderBar(visible, 44)).toBe(false);
    expect(isUnderBar({ isIntersecting: false, boundingClientRect: rect(900, 940), rootBounds: rect(44, 800) }, 44)).toBe(false);
    expect(isUnderBar({ isIntersecting: false, boundingClientRect: rect(-40, 20), rootBounds: null }, 44)).toBe(true);
  });

  test('the bar takes its material when content passes under it, then shows the title once the large title has gone', () => {
    render(<Shell title="Mes courses" />);
    const bar = screen.getByTestId('bar');
    expect(bar).toHaveAttribute('data-scrolled', 'false');
    act(() => watching('[data-scroll-edge]').callback([under]));
    expect(bar).toHaveAttribute('data-scrolled', 'true');
    expect(bar).toHaveAttribute('data-collapsed', 'false');
    act(() => watching('h1').callback([under]));
    expect(bar).toHaveAttribute('data-collapsed', 'true');
    expect(bar).toHaveTextContent('Mes courses');
    act(() => watching('h1').callback([visible]));
    expect(bar).toHaveAttribute('data-collapsed', 'false');
  });

  test('a new title replaces the old one in the bar', async () => {
    const view = render(<Shell title="Mes courses" />);
    view.rerender(<Shell title="long" />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('bar')).toHaveTextContent(/^Court$/);
  });
});
