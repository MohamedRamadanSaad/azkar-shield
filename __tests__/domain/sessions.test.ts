import { computeDayTimes } from '../../src/domain/prayerTimes';
import { activeSession, bucketForTap, dateKey, recentKeys, sessionKey, suggestedKind } from '../../src/domain/sessions';
import { RIYADH } from '../../src/domain/settings';

// 19 Nov 2026, Riyadh: Fajr 4:51, Asr 14:44, Maghrib 17:05.
const at = (d: number, h: number, mi = 0) => new Date(2026, 10, d, h, mi);
const timesOf = (date: Date) => computeDayTimes(date, RIYADH);
const active = (date: Date) => activeSession(date, timesOf(date));
const tap = (kind: 'm' | 'e', date: Date) => bucketForTap(kind, date, timesOf(date));

describe('dateKey / sessionKey', () => {
  it('formats the local calendar day with zero padding', () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(sessionKey('m', new Date(2026, 10, 19, 0, 0))).toBe('m:2026-11-19');
  });
});

describe('activeSession — the shield resets at Fajr and Asr', () => {
  it('shows the morning shield from Fajr until Asr', () => {
    expect(active(at(19, 4, 51))).toMatchObject({ kind: 'm', key: 'm:2026-11-19', endsAt: 'asr' });
    expect(active(at(19, 12))).toMatchObject({ kind: 'm', key: 'm:2026-11-19' });
    expect(active(at(19, 14, 43))).toMatchObject({ kind: 'm', key: 'm:2026-11-19' });
  });

  it('switches to the evening shield exactly at Asr, as the azkar screen does', () => {
    const asr = timesOf(at(19, 12)).asr;
    expect(active(asr)).toMatchObject({ kind: 'e', key: 'e:2026-11-19', endsAt: 'fajr' });
    expect(active(new Date(asr.getTime() - 1))).toMatchObject({ kind: 'm' });
    expect(suggestedKind(asr, timesOf(asr))).toBe('e');
    expect(active(at(19, 17, 5))).toMatchObject({ kind: 'e', key: 'e:2026-11-19' });
    expect(active(at(19, 23, 30))).toMatchObject({ kind: 'e', key: 'e:2026-11-19' });
  });

  it('keeps the previous evening after midnight until Fajr', () => {
    expect(active(at(20, 0, 10))).toMatchObject({ kind: 'e', key: 'e:2026-11-19' });
    expect(active(at(20, 4, 49))).toMatchObject({ kind: 'e', key: 'e:2026-11-19' });
  });

  it('starts the new morning at the next Fajr', () => {
    const fajr20 = timesOf(at(20, 12)).fajr;
    expect(active(fajr20)).toMatchObject({ kind: 'm', key: 'm:2026-11-20' });
  });
});

describe('bucketForTap — azkar said before the prayer still count', () => {
  it('counts evening azkar said before Asr for the coming evening (already lit at Asr)', () => {
    const early = at(19, 13, 30);
    expect(tap('e', early)).toBe('e:2026-11-19');
    // At Asr the active shield is that same bucket.
    expect(active(timesOf(at(19, 12)).asr).key).toBe(tap('e', early));
  });

  it('counts morning azkar said after midnight for the coming morning (stays lit at Fajr)', () => {
    const lateNight = at(20, 3, 30);
    expect(tap('m', lateNight)).toBe('m:2026-11-20');
    const fajr20 = timesOf(at(20, 12)).fajr;
    expect(active(fajr20).key).toBe(tap('m', lateNight));
  });

  it('counts evening azkar said late at night for the evening still running', () => {
    expect(tap('e', at(20, 1, 0))).toBe('e:2026-11-19');
    expect(tap('e', at(19, 21, 0))).toBe('e:2026-11-19');
  });

  it('counts morning azkar during the day for today', () => {
    expect(tap('m', at(19, 6, 0))).toBe('m:2026-11-19');
    expect(tap('m', at(19, 16, 0))).toBe('m:2026-11-19');
  });

  it('does not carry yesterday\'s morning into today', () => {
    expect(tap('m', at(19, 10))).not.toBe(active(at(20, 10)).key);
  });
});

describe('suggestedKind', () => {
  it('suggests morning azkar between Fajr and Asr, evening otherwise', () => {
    expect(suggestedKind(at(19, 6), timesOf(at(19, 6)))).toBe('m');
    expect(suggestedKind(at(19, 14, 43), timesOf(at(19, 14)))).toBe('m');
    expect(suggestedKind(at(19, 14, 44), timesOf(at(19, 14)))).toBe('e');
    expect(suggestedKind(at(19, 22), timesOf(at(19, 22)))).toBe('e');
    expect(suggestedKind(at(20, 2), timesOf(at(20, 2)))).toBe('e');
  });
});

describe('recentKeys', () => {
  it('keeps tomorrow, today and the last days for both sessions', () => {
    const keys = recentKeys(at(19, 12), 3);
    expect(keys.has('m:2026-11-20')).toBe(true);
    expect(keys.has('e:2026-11-19')).toBe(true);
    expect(keys.has('e:2026-11-17')).toBe(true);
    expect(keys.has('m:2026-11-16')).toBe(false);
    expect(keys.size).toBe(8);
  });
});
