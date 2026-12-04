import { act, renderHook } from '@testing-library/react';
import { ALARM_GRACE_MS, ALARM_MAX_MS, useTimerAlarm } from '../useTimerAlarm';
import { createTimer, type CookingTimer } from '@/lib/cookingTimers';
import type { KitchenAlarm } from '@/lib/kitchenAlarm';

// V11-03 E5 (D9): a sound only on an end seen live, page shown; nothing on reload or on a phone unlocked late.
const T = '50000000-0000-4000-8000-000000000001', U = '50000000-0000-4000-8000-000000000002';
let visibility: DocumentVisibilityState = 'visible';
beforeAll(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility }); });
afterAll(() => { delete (document as { visibilityState?: unknown }).visibilityState; });
beforeEach(() => { visibility = 'visible'; });
function setVisibility(value: DocumentVisibilityState) {
  visibility = value;
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
}
const fakeAlarm = (): KitchenAlarm & { start: jest.Mock; stop: jest.Mock } => ({ prime: jest.fn(), start: jest.fn(), stop: jest.fn(), sound: () => 'ready' });
const timer = (id: string, endsAt: number, extra: Partial<CookingTimer> = {}): CookingTimer => ({ ...createTimer({ id, step: 0, durationMs: 60000, now: endsAt - 60000 }), ...extra });
interface Props { timers: CookingTimer[]; now: number; active?: boolean }
function mount(alarm: KitchenAlarm, initial: Props) {
  return renderHook(({ timers, now, active = true }: Props) => useTimerAlarm(timers, now, active, alarm), { initialProps: initial });
}

describe('useTimerAlarm — the end of a timer seen live', () => {
  test('a timer seen running rings when it reaches zero, once for two timers ending together', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000), timer(U, 10000)];
    const { result, rerender } = mount(alarm, { timers, now: 9000 });
    expect(alarm.start).not.toHaveBeenCalled();
    rerender({ timers, now: 10500 });
    expect(alarm.start).toHaveBeenCalledTimes(1);
    expect(result.current.ringing).toBe(true);
    rerender({ timers, now: 11500 });
    expect(alarm.start).toHaveBeenCalledTimes(1);
  });

  test('a timer already finished when the page opens never rings', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000)];
    const { result, rerender } = mount(alarm, { timers, now: 10500 });
    rerender({ timers, now: 11500 });
    expect(alarm.start).not.toHaveBeenCalled();
    expect(result.current.ringing).toBe(false);
  });

  test('an end first seen too late (phone unlocked) does not ring', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000)];
    const { rerender } = mount(alarm, { timers, now: 9000 });
    rerender({ timers, now: 10000 + ALARM_GRACE_MS });
    expect(alarm.start).not.toHaveBeenCalled();
  });

  test('a hidden page does not ring, and hiding it stops the sound', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000), timer(U, 20000)];
    const { result, rerender } = mount(alarm, { timers, now: 9000 });
    setVisibility('hidden');
    rerender({ timers, now: 10500 });
    expect(alarm.start).not.toHaveBeenCalled();
    // Shown again with the last tick before it was hidden (10 500, 0,5 s after the end): no sound on a stale clock.
    setVisibility('visible');
    expect(alarm.start).not.toHaveBeenCalled();
    // The page ticks every second: the first tick after coming back catches the hidden end up silently.
    rerender({ timers, now: 11000 });
    expect(alarm.start).not.toHaveBeenCalled();
    rerender({ timers, now: 20500 });
    expect(alarm.start).toHaveBeenCalledTimes(1);
    setVisibility('hidden');
    expect(alarm.stop).toHaveBeenCalled();
    expect(result.current.ringing).toBe(false);
  });

  // Review 2026-12-04: a timer ending while the phone was locked rang when it was unlocked within 5 s.
  test('an end that came while the page was hidden stays silent when it is shown again soon after', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000), timer(U, 30000)];
    const { result, rerender } = mount(alarm, { timers, now: 9000 });
    setVisibility('hidden');
    setVisibility('visible');
    rerender({ timers, now: 12000 });
    expect(alarm.start).not.toHaveBeenCalled();
    expect(result.current.ringing).toBe(false);
    rerender({ timers, now: 30500 });
    expect(alarm.start).toHaveBeenCalledTimes(1);
  });

  test('an acknowledgement, from this tab or another, stops the sound', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000)];
    const { result, rerender } = mount(alarm, { timers, now: 9000 });
    rerender({ timers, now: 10500 });
    rerender({ timers: [{ ...timers[0], acknowledged_at: 11000 }], now: 11000 });
    expect(alarm.stop).toHaveBeenCalled();
    expect(result.current.ringing).toBe(false);
  });

  test('an acknowledged timer never rings', () => {
    const alarm = fakeAlarm();
    const { rerender } = mount(alarm, { timers: [timer(T, 10000)], now: 9000 });
    rerender({ timers: [timer(T, 10000, { acknowledged_at: 10200 })], now: 10500 });
    expect(alarm.start).not.toHaveBeenCalled();
  });

  test('after a minute the sound stops without acknowledging, and the timer does not ring again', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000)];
    const { result, rerender } = mount(alarm, { timers, now: 9000 });
    rerender({ timers, now: 10500 });
    rerender({ timers, now: 10500 + ALARM_MAX_MS });
    expect(alarm.stop).toHaveBeenCalled();
    expect(result.current.ringing).toBe(false);
    rerender({ timers, now: 10600 + ALARM_MAX_MS });
    expect(alarm.start).toHaveBeenCalledTimes(1);
  });

  test('a timer ending while another rings joins the same sound', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000), timer(U, 12000)];
    const { rerender } = mount(alarm, { timers, now: 9000 });
    rerender({ timers, now: 10500 });
    rerender({ timers, now: 12500 });
    expect(alarm.start).toHaveBeenCalledTimes(1);
    rerender({ timers: [{ ...timers[0], acknowledged_at: 12600 }, timers[1]], now: 12600 });
    expect(alarm.stop).not.toHaveBeenCalled();
  });

  test('a removed timer, an abandoned cooking, « J’ai vu » or leaving the page stop the sound', () => {
    const removed = fakeAlarm(), timers = [timer(T, 10000)];
    const first = mount(removed, { timers, now: 9000 });
    first.rerender({ timers, now: 10500 });
    first.rerender({ timers: [], now: 10600 });
    expect(removed.stop).toHaveBeenCalled();

    const abandoned = fakeAlarm();
    const second = mount(abandoned, { timers, now: 9000 });
    second.rerender({ timers, now: 10500 });
    second.rerender({ timers, now: 10600, active: false });
    expect(abandoned.stop).toHaveBeenCalled();

    const seen = fakeAlarm();
    const third = mount(seen, { timers, now: 9000 });
    third.rerender({ timers, now: 10500 });
    act(() => third.result.current.silence());
    expect(seen.stop).toHaveBeenCalled();
    expect(third.result.current.ringing).toBe(false);

    const left = fakeAlarm();
    const fourth = mount(left, { timers, now: 9000 });
    fourth.rerender({ timers, now: 10500 });
    fourth.unmount();
    expect(left.stop).toHaveBeenCalled();
  });

  test('an abandoned cooking never rings', () => {
    const alarm = fakeAlarm(), timers = [timer(T, 10000)];
    const { rerender } = mount(alarm, { timers, now: 9000, active: false });
    rerender({ timers, now: 10500, active: false });
    expect(alarm.start).not.toHaveBeenCalled();
  });
});
