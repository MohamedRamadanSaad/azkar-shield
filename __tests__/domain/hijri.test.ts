import { addDays, fromHijri, hijriMonthDays, hijriMonthStart, sameHijri, shiftHijriMonth, toHijri } from '../../src/domain/hijri';
import { eventsBetween, eventsOn, isForbiddenFast, nextOccasion } from '../../src/domain/islamicEvents';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);
const ids = (date: Date) => eventsOn(date).map((e) => e.id);

describe('Umm al-Qura dates', () => {
  it('matches the reference calendar: 23 Nov 2026 = 13 Jumada al-Akhirah 1448', () => {
    expect(toHijri(d(2026, 11, 23))).toEqual({ year: 1448, month: 6, day: 13 });
    expect(toHijri(new Date(2026, 10, 23, 0, 5))).toEqual({ year: 1448, month: 6, day: 13 });
    expect(toHijri(new Date(2026, 10, 23, 23, 55))).toEqual({ year: 1448, month: 6, day: 13 });
  });

  it('knows the month runs 11 Nov – 9 Dec 2026 (29 days), as in the reference', () => {
    const days = hijriMonthDays(d(2026, 11, 23));
    expect(days).toHaveLength(29);
    expect(days[0].toDateString()).toBe(d(2026, 11, 11).toDateString());
    expect(days[28].toDateString()).toBe(d(2026, 12, 9).toDateString());
    expect(hijriMonthStart(d(2026, 12, 9)).toDateString()).toBe(d(2026, 11, 11).toDateString());
  });

  it('moves to the next and previous month', () => {
    expect(toHijri(shiftHijriMonth(d(2026, 11, 23), 1))).toMatchObject({ month: 7, day: 1 });
    expect(toHijri(shiftHijriMonth(d(2026, 11, 23), -1))).toMatchObject({ month: 5, day: 1 });
    // Across the year boundary.
    const muharram = fromHijri({ year: 1449, month: 1, day: 10 });
    expect(toHijri(shiftHijriMonth(muharram, -1))).toEqual({ year: 1448, month: 12, day: 1 });
  });

  it('converts back from Hijri exactly', () => {
    for (const h of [
      { year: 1448, month: 9, day: 1 },
      { year: 1448, month: 10, day: 1 },
      { year: 1448, month: 12, day: 10 },
      { year: 1449, month: 1, day: 1 },
      { year: 1447, month: 3, day: 12 },
    ]) {
      expect(sameHijri(toHijri(fromHijri(h)), h)).toBe(true);
    }
    expect(fromHijri({ year: 1448, month: 9, day: 1 }).toDateString()).toBe(d(2027, 2, 8).toDateString());
    expect(fromHijri({ year: 1448, month: 12, day: 10 }).toDateString()).toBe(d(2027, 5, 16).toDateString());
  });

  it('every month has 29 or 30 days for two years', () => {
    let day = fromHijri({ year: 1447, month: 1, day: 1 });
    for (let i = 0; i < 24; i += 1) {
      const n = hijriMonthDays(day).length;
      expect([29, 30]).toContain(n);
      day = addDays(day, n);
    }
  });
});

describe('Islamic occasions and fasting days', () => {
  it('marks the white days 13–15 every month', () => {
    expect(ids(d(2026, 11, 23))).toEqual(expect.arrayContaining(['white-1']));
    expect(ids(d(2026, 11, 24))).toContain('white-2');
    expect(ids(d(2026, 11, 25))).toContain('white-3');
    expect(ids(d(2026, 11, 26)).some((x) => x.startsWith('white'))).toBe(false);
  });

  it('marks Monday and Thursday fasts (23 Nov 2026 is a Monday)', () => {
    expect(ids(d(2026, 11, 23))).toContain('monday');
    expect(ids(d(2026, 11, 26))).toContain('thursday');
    expect(ids(d(2026, 11, 24))).not.toContain('monday');
  });

  it('marks the big days of 1448', () => {
    const at = (month: number, day: number) => ids(fromHijri({ year: 1448, month, day }));
    expect(at(1, 1)).toContain('new-year');
    expect(at(1, 9)).toContain('tasua');
    expect(at(1, 10)).toContain('ashura');
    expect(at(9, 1)).toContain('ramadan');
    expect(at(9, 25)).toContain('last-ten');
    expect(at(10, 1)).toContain('eid-fitr');
    expect(at(10, 3)).toContain('six-shawwal');
    expect(at(12, 8)).toContain('tarwiyah');
    expect(at(12, 9)).toEqual(expect.arrayContaining(['arafah', 'fast-arafah']));
    expect(at(12, 10)).toContain('eid-adha');
    expect(at(12, 12)).toContain('tashreeq');
  });

  it('never suggests fasting on Eid or the days of Tashreeq, nor extra fasts in Ramadan', () => {
    for (const [month, day] of [[10, 1], [12, 10], [12, 11], [12, 12], [12, 13]]) {
      const date = fromHijri({ year: 1448, month, day });
      expect(isForbiddenFast(toHijri(date))).toBe(true);
      expect(eventsOn(date).filter((e) => e.kind === 'fast' || e.kind === 'white')).toEqual([]);
    }
    // 13 Dhul Hijjah is not a white-days fast.
    expect(ids(fromHijri({ year: 1448, month: 12, day: 13 })).some((x) => x.startsWith('white'))).toBe(false);
    for (let day = 1; day <= 29; day += 1) {
      expect(eventsOn(fromHijri({ year: 1448, month: 9, day })).filter((e) => e.kind === 'fast' || e.kind === 'white')).toEqual([]);
    }
  });

  it('names every event in Arabic and English', () => {
    for (const { event } of eventsBetween(fromHijri({ year: 1448, month: 1, day: 1 }), 360)) {
      expect(event.name.ar).toMatch(/[؀-ۿ]/);
      expect(event.name.en).toMatch(/^[A-Z]/);
    }
  });

  it('finds the next occasion: from 23 Nov 2026 it is the first of Ramadan, 77 days away', () => {
    const next = nextOccasion(d(2026, 11, 23))!;
    expect(next.event.id).toBe('ramadan');
    expect(next.date.toDateString()).toBe(d(2027, 2, 8).toDateString());
    expect(next.daysUntil).toBe(77);
  });
});
