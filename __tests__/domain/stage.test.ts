/** «الإعلان المتحرك» (Mohamed, 2 Jan, design أ): what is believed of the site's answer, and the score of his walk. */
import { cleanNotices } from '../../src/domain/decor';
import { cleanStage, isTold, LINE_ROOM, score, SLOT, tell, type Track } from '../../src/domain/stage';

const site = { on: true, who: 'all', source: 'letter', bell: true, mail: true, spread: true, line: true, walk: 'fast', pace: 'slow', times: 'open', when: 'always' };
const last = (t: Track) => t.outputRange[t.outputRange.length - 1]!;
const at = (t: Track, ms: number) => {
  const i = t.inputRange.findIndex((x) => x >= ms);
  return i < 0 ? last(t) : t.outputRange[i]!;
};

describe('what the site says of it', () => {
  it('is taken when it is known, and keeps him away when it is not', () => {
    expect(cleanStage(site)).toMatchObject({ on: true, test: false, source: 'letter', walk: 'fast', pace: 'slow', times: 'open' });
    // Nobody has to turn him on (Mohamed, 2 Jan): until the site says anything, he comes every hour.
    expect(cleanStage(undefined)).toMatchObject({ on: true, test: false, source: 'letter', times: 'hour' });
    expect([cleanStage({ ...site, times: 'hour' }).times, cleanStage({ ...site, times: 'daily' }).times, cleanStage('x').on]).toEqual(['hour', 'daily', false]);
    for (const odd of [{ who: 'some' }, { source: 'video' }, { spread: false, line: false }, { source: 'words', title: 'عنوان', text: ' ' }, { on: 1 }]) expect(cleanStage({ ...site, ...odd }).on).toBe(false);
    expect(cleanStage({ ...site, source: 'words', title: ' مسابقة ', text: 'تبدأ\nغدًا', link: 'http://x.org', walking: 7, standing: -1 })).toMatchObject({ on: true, title: 'مسابقة', text: 'تبدأ غدًا', link: null, walking: 7, standing: null });
  });
  it('comes with the decoration, and its days must be known too', () => {
    const decor = { on: false };
    expect(cleanNotices({ decor, stage: site })!.stage).toMatchObject({ on: true, when: 'always' });
    expect(cleanNotices({ decor, stage: { ...site, when: 'eid' } })!.stage.on).toBe(false);
    expect(cleanNotices({ decor })!.stage).toMatchObject({ on: true, when: 'always' });
    expect(cleanNotices({ decor, stage: { ...site, on: false } })!.stage.on).toBe(false);
  });
});

it('tells each thing once, and again after its time; what is new is told at once', () => {
  const at9 = new Date(2027, 0, 2, 21, 0);
  const later = (min: number) => new Date(at9.getTime() + min * 60_000);
  const kept = tell(['l:3', 'b:azkar'], at9, '1');
  expect([isTold(kept, ['l:3', 'b:azkar'], { times: 'hour', every: 60 }, later(59), '1'), isTold(kept, ['l:3'], { times: 'hour', every: 60 }, later(59), '2'), isTold(kept, ['l:3'], { times: 'hour', every: 60 }, later(60), '1')]).toEqual([true, true, false]);
  // How long the while is, he says on the site.
  expect([29, 30].map((min) => isTold(kept, ['l:3'], { times: 'hour', every: 30 }, later(min), '1'))).toEqual([true, false]);
  expect([cleanStage({ ...site, every: 30 }).every, cleanStage({ ...site, every: 0 }).every, cleanStage(site).every]).toEqual([30, 60, 60]);
  expect(isTold(kept, ['l:4', 'b:azkar'], { times: 'hour', every: 60 }, later(1), '1')).toBe(false);
  expect([isTold(kept, ['l:3'], { times: 'daily', every: 60 }, later(170), '1'), isTold(kept, ['l:3'], { times: 'daily', every: 60 }, later(181), '1')]).toEqual([true, false]);
  expect([isTold(kept, ['l:3'], { times: 'open', every: 60 }, later(300), '1'), isTold(kept, ['l:3'], { times: 'open', every: 60 }, later(1), '2')]).toEqual([true, false]);
  expect([isTold('', ['l:3'], { times: 'hour', every: 60 }, at9, '1'), isTold('2027-01-02|l:3', ['l:3'], { times: 'hour', every: 60 }, at9, '1')]).toEqual([false, false]);
});

describe('his walk', () => {
  const place = { width: 390, bell: 72, mail: 124, down: 104 };
  const all = score(cleanStage({ ...site, walk: 'usual' }), place);
  it('has its moments in order, in every track', () => {
    const tracks: Track[] = [...Object.values(all.man), ...Object.values(all.letter), all.cloth.shown, all.cloth.words, all.cloth.gather, all.room, ...all.cloth.strips.flatMap((s) => Object.values(s))];
    for (const t of tracks) {
      expect(t.inputRange).toHaveLength(t.outputRange.length);
      expect(t.inputRange.every((x, i) => i === 0 || x >= t.inputRange[i - 1]!)).toBe(true);
      expect(t.outputRange.every(Number.isFinite)).toBe(true);
      expect(Math.max(...t.inputRange)).toBeLessThanOrEqual(all.ms + 1);
    }
    const { bell, open, close, line } = all.cues;
    expect([bell! < open!, open! < close!, close! < line!, line! < all.ms]).toEqual([true, true, true, true]);
  });
  it('stops before each icon, turns to the people and spreads it, then leaves the line its room', () => {
    expect(at(all.man.x, all.cues.bell! - 260)).toBe(72 - 36);
    expect(at(all.man.x, all.cues.open! - 260)).toBe(124 - 36);
    expect([Math.max(...all.man.front.outputRange), last(all.man.front)]).toEqual([1, 0]);
    expect(last(all.man.y)).toBe(104);
    expect(last(all.man.x)).toBeGreaterThan(390);
    expect([Math.max(...all.room.outputRange), last(all.room)]).toEqual([SLOT, LINE_ROOM]);
    // Spread, each strip lies flat beside the next, the last of them inside the screen.
    const xs = all.cloth.strips.map((s) => last(s.x));
    expect(xs.every((x, i) => i === 0 || x < xs[i - 1]!)).toBe(true);
    expect([xs[xs.length - 1]! > 10, Math.abs(last(all.cloth.strips[12]!.y)) < 0.5, last(all.cloth.strips[3]!.high)]).toEqual([true, true, 1]);
  });
  it('leaves out what is off or not there', () => {
    const bare = score(cleanStage({ ...site, mail: false, spread: false }), { ...place, bell: null });
    expect(bare.cues).toMatchObject({ bell: null, open: null, close: null });
    expect([bare.cloth.strips.length, last(bare.room), bare.man.roll.outputRange[0]]).toEqual([0, LINE_ROOM, 1]);
    const quiet = score(cleanStage({ ...site, line: false }), place);
    expect([quiet.cues.line, last(quiet.room)]).toEqual([null, 0]);
  });
});
