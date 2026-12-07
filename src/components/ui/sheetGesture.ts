import { useCallback, useRef, type FocusEvent as ReactFocusEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';

/**
 * iOS sheet gestures (adapt 2026-12-07), for `DialogContent presentation="sheet"` under 900 px:
 * drag the grabber or the header down to close, and, on an expandable sheet, between its medium
 * and large detents. The sheet moves through `--sheet-offset` (index.css), its distance below
 * the large position, so the keyboard-following position stays in the stylesheet.
 */
export type SheetDetent = 'medium' | 'large';
export type SheetSettle = SheetDetent | 'dismiss';
export interface SheetRelease {
  /** Distance below the large position when the finger lets go, in px. */
  offset: number;
  /** Speed at release, px/ms, positive downwards. */
  velocity: number;
  /** Height of the sheet at its large detent. */
  height: number;
  /** Distance between the large and medium detents; 0 when the sheet has a single detent. */
  expandBy: number;
}
interface Sample { y: number; t: number }

const PHONE_SHEETS = '(max-width: 899px)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
/** How far a release is carried by its speed, as iOS projects a flick. */
const PROJECTION_MS = 150;
/** Distance past the lowest detent that closes the sheet, or half its height if it is smaller. */
const DISMISS_DISTANCE = 120;
const MEDIUM_SHARE = 0.5;
const VELOCITY_WINDOW_MS = 100;
const RUBBER_BAND = 0.55;
const MAX_SAMPLES = 8;
const TAP_DISTANCE = 4;
const TAP_MS = 300;
const SETTLE_FALLBACK_MS = 600;
const INTERACTIVE = 'button, a[href], input, textarea, select, label, [role="button"], [contenteditable="true"]';
const TEXT_ENTRY = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="range"]), textarea, [contenteditable="true"]';

/** iOS resistance past an edge: the sheet follows less and less, never all the way. */
export function rubberBand(overshoot: number, dimension: number): number {
  if (overshoot <= 0 || dimension <= 0) return 0;
  return (1 - 1 / ((overshoot * RUBBER_BAND) / dimension + 1)) * dimension;
}

/** Where the sheet comes to rest: the nearer detent, or closed once well below the lowest one. */
export function settleSheet({ offset, velocity, height, expandBy }: SheetRelease): SheetSettle {
  const projected = offset + velocity * PROJECTION_MS;
  const lowest = Math.max(0, expandBy);
  if (projected > lowest + Math.min(DISMISS_DISTANCE, Math.max(0, height - lowest) / 2)) return 'dismiss';
  if (lowest === 0) return 'large';
  return projected < lowest / 2 ? 'large' : 'medium';
}

/** Release speed over the last tenth of a second, px/ms. */
export function releaseVelocity(samples: readonly Sample[]): number {
  const last = samples[samples.length - 1];
  if (!last) return 0;
  const first = samples.find(sample => last.t - sample.t <= VELOCITY_WINDOW_MS) ?? last;
  const elapsed = last.t - first.t;
  return elapsed > 0 ? (last.y - first.y) / elapsed : 0;
}

interface Drag { pointer: number; startY: number; startedAt: number; startOffset: number; offset: number; height: number; expandBy: number; samples: Sample[] }
export interface SheetGestureOptions {
  enabled: boolean;
  expandable: boolean;
  contentRef: RefObject<HTMLElement>;
  overlayRef: RefObject<HTMLElement>;
  closeRef: RefObject<HTMLButtonElement>;
}
export interface SheetGestureHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerEnd: (event: ReactPointerEvent<HTMLElement>) => void;
  onFocus: (event: ReactFocusEvent<HTMLElement>) => void;
}

const matches = (query: string) => typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
const readOffset = (sheet: HTMLElement) => parseFloat(sheet.style.getPropertyValue('--sheet-offset')) || 0;
const writeOffset = (sheet: HTMLElement, value: number) => sheet.style.setProperty('--sheet-offset', `${value}px`);
function mediumHeight(): number {
  const viewport = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--routine-viewport-height'));
  return (Number.isFinite(viewport) && viewport > 0 ? viewport : window.innerHeight) * MEDIUM_SHARE;
}

