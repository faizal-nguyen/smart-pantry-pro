import { releaseVelocity, rubberBand, settleSheet } from '@/components/ui/sheetGesture';

// Adapt 2026-12-07: where an iOS sheet comes to rest when the finger lets go.
describe('a sheet released after a drag', () => {
  const tall = { height: 700, expandBy: 330 }; // medium detent 330 px below the large one
  const short = { height: 420, expandBy: 0 }; // fits its content, no medium detent

  test('a short sheet goes back up after a small drag, and closes after a long one or a flick', () => {
    expect(settleSheet({ ...short, offset: 60, velocity: 0 })).toBe('large');
    expect(settleSheet({ ...short, offset: 140, velocity: 0 })).toBe('dismiss');
    expect(settleSheet({ ...short, offset: 40, velocity: 1.2 })).toBe('dismiss');
    expect(settleSheet({ ...short, offset: 40, velocity: -1 })).toBe('large');
  });

  test('a tall sheet rests on the nearer detent', () => {
    expect(settleSheet({ ...tall, offset: 120, velocity: 0 })).toBe('large');
    expect(settleSheet({ ...tall, offset: 220, velocity: 0 })).toBe('medium');
    expect(settleSheet({ ...tall, offset: 300, velocity: -1.5 })).toBe('large');
  });

  test('a tall sheet closes only once dragged well below its medium detent', () => {
    expect(settleSheet({ ...tall, offset: 400, velocity: 0 })).toBe('medium');
    expect(settleSheet({ ...tall, offset: 470, velocity: 0 })).toBe('dismiss');
    expect(settleSheet({ ...tall, offset: 360, velocity: 1 })).toBe('dismiss');
  });

  test('a tiny sheet still needs half its height to close', () => {
    expect(settleSheet({ height: 160, expandBy: 0, offset: 70, velocity: 0 })).toBe('large');
    expect(settleSheet({ height: 160, expandBy: 0, offset: 90, velocity: 0 })).toBe('dismiss');
  });
});

describe('dragging a sheet past its top', () => {
  test('resists more and more, and never reaches the finger', () => {
    expect(rubberBand(0, 700)).toBe(0);
    expect(rubberBand(-20, 700)).toBe(0);
    const small = rubberBand(50, 700), large = rubberBand(400, 700);
    expect(small).toBeGreaterThan(0);
    expect(small).toBeLessThan(50);
    expect(large).toBeLessThan(400 * 0.5);
    expect(large).toBeGreaterThan(small);
  });
});

describe('the speed of a release', () => {
  test('is measured over the last tenth of a second', () => {
    expect(releaseVelocity([])).toBe(0);
    expect(releaseVelocity([{ y: 10, t: 0 }])).toBe(0);
    expect(releaseVelocity([{ y: 0, t: 0 }, { y: 0, t: 300 }, { y: 50, t: 350 }, { y: 100, t: 400 }])).toBeCloseTo(1);
    expect(releaseVelocity([{ y: 100, t: 0 }, { y: 60, t: 40 }])).toBeCloseTo(-1);
  });
});
