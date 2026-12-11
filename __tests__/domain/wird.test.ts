import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JUZ_STARTS, PAGE_STARTS, QUARTER_STARTS, QURAN_SOURCE, SURAS } from '../../src/data/quranMeta';
import {
  TOTAL_AYAHS,
  addDaysToKey,
  ayahIndex,
  cleanWird,
  daysBetween,
  describe as describePortion,
  markRead,
  newPlan,
  pagesAt,
  positionOf,
  schedule,
  splitAmount,
  splitDays,
  todayOf,
  wirdDay,
  type Portion,
  type WirdMode,
} from '../../src/domain/wird';

const HIZB_STARTS = QUARTER_STARTS.filter((_, i) => i % 4 === 0);
const plan = (mode: WirdMode, startAyah = 0, startDate = '2026-12-01') => newPlan({ startDate, startAyah, mode, now: 1 });

/** The portions are contiguous, start at 0, end at the end of the khatma, and none is empty. */
function expectCovers(ps: readonly Portion[]) {
  expect(ps[0].from).toBe(0);
  expect(ps[ps.length - 1].to).toBe(TOTAL_AYAHS);
  ps.forEach((p, i) => {
    expect(p.to).toBeGreaterThan(p.from);
    expect(Number.isInteger(p.from) && Number.isInteger(p.to)).toBe(true);
    if (i) expect(p.from).toBe(ps[i - 1].to);
  });
}

describe('the Quran text (King Fahd Complex)', () => {
  const mushaf = JSON.parse(readFileSync(join(__dirname, '../../scripts/quran/mushaf.json'), 'utf8')) as {
    page: number;
    lines: { k: string; s?: number; t?: string; p?: [number, string][] }[];
  }[];

  it('comes from the Complex\'s published file, unchanged, and its checksum is pinned', () => {
    const zip = readFileSync(join(__dirname, '../../scripts/quran/source/kfgqpc-hafs-3.0.zip'));
    // The SHA-256 the Complex publishes at qurancomplex.gov.sa/fonts/hafs.
    expect(createHash('sha256').update(zip).digest('hex')).toBe('db6329e457b912e012160ec1eaa5cf15bd2116f47ea0f466a6c8951ea5f95c29');
    expect(QURAN_SOURCE.checksum).toBe(readFileSync(join(__dirname, '../../scripts/quran/CHECKSUM'), 'utf8').trim());
    expect(QURAN_SOURCE).toMatchObject({ name: 'King Fahd Glorious Quran Printing Complex', textVersion: '3.0', metadataLicence: 'CC BY 3.0' });
  });

  it('sets 604 pages of 15 lines (8 on the first two), every ayah once and in order', () => {
    expect(mushaf).toHaveLength(604);
    expect(mushaf.map((p) => p.lines.length).filter((n) => n !== 15)).toEqual([8, 8]);
    const gs = mushaf.flatMap((p) => p.lines.flatMap((l) => (l.p ?? []).map(([g]) => g)));
    const distinct = gs.filter((g, i) => i === 0 || g !== gs[i - 1]);
    expect(distinct).toEqual(Array.from({ length: 6236 }, (_, i) => i));
    expect(mushaf.flatMap((p) => p.lines.filter((l) => l.k === 'sura').map((l) => l.s))).toEqual(Array.from({ length: 114 }, (_, i) => i + 1));
  });

  it('starts pages and juz where the Madinah mushaf does', () => {
    expect(PAGE_STARTS[1]).toBe(ayahIndex(2, 1));
    expect(PAGE_STARTS[61]).toBe(ayahIndex(3, 92)); // «لَن تَنَالُوا۟ ٱلْبِرَّ»
    expect(PAGE_STARTS[121]).toBe(ayahIndex(5, 84));
    expect(PAGE_STARTS[603]).toBe(ayahIndex(112, 1));
    // Juz 4 starts at the Complex's quarter sign (۞) before آل عمران 93.
    expect(JUZ_STARTS[3]).toBe(ayahIndex(3, 93));
  });

  it('names the suras as the indexes do, maddah kept', () => {
    expect([2, 13, 33, 75, 77, 81, 83].map((i) => SURAS[i].name)).toEqual(['آل عمران', 'إبراهيم', 'سبأ', 'الإنسان', 'النبأ', 'الانفطار', 'الانشقاق']);
  });
});

describe('the mushaf divisions', () => {
  it('has the divisions of the Madinah mushaf', () => {
    expect([SURAS.length, PAGE_STARTS.length, QUARTER_STARTS.length, JUZ_STARTS.length, TOTAL_AYAHS]).toEqual([114, 604, 240, 30, 6236]);
    expect(JUZ_STARTS[1]).toBe(ayahIndex(2, 142));
    expect(PAGE_STARTS[1]).toBe(ayahIndex(2, 1));
  });
});

