import { act, renderHook } from '@testing-library/react';
import { useScreenWakeLock } from '../useScreenWakeLock';

// V11-03 E5: while cooking, the screen stays on when the phone allows it, and the page says so.
type Listener = () => void;
class FakeSentinel {
  released = false;
  private listeners: Listener[] = [];
  addEventListener(_type: 'release', listener: Listener) { this.listeners.push(listener); }
  removeEventListener(_type: 'release', listener: Listener) { this.listeners = this.listeners.filter(item => item !== listener); }
  release = jest.fn(async () => { this.drop(); });
  /** What the browser does when it takes the lock back. */
  drop() { if (this.released) return; this.released = true; this.listeners.forEach(listener => listener()); }
}

let visibility: DocumentVisibilityState = 'visible';
function setVisibility(value: DocumentVisibilityState) {
  visibility = value;
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
}
function installWakeLock(request: jest.Mock) {
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
}
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeAll(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
});
afterAll(() => {
  delete (document as { visibilityState?: unknown }).visibilityState;
});
beforeEach(() => { visibility = 'visible'; });
afterEach(() => { delete (navigator as { wakeLock?: unknown }).wakeLock; });

describe('useScreenWakeLock — the screen stays on while cooking', () => {
  test('not wanted: nothing is asked, the state is off', () => {
    const request = jest.fn();
    installWakeLock(request);
    const { result } = renderHook(() => useScreenWakeLock(false));
    expect(result.current.state).toBe('off');
    expect(request).not.toHaveBeenCalled();
  });

  test('a device without the API says so and never fails', () => {
    const { result } = renderHook(() => useScreenWakeLock(true));
    expect(result.current.state).toBe('unsupported');
    act(() => result.current.retry());
    expect(result.current.state).toBe('unsupported');
  });

  test('a granted lock is active, and released when no longer wanted', async () => {
    const sentinel = new FakeSentinel();
    const request = jest.fn().mockResolvedValue(sentinel);
    installWakeLock(request);
    const { result, rerender } = renderHook(({ wanted }) => useScreenWakeLock(wanted), { initialProps: { wanted: true } });
    await flush();
    expect(request).toHaveBeenCalledWith('screen');
    expect(result.current.state).toBe('active');
    rerender({ wanted: false });
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe('off');
  });

  test('leaving the page releases the lock', async () => {
    const sentinel = new FakeSentinel();
    installWakeLock(jest.fn().mockResolvedValue(sentinel));
    const { unmount } = renderHook(() => useScreenWakeLock(true));
    await flush();
    unmount();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
  });

  test('a refusal is said, and a retry from a gesture asks again', async () => {
    const sentinel = new FakeSentinel();
    const request = jest.fn().mockRejectedValueOnce(new DOMException('battery', 'NotAllowedError')).mockResolvedValueOnce(sentinel);
    installWakeLock(request);
    const { result } = renderHook(() => useScreenWakeLock(true));
    await flush();
    expect(result.current.state).toBe('refused');
    act(() => result.current.retry());
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
    expect(result.current.state).toBe('active');
  });

  test('a lock taken back while the page is shown is a refusal', async () => {
    const sentinel = new FakeSentinel();
    installWakeLock(jest.fn().mockResolvedValue(sentinel));
    const { result } = renderHook(() => useScreenWakeLock(true));
    await flush();
    act(() => sentinel.drop());
    expect(result.current.state).toBe('refused');
  });

  test('a hidden page loses the lock quietly, and coming back asks again', async () => {
    const first = new FakeSentinel(), second = new FakeSentinel();
    const request = jest.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    installWakeLock(request);
    const { result } = renderHook(() => useScreenWakeLock(true));
    await flush();
    setVisibility('hidden');
    act(() => first.drop());
    expect(result.current.state).toBe('active');
    expect(request).toHaveBeenCalledTimes(1);
    setVisibility('visible');
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
    expect(result.current.state).toBe('active');
  });

  test('a hidden page asks nothing until it comes back', async () => {
    visibility = 'hidden';
    const request = jest.fn().mockResolvedValue(new FakeSentinel());
    installWakeLock(request);
    const { result } = renderHook(() => useScreenWakeLock(true));
    await flush();
    expect(request).not.toHaveBeenCalled();
    expect(result.current.state).toBe('off');
    setVisibility('visible');
    await flush();
    expect(result.current.state).toBe('active');
  });

  test('a lock granted after the page was left is released at once', async () => {
    const sentinel = new FakeSentinel();
    let grant: (value: FakeSentinel) => void = () => undefined;
    installWakeLock(jest.fn(() => new Promise<FakeSentinel>(resolve => { grant = resolve; })));
    const { unmount } = renderHook(() => useScreenWakeLock(true));
    unmount();
    await act(async () => { grant(sentinel); await Promise.resolve(); await Promise.resolve(); });
    expect(sentinel.release).toHaveBeenCalledTimes(1);
  });

  test('a lock already held is not asked twice when the page comes back', async () => {
    const request = jest.fn().mockResolvedValue(new FakeSentinel());
    installWakeLock(request);
    renderHook(() => useScreenWakeLock(true));
    await flush();
    setVisibility('visible');
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
  });
});
