import { DEFAULT_LISTEN, PAUSE_AS_LONG, ayahAudioUrl, cleanQuran, nextStep, firstStep, planOf, pauseAfter } from '../../src/domain/quranSettings';
import { createListenController, silenceOf, type AyahFiles, type NowPlaying, type QueueEvents, type QueuePort, type QueueSource } from '../../src/services/quranListen';

/** A queue port that records the queue, and lets the test move through it like the phone's player. */
function fakeQueue() {
  let queue: QueueSource[] = [];
  let on: QueueEvents | null = null;
  let at = 0;
  const shown: NowPlaying[] = [];
  const port: QueuePort = {
    load: (items, now, events) => {
      queue = [...items];
      on = events;
      at = 0;
      shown.push(now);
      events.index(0);
    },
    append: (items) => void queue.push(...items),
    insert: (i, items) => void queue.splice(i, 0, ...items),
    skipTo: (i) => {
      at = i;
      on?.index(i);
    },
    pause: jest.fn(),
    resume: jest.fn(),
    stop: jest.fn(() => {
      on = null;
    }),
    nowPlaying: (now) => void shown.push(now),
  };
  const label = (q: QueueSource) => ('ayah' in q ? q.ayah.replace(/.*\/(\d+)\.mp3$/, 'a$1').replace(/^file:.*\/(\d+)$/, 'f$1') : `s${q.silence}`);
  return {
    port,
    shown,
    queue: () => queue.map(label),
    /** The item playing ends: the next one plays, or the queue ends. */
    next: (duration = 4) => {
      on?.duration(at, duration);
      if (at + 1 < queue.length) {
        at++;
        on?.index(at);
      } else on?.ended();
    },
    fail: () => on?.failed(),
    get at() {
      return at;
    },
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

describe('listen controller (one queue, so sound never stops between ayahs)', () => {
  it('queues the range with silent clips between the ayahs, and ends with the plan', () => {
    const q = fakeQueue();
    const c = createListenController(q.port);
    const onDone = jest.fn();
    c.start({ from: 0, to: 2, repeatAyah: 1, repeatRange: 1 }, 'husary', 12, { onDone });
    // 12 s = one 10 s clip and two 1 s clips; no silence after the last ayah.
    expect(q.queue()).toEqual(['a1', 's10', 's1', 's1', 'a2', 's10', 's1', 's1', 'a3']);
    q.next();
    expect(c.state()).toMatchObject({ waiting: true, step: { g: 0 } });
    for (let k = 0; k < 3; k++) q.next();
    expect(c.state()).toMatchObject({ waiting: false, step: { g: 1 } });
    for (let k = 0; k < 5; k++) q.next();
    expect(c.state().active).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('keeps a few items queued ahead on a long plan', () => {
    const q = fakeQueue();
    const c = createListenController(q.port);
    c.start({ from: 0, to: 6235, repeatAyah: 2, repeatRange: 1 }, 'minshawi', 0);
    expect(q.queue().slice(0, 4)).toEqual(['a1', 'a1', 'a2', 'a2']);
    for (let k = 0; k < 20; k++) q.next();
    expect(q.queue().length - q.at).toBeGreaterThan(5);
    expect(c.state().step?.g).toBe(10);
  });

  it('waits as long as the ayah once its length is known («بطول الآية»)', () => {
    const q = fakeQueue();
    const c = createListenController(q.port);
    c.start({ from: 0, to: 1, repeatAyah: 1, repeatRange: 1 }, 'minshawi', -1);
    expect(q.queue()).toEqual(['a1', 'a2']);
    q.next(13.4); // ayah 1 lasted 13 s
    expect(q.queue()).toEqual(['a1', 's10', 's1', 's1', 's1', 'a2']);
  });

  it('says when an ayah cannot play, and retries from it', () => {
    const q = fakeQueue();
    const c = createListenController(q.port);
    c.start({ from: 0, to: 6235, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0);
    q.next();
    q.fail();
    expect(c.state()).toMatchObject({ failed: true, playing: false, step: { g: 1 } });
    c.toggle();
    expect(q.queue()[0]).toBe('a2');
  });

  it('skips within the plan only, and stops without saying it is done', () => {
    const q = fakeQueue();
    const onDone = jest.fn();
    const c = createListenController(q.port);
    c.start({ from: 3, to: 4, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0, { onDone });
    c.skip(-1);
    expect(c.state().step?.g).toBe(3);
    c.skip(1);
    c.skip(1);
    expect(c.state().step?.g).toBe(4);
    c.stop();
    expect(c.state().active).toBe(false);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('plays saved ayahs from the phone, saves each one played and the next ahead', () => {
    const q = fakeQueue();
    const saved = new Set<number>([1]);
    const files: AyahFiles = { source: (r, g, keep) => (keep && saved.has(g) ? `file:///${r}/${g}` : ayahAudioUrl(r, g)), save: jest.fn() };
    const c = createListenController(q.port, files);
    c.start({ from: 0, to: 2, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0, { keep: true, background: true, title: (g) => `ayah ${g}`, artist: 'Minshawi' });
    expect(q.queue()).toEqual(['a1', 'f1', 'a3']);
    expect(files.save).toHaveBeenCalledWith('minshawi', 0);
    expect(files.save).toHaveBeenCalledWith('minshawi', 1);
    expect(q.shown[0]).toEqual({ title: 'ayah 0', artist: 'Minshawi', background: true });
  });

  it('streams only when not saving', () => {
    const q = fakeQueue();
    const files: AyahFiles = { source: (r, g, keep) => (keep ? 'file:///x' : ayahAudioUrl(r, g)), save: jest.fn() };
    const c = createListenController(q.port, files);
    c.start({ from: 4, to: 4, repeatAyah: 1, repeatRange: 1 }, 'husary', 0, { keep: false, background: false });
    expect(q.queue()).toEqual(['a5']);
    expect(files.save).not.toHaveBeenCalled();
    expect(q.shown[0].background).toBe(false);
  });

  it('builds silences from 10 s and 1 s clips', () => {
    expect(silenceOf(0)).toEqual([]);
    expect(silenceOf(23).map((x) => ('silence' in x ? x.silence : 0))).toEqual([10, 10, 1, 1, 1]);
  });
});
