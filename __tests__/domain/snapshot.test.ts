import { AZKAR } from '../../src/data/azkar';
import { EMPTY_PROGRESS, summarize } from '../../src/domain/progress';
import { ALL_SHOWN as DEFAULT_SETTINGS } from '../helpers';
import { buildSnapshot, cheerFor } from '../../src/domain/snapshot';
import type { SessionKey } from '../../src/domain/types';

const at = (h: number, m = 0, d = 19) => new Date(2026, 10, d, h, m);

describe('buildSnapshot', () => {
  it('describes the morning shield and the next prayer at midday', () => {
    const s = buildSnapshot(at(13), DEFAULT_SETTINGS, EMPTY_PROGRESS);
    expect(s.session.kind).toBe('m');
    expect(s.title).toBe('درع الصباح');
    expect(s.next).toMatchObject({ id: 'asr', name: 'العصر', time: '٢:٤٤ م', countdown: 'بعد ساعة و٤٤ دقيقة' });
    expect(s.prayers.map((p) => p.isNext)).toEqual([false, false, true, false, false]);
    expect(s.cells).toHaveLength(32);
    expect(s.summary.percent).toBe(0);
  });

  it('describes the evening shield after Maghrib', () => {
    const s = buildSnapshot(at(20), DEFAULT_SETTINGS, EMPTY_PROGRESS);
    expect(s.session.key).toBe('e:2026-11-19');
    expect(s.title).toBe('درع المساء');
    expect(s.next.id).toBe('fajr');
    // After Isha the list moves to tomorrow and marks its Fajr.
    expect(s.prayers.map((p) => p.isNext)).toEqual([true, false, false, false, false]);
    expect(s.prayers[0].time).toBe(s.next.time);
  });

  it('always marks exactly one prayer, the next one, around the whole day', () => {
    for (let minute = 0; minute < 24 * 60; minute += 7) {
      const now = new Date(2026, 10, 19, 0, minute);
      const s = buildSnapshot(now, DEFAULT_SETTINGS, EMPTY_PROGRESS);
      const marked = s.prayers.filter((p) => p.isNext);
      expect(marked).toHaveLength(1);
      expect(marked[0].id).toBe(s.next.id);
      expect(marked[0].time).toBe(s.next.time);
    }
  });

  it('lights the cells that are done in the active session only', () => {
    const counts = AZKAR.map(() => 0);
    counts[0] = 1;
    counts[5] = 3;
    const progress = { buckets: { ['m:2026-11-19' as SessionKey]: counts } };
    const s = buildSnapshot(at(9), DEFAULT_SETTINGS, progress);
    expect(s.cells.filter((c) => c.lit)).toHaveLength(2);
    expect(s.cells[5]).toEqual({ icon: 'muawwidhat', lit: true, essential: true });
    expect(s.cells[8]).toEqual({ icon: 'gate', lit: false, essential: false });
    const evening = buildSnapshot(at(19), DEFAULT_SETTINGS, progress);
    expect(evening.cells.some((c) => c.lit)).toBe(false);
  });
});

describe('widget header data', () => {
  it('carries the weekday, Gregorian and short Hijri dates, the place and the next prayer instant', () => {
    const s = buildSnapshot(at(13), DEFAULT_SETTINGS, EMPTY_PROGRESS);
    expect(s.dates.gregorian).toBe('الخميس، ١٩ نوفمبر');
    expect(s.dates.hijri).toMatch(/جمادى/);
    expect(s.dates.hijri).not.toMatch(/هـ/);
    expect(s.dates.hijriYear).toBe('١٤٤٨ هـ');
    expect(s.place).toBe('الرياض');
    expect(new Date(s.next.atMs).getHours()).toBe(14);
  });

  it('applies a manual minute offset to the next prayer', () => {
    const base = buildSnapshot(at(13), DEFAULT_SETTINGS, EMPTY_PROGRESS);
    const moved = buildSnapshot(at(13), { ...DEFAULT_SETTINGS, offsets: { ...DEFAULT_SETTINGS.offsets, asr: 2 } }, EMPTY_PROGRESS);
    expect(moved.next.atMs - base.next.atMs).toBe(2 * 60000);
  });
});

describe('cheerFor', () => {
  const sumWith = (done: number) => {
    const counts = AZKAR.map((z, i) => (i < done ? z.repeat : 0));
    return summarize({ buckets: { 'm:2026-11-19': counts } }, 'm:2026-11-19', AZKAR);
  };

  it('grows with progress', () => {
    expect(cheerFor(sumWith(0))).toBe('ابدأ درعك بأول ذكر');
    expect(cheerFor(sumWith(3))).toBe('بداية مباركة');
    expect(cheerFor(sumWith(16))).toBe('أحسنت، واصل');
    expect(cheerFor(sumWith(26))).toBe('اقتربت، واصل');
    // The opening line (stored last) is not counted: 32 azkar make the session.
    expect(cheerFor(sumWith(31))).toBe('بقي ذكر واحد فقط');
    expect(cheerFor(sumWith(32))).toBe('اكتمل درعك، حفظك الله');
  });
});
