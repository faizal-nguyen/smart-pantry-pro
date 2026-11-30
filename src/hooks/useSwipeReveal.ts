import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/** The width of the actions a swipe reveals. */
export const SWIPE_REVEAL_PX = 176;
/** Below it, a touch is still a tap; above it, the gesture has its direction. */
const DECIDE_PX = 10;
/** How far a swipe goes to open or close the actions. */
const OPEN_PX = 56;

export type SwipeAxis = 'undecided' | 'horizontal' | 'vertical';

/** The direction of a gesture once it has moved enough: a vertical one is left to the page's scroll. */
export function swipeAxis(dx: number, dy: number): SwipeAxis {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE_PX) return 'undecided';
  return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
}

/** Whether the actions are revealed after a horizontal swipe: far enough left opens, right closes. */
export function swipeEnd(dx: number, revealed: boolean): boolean {
  if (dx <= -OPEN_PX) return true;
  if (dx >= OPEN_PX) return false;
  return revealed;
}

interface Gesture { x: number; y: number; axis: SwipeAxis }

/**
 * V11-05 E5 — a touch swipe to the left reveals a row's actions; it never validates anything.
 * Touch only (a mouse or a pen drags nothing), off when reduced motion is asked or `enabled` is
 * false; a tap elsewhere closes. Keyboard and screen readers use the row's menu instead.
 */
export function useSwipeReveal<T extends HTMLElement>(enabled: boolean) {
  const reduced = usePrefersReducedMotion();
  const active = enabled && !reduced;
  const [revealed, setRevealed] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const root = useRef<T | null>(null);

  useEffect(() => { if (!active) { setRevealed(false); setDrag(null); gesture.current = null; } }, [active]);
  useEffect(() => {
    if (!revealed) return undefined;
    const closeOutside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setRevealed(false); };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [revealed]);

  const reset = () => { gesture.current = null; setDrag(null); };
  const handlers = active ? {
    onPointerDown: (event: PointerEvent<Element>) => {
      if (event.pointerType === 'touch') gesture.current = { x: event.clientX, y: event.clientY, axis: 'undecided' };
    },
    onPointerMove: (event: PointerEvent<Element>) => {
      const current = gesture.current;
      if (!current) return;
      const dx = event.clientX - current.x;
      if (current.axis === 'undecided') current.axis = swipeAxis(dx, event.clientY - current.y);
      if (current.axis === 'vertical') { reset(); return; }
      if (current.axis === 'horizontal') setDrag(Math.min(0, Math.max(-SWIPE_REVEAL_PX, dx + (revealed ? -SWIPE_REVEAL_PX : 0))));
    },
    onPointerUp: (event: PointerEvent<Element>) => {
      const current = gesture.current;
      reset();
      if (current?.axis === 'horizontal') setRevealed(swipeEnd(event.clientX - current.x, revealed));
    },
    onPointerCancel: reset,
  } : {};

  return {
    root,
    active,
    revealed,
    /** The content's shift: following the finger, or resting open. */
    offset: drag ?? (revealed ? -SWIPE_REVEAL_PX : 0),
    showActions: revealed || (drag ?? 0) < 0,
    close: () => setRevealed(false),
    handlers,
  };
}
