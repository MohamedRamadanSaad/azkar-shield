import { DEFAULT_LISTEN, PAUSE_AS_LONG, ayahAudioUrl, cleanQuran, nextStep, firstStep, planOf, pauseAfter } from '../../src/domain/quranSettings';
import { createListenController, type AudioPort, type AyahFiles, type NowPlaying } from '../../src/services/quranListen';

/** A port that records what it was asked to play and lets the test end each ayah. */
function fakePort() {
  const played: string[] = [];
  const shown: (NowPlaying | undefined)[] = [];
  let end: ((took: number) => void) | null = null;
  let fail: (() => void) | null = null;
  const port: AudioPort = {
    play: (url, onEnd, onFail, now) => {
      played.push(url);
      shown.push(now);
      end = onEnd;
      fail = onFail;
    },
    pause: jest.fn(),
    resume: jest.fn(),
    stop: jest.fn(),
  };
  return { port, played, shown, finish: (took = 4) => end?.(took), fail: () => fail?.() };
}

function fakeTimers() {
  const due: { fn: () => void; ms: number }[] = [];
  return {
    due,
    timers: { set: (fn: () => void, ms: number) => (due.push({ fn, ms }), due.length - 1), clear: (h: unknown) => (due[h as number] = { fn: () => undefined, ms: -1 }) },
    run: () => due.splice(0).forEach((d) => d.fn()),
  };
}

describe('listen plan', () => {
  it('builds one ayah, a range and an open plan', () => {
    expect(planOf(10, null, { ...DEFAULT_LISTEN, scope: 'one', repeatRange: 3 })).toEqual({ from: 10, to: 10, repeatAyah: 1, repeatRange: 3 });
    expect(planOf(10, 14, { ...DEFAULT_LISTEN, scope: 'range' })).toMatchObject({ from: 10, to: 14 });
    expect(planOf(10, 14, { ...DEFAULT_LISTEN, scope: 'open', repeatRange: 5 })).toEqual({ from: 10, to: 6235, repeatAyah: 1, repeatRange: 1 });
  });

  it('repeats each ayah, then the range, and ends', () => {
    const plan = { from: 1, to: 2, repeatAyah: 2, repeatRange: 2 };
    const seen: string[] = [];
    for (let s: ReturnType<typeof nextStep> = firstStep(plan); s; s = nextStep(plan, s)) seen.push(`${s.g}.${s.ayahRound}.${s.rangeRound}`);
    expect(seen).toEqual(['1.1.1', '1.2.1', '2.1.1', '2.2.1', '1.1.2', '1.2.2', '2.1.2', '2.2.2']);
  });

  it('waits as long as the ayah, at most two minutes', () => {
    expect(pauseAfter(5, 30)).toBe(5);
    expect(pauseAfter(PAUSE_AS_LONG, 12.5)).toBe(12.5);
    expect(pauseAfter(PAUSE_AS_LONG, 300)).toBe(120);
  });

  it('links each ayah to its file (1-based on the CDN) and cleans stored settings', () => {
    expect(ayahAudioUrl('minshawi', 261)).toBe('https://cdn.islamic.network/quran/audio/128/ar.minshawi/262.mp3');
    expect(cleanQuran({ view: 'x', page: 900, listen: { reciter: 'nobody', pause: 7, repeatRange: 0 } })).toMatchObject({ view: 'pages', page: 1, listen: { reciter: 'minshawi', pause: 0, repeatRange: 0 } });
  });
});

describe('listen controller', () => {
  it('plays the range with a silence after each ayah, and stops at the end', () => {
    const a = fakePort();
    const t = fakeTimers();
    const c = createListenController(a.port, t.timers);
    c.start({ from: 0, to: 1, repeatAyah: 1, repeatRange: 1 }, 'husary', 3);
    expect(a.played).toEqual([ayahAudioUrl('husary', 0)]);
    a.finish();
    expect(c.state()).toMatchObject({ waiting: true, step: { g: 0 } });
    expect(t.due[0].ms).toBe(3000);
    t.run();
    expect(c.state().step?.g).toBe(1);
    a.finish();
    t.run();
    expect(c.state().active).toBe(false);
  });

  it('says when a plan was recited to its end, not when it was stopped', () => {
    const a = fakePort();
    const c = createListenController(a.port, fakeTimers().timers);
    const onDone = jest.fn();
    c.start({ from: 0, to: 0, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0, { onDone });
    a.finish();
    expect(onDone).toHaveBeenCalledTimes(1);
    c.start({ from: 0, to: 1, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0, { onDone });
    c.stop();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('resumes after a pause in the silence with the next ayah', () => {
    const a = fakePort();
    const t = fakeTimers();
    const c = createListenController(a.port, t.timers);
    c.start({ from: 5, to: 7, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 10);
    a.finish();
    c.toggle(); // pause in the silence
    expect(c.state()).toMatchObject({ playing: false, waiting: false });
    t.run(); // the cleared timer does nothing
    expect(a.played).toHaveLength(1);
    c.toggle();
    expect(c.state().step?.g).toBe(6);
    expect(a.played).toHaveLength(2);
  });

  it('says when an ayah cannot play, and retries it', () => {
    const a = fakePort();
    const c = createListenController(a.port, fakeTimers().timers);
    c.start({ from: 0, to: 6235, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0);
    a.fail();
    expect(c.state()).toMatchObject({ failed: true, playing: false });
    c.toggle();
    expect(a.played).toEqual([ayahAudioUrl('minshawi', 0), ayahAudioUrl('minshawi', 0)]);
  });

  it('skips within the plan only', () => {
    const a = fakePort();
    const c = createListenController(a.port, fakeTimers().timers);
    c.start({ from: 3, to: 4, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0);
    c.skip(-1);
    expect(c.state().step?.g).toBe(3);
    c.skip(1);
    c.skip(1);
    expect(c.state().step?.g).toBe(4);
    c.stop();
    expect(c.state().active).toBe(false);
  });

  it('plays saved ayahs from the phone, saves the rest and fetches the next one ahead', () => {
    const a = fakePort();
    const saved = new Set<number>([1]);
    const files: AyahFiles = {
      source: (r, g, keep) => (keep && saved.has(g) ? `file:///${r}/${g}` : ayahAudioUrl(r, g)),
      save: jest.fn(),
    };
    const c = createListenController(a.port, fakeTimers().timers, files);
    c.start({ from: 0, to: 2, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0, { keep: true, background: true, title: (g) => `ayah ${g}`, artist: 'Minshawi' });
    expect(a.played[0]).toBe(ayahAudioUrl('minshawi', 0));
    expect(files.save).toHaveBeenCalledWith('minshawi', 0);
    expect(files.save).toHaveBeenCalledWith('minshawi', 1);
    expect(a.shown[0]).toEqual({ title: 'ayah 0', artist: 'Minshawi', background: true });
    a.finish();
    expect(a.played[1]).toBe('file:///minshawi/1');
  });

  it('streams only, and keeps the media controls off, when asked to', () => {
    const a = fakePort();
    const files: AyahFiles = { source: (r, g, keep) => (keep ? 'file:///x' : ayahAudioUrl(r, g)), save: jest.fn() };
    const c = createListenController(a.port, fakeTimers().timers, files);
    c.start({ from: 4, to: 4, repeatAyah: 1, repeatRange: 1 }, 'husary', 0, { keep: false, background: false });
    expect(a.played).toEqual([ayahAudioUrl('husary', 4)]);
    expect(files.save).not.toHaveBeenCalled();
    expect(a.shown[0]?.background).toBe(false);
  });
});
