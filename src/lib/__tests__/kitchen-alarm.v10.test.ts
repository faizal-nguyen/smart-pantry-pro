import { createKitchenAlarm, type AlarmEnvironment } from '../kitchenAlarm';

// V11-03 E5: the end of a timer is heard, without a sound file; vibration only where it exists.
class FakeParam { setValueAtTime = jest.fn(); exponentialRampToValueAtTime = jest.fn(); }
class FakeOscillator { type = 'sine'; frequency = new FakeParam(); connect = jest.fn(); start = jest.fn(); stop = jest.fn(); }
class FakeGain { gain = new FakeParam(); connect = jest.fn(); }
class FakeContext {
  static made: FakeContext[] = [];
  state = 'suspended';
  currentTime = 10;
  destination = {};
  oscillators: FakeOscillator[] = [];
  constructor() { FakeContext.made.push(this); }
  // Like a browser: running only once the promise settles.
  resume = jest.fn(() => Promise.resolve().then(() => { this.state = 'running'; }));
  createOscillator() { const oscillator = new FakeOscillator(); this.oscillators.push(oscillator); return oscillator; }
  createGain() { return new FakeGain(); }
}
const frequencies = (context: FakeContext) => context.oscillators.map(oscillator => oscillator.frequency.setValueAtTime.mock.calls[0][0]);
const environment = (extra: Partial<AlarmEnvironment> = {}): AlarmEnvironment => ({ AudioContext: FakeContext as unknown as AlarmEnvironment['AudioContext'], ...extra });

beforeEach(() => { FakeContext.made = []; jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('kitchenAlarm — the end of a timer, heard', () => {
  test('without Web Audio the sound is unavailable, and nothing ever fails', () => {
    const vibrate = jest.fn(() => true);
    const alarm = createKitchenAlarm({ navigator: { vibrate } });
    expect(alarm.sound()).toBe('unavailable');
    expect(() => { alarm.prime(); alarm.start(); jest.advanceTimersByTime(3200); alarm.stop(); }).not.toThrow();
    expect(vibrate).toHaveBeenCalledWith([200, 100, 200]);
    expect(vibrate).toHaveBeenLastCalledWith(0);
  });

  test('the sound is locked until a gesture primes it', async () => {
    const alarm = createKitchenAlarm(environment());
    expect(alarm.sound()).toBe('locked');
    expect(FakeContext.made).toHaveLength(0);
    alarm.prime();
    await Promise.resolve();
    expect(FakeContext.made).toHaveLength(1);
    expect(alarm.sound()).toBe('ready');
    alarm.prime();
    expect(FakeContext.made).toHaveLength(1);
    expect(FakeContext.made[0].resume).toHaveBeenCalledTimes(1);
  });

  test('a context the device refuses makes the sound unavailable', () => {
    const alarm = createKitchenAlarm({ AudioContext: class { constructor() { throw new Error('no audio'); } } as unknown as AlarmEnvironment['AudioContext'] });
    alarm.prime();
    expect(alarm.sound()).toBe('unavailable');
    expect(() => { alarm.start(); alarm.stop(); }).not.toThrow();
  });

  test('two short beeps, 880 then 1320 Hz, every 1.6 s, until stopped; started twice it rings once', async () => {
    const alarm = createKitchenAlarm(environment());
    alarm.prime();
    await Promise.resolve();
    const context = FakeContext.made[0];
    alarm.start(); alarm.start();
    expect(frequencies(context)).toEqual([880, 1320]);
    jest.advanceTimersByTime(1600);
    expect(frequencies(context)).toEqual([880, 1320, 880, 1320]);
    alarm.stop();
    jest.advanceTimersByTime(5000);
    expect(context.oscillators).toHaveLength(4);
    context.oscillators.forEach(oscillator => { expect(oscillator.start).toHaveBeenCalled(); expect(oscillator.stop).toHaveBeenCalled(); });
  });

  test('a vibration that fails, or none, never stops the sound', async () => {
    const alarm = createKitchenAlarm(environment({ navigator: { vibrate: () => { throw new Error('blocked'); } } }));
    alarm.prime();
    await Promise.resolve();
    expect(() => alarm.start()).not.toThrow();
    expect(FakeContext.made[0].oscillators).toHaveLength(2);
    alarm.stop();
  });

  // Review 2026-12-04: a context closed by the system threw from the alarm, inside a React effect.
  test('a context that fails to make a sound never breaks the page', async () => {
    const alarm = createKitchenAlarm(environment());
    alarm.prime();
    await Promise.resolve();
    FakeContext.made[0].createOscillator = () => { throw new Error('closed'); };
    expect(() => { alarm.start(); jest.advanceTimersByTime(1600); alarm.stop(); }).not.toThrow();
  });

  test('the audio session plays through the silent switch while ringing, then gives it back', () => {
    const audioSession = { type: 'auto' };
    const alarm = createKitchenAlarm(environment({ navigator: { audioSession } }));
    alarm.start();
    expect(audioSession.type).toBe('playback');
    alarm.stop();
    expect(audioSession.type).toBe('auto');
  });

  test('starting primes too, for a context already allowed by an earlier gesture', async () => {
    const alarm = createKitchenAlarm(environment());
    alarm.start();
    await Promise.resolve();
    expect(FakeContext.made[0].resume).toHaveBeenCalled();
    jest.advanceTimersByTime(1600);
    expect(FakeContext.made[0].oscillators).toHaveLength(2);
    alarm.stop();
  });
});