export function useSheetGesture({ enabled, expandable, contentRef, overlayRef, closeRef }: SheetGestureOptions): SheetGestureHandlers {
  const drag = useRef<Drag | null>(null);

  /** Moves the sheet to `target` with the iOS spring curve (index.css, `[data-settling]`), then runs `done`. */
  const settleTo = useCallback((sheet: HTMLElement, target: number, done?: () => void) => {
    const overlay = overlayRef.current, reduced = matches(REDUCED_MOTION);
    const finish = () => { sheet.removeAttribute('data-settling'); overlay?.style.removeProperty('transition'); done?.(); };
    if (overlay) { overlay.style.transition = reduced ? 'none' : 'opacity .35s ease-out'; overlay.style.removeProperty('opacity'); }
    if (reduced || Math.abs(readOffset(sheet) - target) < 0.5) { writeOffset(sheet, target); finish(); return; }
    let finished = false;
    const end = () => { if (finished) return; finished = true; sheet.removeEventListener('transitionend', onEnd); window.clearTimeout(fallback); finish(); };
    const onEnd = (event: TransitionEvent) => { if (event.target === sheet && event.propertyName === 'transform') end(); };
    sheet.addEventListener('transitionend', onEnd);
    const fallback = window.setTimeout(end, SETTLE_FALLBACK_MS);
    sheet.setAttribute('data-settling', '');
    writeOffset(sheet, target);
  }, [overlayRef]);

  /** Grows a medium sheet to its large detent, keeping its top in place, then lifts it. */
  const expand = useCallback((sheet: HTMLElement) => {
    if (sheet.dataset.detent !== 'medium') return;
    const before = sheet.getBoundingClientRect().height;
    sheet.dataset.detent = 'large';
    const grown = sheet.getBoundingClientRect().height - before;
    if (grown <= 0) return;
    writeOffset(sheet, grown);
    void sheet.getBoundingClientRect();
    settleTo(sheet, 0);
  }, [settleTo]);

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const sheet = contentRef.current, target = event.target as Element;
    if (!enabled || !sheet || drag.current || event.button !== 0) return;
    if (!target.closest('[data-sheet-handle]') || target.closest(INTERACTIVE) || !matches(PHONE_SHEETS)) return;
    sheet.removeAttribute('data-settling');
    const before = sheet.getBoundingClientRect().height;
    if (expandable && sheet.dataset.detent === 'medium') sheet.dataset.detent = 'large';
    const height = sheet.getBoundingClientRect().height, startOffset = Math.max(0, height - before);
    writeOffset(sheet, startOffset);
    // Capture keeps the drag when the finger leaves the grabber; a pointer already gone cannot be captured.
    try { sheet.setPointerCapture?.(event.pointerId); } catch { /* the drag still follows events on the sheet */ }
    sheet.setAttribute('data-dragging', '');
    drag.current = { pointer: event.pointerId, startY: event.clientY, startedAt: event.timeStamp, startOffset, offset: startOffset, height,
      expandBy: expandable ? Math.max(0, height - mediumHeight()) : 0, samples: [{ y: event.clientY, t: event.timeStamp }] };
  }, [contentRef, enabled, expandable]);

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const current = drag.current, sheet = contentRef.current;
    if (!current || !sheet || event.pointerId !== current.pointer) return;
    const raw = current.startOffset + event.clientY - current.startY;
    current.offset = raw < 0 ? -rubberBand(-raw, current.height) : raw;
    current.samples = [...current.samples, { y: event.clientY, t: event.timeStamp }].slice(-MAX_SAMPLES);
    writeOffset(sheet, current.offset);
    const below = Math.max(0, current.offset - current.expandBy), room = Math.max(1, current.height - current.expandBy);
    overlayRef.current?.style.setProperty('opacity', String(1 - Math.min(1, below / room)));
  }, [contentRef, overlayRef]);

  const onPointerEnd = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const current = drag.current, sheet = contentRef.current;
    if (!current || !sheet || event.pointerId !== current.pointer) return;
    drag.current = null;
    sheet.removeAttribute('data-dragging');
    if (sheet.hasPointerCapture?.(event.pointerId)) sheet.releasePointerCapture(event.pointerId);
    const tapped = Math.abs(current.offset - current.startOffset) < TAP_DISTANCE && event.timeStamp - current.startedAt < TAP_MS;
    // Like the iOS grabber, a tap switches an expandable sheet between its two detents.
    const result: SheetSettle = tapped && current.expandBy > 0 ? (current.startOffset > 0 ? 'large' : 'medium')
      : settleSheet({ offset: current.offset, height: current.height, expandBy: current.expandBy,
        velocity: event.type === 'pointercancel' ? 0 : releaseVelocity(current.samples) });
    if (result === 'dismiss') { closeRef.current?.click(); return; }
    if (result === 'large') { settleTo(sheet, 0); return; }
    settleTo(sheet, current.expandBy, () => { sheet.dataset.detent = 'medium'; writeOffset(sheet, 0); });
  }, [closeRef, contentRef, settleTo]);

  /** Typing needs the room: a field focused in a medium sheet brings it to its large detent. */
  const onFocus = useCallback((event: ReactFocusEvent<HTMLElement>) => {
    const sheet = contentRef.current;
    if (enabled && expandable && sheet && (event.target as Element).matches(TEXT_ENTRY)) expand(sheet);
  }, [contentRef, enabled, expand, expandable]);

  return { onPointerDown, onPointerMove, onPointerEnd, onFocus };
}