describe('splitting a khatma', () => {
  it('30 days from al-Fatiha: one juz a day, on the juz boundaries', () => {
    const ps = schedule(plan({ kind: 'days', days: 30 }));
    expect(ps).toHaveLength(30);
    ps.forEach((p, i) => expect(p).toEqual({ from: JUZ_STARTS[i], to: i < 29 ? JUZ_STARTS[i + 1] : TOTAL_AYAHS }));
    expect(describePortion(0, ps[1])).toMatchObject({ first: { sura: 2, aya: 142 }, last: { sura: 2, aya: 252 }, juz: 2 });
  });

  it('15 days: two juz a day; 60 days: one hizb a day', () => {
    schedule(plan({ kind: 'days', days: 15 })).forEach((p, i) => expect(p.from).toBe(JUZ_STARTS[i * 2]));
    schedule(plan({ kind: 'days', days: 60 })).forEach((p, i) => expect(p.from).toBe(HIZB_STARTS[i]));
  });

  it.each([1, 2, 3, 7, 10, 15, 30, 45, 60, 90, 120, 240, 300, 365, 604, 730])(
    '%i days cover all 604 pages with no gap or overlap, each day ending at an ayah end',
    (days) => {
      const ps = splitDays(0, 0, TOTAL_AYAHS, days);
      expect(ps).toHaveLength(days);
      expectCovers(ps);
      // Measured in pages, the days add up to the whole mushaf.
      const pages = ps.reduce((sum, p) => sum + (pagesAt(0, p.to) - pagesAt(0, p.from)), 0);
      expect(pages).toBeCloseTo(604, 6);
      // A share of a quarter or more ends on a hizb quarter.
      if (240 / days >= 1) for (const p of ps) expect(p.to === TOTAL_AYAHS || QUARTER_STARTS.includes(p.to)).toBe(true);
    },
  );

  it('7 days: shares within a quarter of the even split', () => {
    const ps = splitDays(0, 0, TOTAL_AYAHS, 7);
    const quarters = ps.map((p) => (p.to === TOTAL_AYAHS ? 240 : QUARTER_STARTS.indexOf(p.to)));
    expect(quarters).toEqual([34, 69, 103, 137, 171, 206, 240]);
  });

  it('by daily amount: juz, hizb, quarter and pages end on their boundaries', () => {
    const juz = splitAmount(0, 0, TOTAL_AYAHS, 'juz', 1);
    expect(juz.map((p) => p.from)).toEqual([...JUZ_STARTS]);
    expect(splitAmount(0, 0, TOTAL_AYAHS, 'hizb', 1)).toHaveLength(60);
    expect(splitAmount(0, 0, TOTAL_AYAHS, 'quarter', 2)).toHaveLength(120);
    const pages = splitAmount(0, 0, TOTAL_AYAHS, 'page', 20);
    expect(pages).toHaveLength(31);
    expectCovers(pages);
    pages.slice(0, -1).forEach((p, i) => expect(p.to).toBe(PAGE_STARTS[(i + 1) * 20]));
  });

  it('a khatma started at al-Kahf goes round once: every ayah exactly once', () => {
    const start = ayahIndex(18, 1);
    const ps = schedule(plan({ kind: 'days', days: 30 }, start));
    expectCovers(ps);
    const seen = new Set<number>();
    for (const p of ps) for (const g of describePortion(start, p).ayahs) {
      expect(seen.has(g)).toBe(false);
      seen.add(g);
    }
    expect(seen.size).toBe(TOTAL_AYAHS);
    expect(describePortion(start, ps[0]).first).toMatchObject({ sura: 18, aya: 1 });
    expect(describePortion(start, ps[29]).last.g).toBe(start - 1);
    // Every day but the last (which ends just before the start) ends on a hizb quarter.
    const quarterEnds = new Set(QUARTER_STARTS.map((g) => positionOf(start, g) || TOTAL_AYAHS));
    for (const p of ps.slice(0, -1)) expect(quarterEnds.has(p.to)).toBe(true);
  });
});

