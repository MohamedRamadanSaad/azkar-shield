import { addDays, computeDayTimes, middayOf, nextPrayer, PRAYER_NAMES, TIME_IDS } from '../../src/domain/prayerTimes';
import { RIYADH } from '../../src/domain/settings';

const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi);
const hm = (date: Date) => `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;

describe('computeDayTimes (Umm al-Qura, Riyadh)', () => {
  const day = at(2026, 11, 19, 9);
  const times = computeDayTimes(day, RIYADH);

  it('returns the six times in chronological order on the same day', () => {
    const ms = TIME_IDS.map((id) => times[id].getTime());
    expect([...ms].sort((a, b) => a - b)).toEqual(ms);
    for (const id of TIME_IDS) expect(times[id].getDate()).toBe(19);
  });

  it('matches the reference times for 19 Nov 2026', () => {
    expect(hm(times.fajr)).toBe('4:51');
    expect(hm(times.sunrise)).toBe('6:12');
    expect(hm(times.dhuhr)).toBe('11:39');
    expect(hm(times.asr)).toBe('14:44');
    expect(hm(times.maghrib)).toBe('17:05');
    expect(hm(times.isha)).toBe('18:35');
  });

  it('puts Isha 90 minutes after Maghrib (Umm al-Qura rule outside Ramadan)', () => {
    expect((times.isha.getTime() - times.maghrib.getTime()) / 60000).toBe(90);
  });

  it('gives the same result for any time of the same day', () => {
    const late = computeDayTimes(at(2026, 11, 19, 23, 59), RIYADH);
    const early = computeDayTimes(at(2026, 11, 19, 0, 1), RIYADH);
    expect(late.fajr.getTime()).toBe(times.fajr.getTime());
    expect(early.isha.getTime()).toBe(times.isha.getTime());
  });

  it('applies manual minute offsets to prayers but not sunrise', () => {
    const adjusted = computeDayTimes(day, RIYADH, { fajr: 2, isha: -5 });
    expect(adjusted.fajr.getTime() - times.fajr.getTime()).toBe(2 * 60000);
    expect(adjusted.isha.getTime() - times.isha.getTime()).toBe(-5 * 60000);
    expect(adjusted.sunrise.getTime()).toBe(times.sunrise.getTime());
    expect(adjusted.dhuhr.getTime()).toBe(times.dhuhr.getTime());
  });

  it('works far from Riyadh (Cairo) with plausible values', () => {
    const cairo = computeDayTimes(day, { latitude: 30.0444, longitude: 31.2357 });
    expect(cairo.fajr.getTime()).toBeLessThan(cairo.dhuhr.getTime());
    expect(cairo.maghrib.getTime()).toBeLessThan(cairo.isha.getTime());
  });
});

describe('nextPrayer', () => {
  it('finds the next prayer later today', () => {
    const next = nextPrayer(at(2026, 11, 19, 13, 0), RIYADH);
    expect(next.id).toBe('asr');
    expect(hm(next.at)).toBe('14:44');
  });

  it('is strictly after now (at the exact adhan time it moves on)', () => {
    const asr = computeDayTimes(at(2026, 11, 19, 12), RIYADH).asr;
    expect(nextPrayer(asr, RIYADH).id).toBe('maghrib');
  });

  it('rolls over to tomorrow\'s Fajr after Isha', () => {
    const next = nextPrayer(at(2026, 11, 19, 22, 7), RIYADH);
    expect(next.id).toBe('fajr');
    expect(next.at.getDate()).toBe(20);
  });

  it('returns today\'s Fajr shortly after midnight', () => {
    const next = nextPrayer(at(2026, 11, 20, 1, 0), RIYADH);
    expect(next.id).toBe('fajr');
    expect(next.at.getDate()).toBe(20);
  });
});

describe('date helpers', () => {
  it('middayOf keeps the calendar day', () => {
    const m = middayOf(at(2026, 11, 19, 23, 50));
    expect(m.getDate()).toBe(19);
    expect(m.getHours()).toBe(12);
  });

  it('addDays crosses month and year boundaries', () => {
    expect(addDays(at(2026, 12, 31, 10), 1).getFullYear()).toBe(2027);
    expect(addDays(at(2026, 3, 1, 10), -1).getDate()).toBe(28);
  });

  it('names every time in Arabic', () => {
    for (const id of TIME_IDS) expect(PRAYER_NAMES[id]).toMatch(/^ال/);
  });
});