describe('today', () => {
  const p30 = plan({ kind: 'days', days: 30 });

  it('day one is the first juz; marking it read shows it done for the rest of the day', () => {
    const t = todayOf(p30, '2026-12-01');
    expect(t).toMatchObject({ day: 1, days: 30, done: false, missedDays: 0, endDate: '2026-12-30' });
    expect(t.portion).toEqual({ from: 0, to: JUZ_STARTS[1] });
    const { plan: after } = markRead(p30, t.portion, '2026-12-01');
    expect(todayOf(after, '2026-12-01')).toMatchObject({ done: true, portion: t.portion });
    expect(todayOf(after, '2026-12-02').portion).toEqual({ from: JUZ_STARTS[1], to: JUZ_STARTS[2] });
  });

  it('missed days, spread: the rest over the days left, the end date unchanged', () => {
    const spread = { ...p30, missed: 'spread' as const };
    const t = todayOf(spread, '2026-12-04');
    expect(t.missedDays).toBe(3);
    expect(t.endDate).toBe('2026-12-30');
    expect(t.portion).toEqual(splitDays(0, 0, TOTAL_AYAHS, 27)[0]);
    expect(t.portion.to).toBeGreaterThan(JUZ_STARTS[1]);
  });

  it('missed days, extend: the same daily amount, the end moves later', () => {
    const t = todayOf({ ...p30, missed: 'extend' }, '2026-12-04');
    expect(t.missedDays).toBe(3);
    expect(t.portion).toEqual({ from: 0, to: JUZ_STARTS[1] });
    expect(t.endDate).toBe(addDaysToKey('2026-12-04', 29));
    expect(t.days).toBe(33);
  });

  it('reading ahead: today shows done', () => {
    const { plan: after } = markRead(p30, { from: 0, to: JUZ_STARTS[3] }, '2026-12-01');
    expect(todayOf(after, '2026-12-02')).toMatchObject({ done: true, ahead: true, missedDays: 0 });
  });

  it('finishing records the khatma', () => {
    const last = { ...p30, read: JUZ_STARTS[29] };
    const { plan: after, finished } = markRead(last, { from: JUZ_STARTS[29], to: TOTAL_AYAHS }, '2026-12-30');
    expect(finished).toEqual({ started: '2026-12-01', finished: '2026-12-30', days: 30 });
    expect(todayOf(after, '2026-12-31')).toMatchObject({ finished: true, progress: 1 });
  });
});

describe('days', () => {
  it('a day starting at Fajr keeps the night before it in yesterday', () => {
    const fajr = new Date(2026, 11, 2, 5, 0);
    expect(wirdDay(new Date(2026, 11, 2, 3, 0), 'fajr', fajr)).toBe('2026-12-01');
    expect(wirdDay(new Date(2026, 11, 2, 5, 1), 'fajr', fajr)).toBe('2026-12-02');
    expect(wirdDay(new Date(2026, 11, 2, 3, 0), 'midnight', fajr)).toBe('2026-12-02');
  });

  it('counts by calendar date, across months and years', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(addDaysToKey('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('stored settings', () => {
  it('repairs anything malformed and keeps a valid plan', () => {
    const good = markRead(plan({ kind: 'amount', unit: 'page', amount: 5 }), { from: 0, to: 10 }, '2026-12-01').plan;
    expect(cleanWird({ plan: good, dayStart: 'midnight' }).plan).toEqual(good);
    // «جديد» goes once the wird was opened, and for whoever already started a plan.
    expect(cleanWird({}).seen).toBe(false);
    expect(cleanWird({ seen: true }).seen).toBe(true);
    expect(cleanWird({ plan: good }).seen).toBe(true);
    expect(cleanWird({ plan: { ...good, mode: { kind: 'days', days: -4 } } }).plan?.mode).toEqual({ kind: 'days', days: 1 });
    expect(cleanWird({ plan: { mode: 'x' }, reminder: { minute: 5000 } })).toMatchObject({ plan: null, dayStart: 'fajr', reminder: { minute: 1439 } });
    expect(cleanWird(undefined).history).toEqual([]);
  });
});

describe('kashida (how the mushaf lines are drawn)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sample = require('../../scripts/quran/sample.json') as { pages: { page: number; lines: { k: string; p?: [number, string][]; d?: [number, string][] }[] }[] };
  it('only adds tatweels: the drawn line without them is the Complex line', () => {
    let drawn = 0;
    for (const pg of sample.pages)
      for (const l of pg.lines) {
        if (!l.d || !l.p) continue;
        drawn++;
        expect(l.d.map(([g]) => g)).toEqual(l.p.map(([g]) => g));
        l.d.forEach(([, t], j) => {
          const orig = l.p![j][1];
          let i = 0;
          for (const ch of t) if (i < orig.length && ch === orig[i]) i++;
          else expect(ch).toBe('ـ');
          expect(i).toBe(orig.length);
        });
      }
    expect(drawn).toBeGreaterThan(50);
  });

  it('never stretches the Name of Allah', () => {
    const bare = (w: string) => w.replace(/[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '');
    let seen = 0;
    for (const pg of sample.pages)
      for (const l of pg.lines) {
        if (!l.d || !l.p) continue;
        const drawn = l.d.flatMap(([, t]) => t.split(' ').filter(Boolean));
        const orig = l.p.flatMap(([, t]) => t.split(' ').filter(Boolean));
        drawn.forEach((w, k) => {
          if (!bare(w).includes('لله')) return;
          seen++;
          expect(w).toBe(orig[k]);
        });
      }
    expect(seen).toBeGreaterThan(5);
  });
;
});
