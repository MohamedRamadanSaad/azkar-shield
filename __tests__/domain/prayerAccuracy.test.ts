/**
 * Prayer times checked against published timetables (28 Nov 2026), in each
 * city's own time zone. A minute either way is rounding between sources.
 * (Some sites add a couple of minutes of caution to every time; those are not used.)
 */
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { PLACES } from '../../src/data/places';
import { mergeSettings } from '../../src/domain/settings';
import type { CalcMethod, TimeId } from '../../src/domain/types';

const IDS: readonly TimeId[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/** Minutes after midnight of `d` in `tz`. */
function local(d: Date, tz: string): number {
  const [h, m] = d.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(':').map(Number);
  return h * 60 + m;
}
const hm = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};

/** The calendar day at noon in `tz`, as an instant (the app computes for the device's day). */
function noonIn(tz: string, y: number, mo: number, d: number): Date {
  const guess = new Date(Date.UTC(y, mo - 1, d, 12));
  return new Date(guess.getTime() - (local(guess, tz) - 12 * 60) * 60000);
}

interface Case {
  readonly name: string;
  readonly source: string;
  readonly tz: string;
  readonly at: readonly [number, number, number];
  readonly lat: number;
  readonly lon: number;
  readonly method: CalcMethod;
  readonly expect: Partial<Record<TimeId, string>>;
}

const CASES: readonly Case[] = [
  { name: 'Riyadh', source: 'halaltrip.com, Umm al-Qura', tz: 'Asia/Riyadh', at: [2026, 11, 28], lat: 24.6312, lon: 46.7135, method: 'ummalqura', expect: { fajr: '04:56', sunrise: '06:18', dhuhr: '11:41', asr: '14:43', maghrib: '17:04', isha: '18:34' } },
  { name: 'Cairo', source: 'halaltrip.com, Egyptian General Authority of Survey', tz: 'Africa/Cairo', at: [2026, 11, 18], lat: 30.0444, lon: 31.2357, method: 'egyptian', expect: { fajr: '04:52', sunrise: '06:22', dhuhr: '11:40', asr: '14:37', maghrib: '16:58', isha: '18:18' } },
  { name: 'Cairo', source: 'Akhbar el-Yom (Egyptian survey times)', tz: 'Africa/Cairo', at: [2026, 11, 3], lat: 30.0444, lon: 31.2357, method: 'egyptian', expect: { fajr: '04:42' } },
  { name: 'Cairo (first day of winter time)', source: 'Cairo24, Egyptian survey authority', tz: 'Africa/Cairo', at: [2026, 10, 30], lat: 30.0444, lon: 31.2357, method: 'egyptian', expect: { fajr: '04:39' } },
  { name: 'Paris', source: 'bladi.net, France 1, 12°', tz: 'Europe/Paris', at: [2026, 10, 6], lat: 48.8534, lon: 2.3488, method: 'france12', expect: { fajr: '06:49', dhuhr: '13:39', asr: '16:42', maghrib: '19:19', isha: '20:27' } },
  { name: 'Paris', source: 'calendriersolaire.com, MWL', tz: 'Europe/Paris', at: [2026, 10, 29], lat: 48.8566, lon: 2.3522, method: 'mwl', expect: { fajr: '05:46', sunrise: '07:33', dhuhr: '12:35', asr: '15:08', maghrib: '17:35', isha: '19:16' } },
  { name: 'Paris', source: 'calendriersolaire.com, France 1, 12°', tz: 'Europe/Paris', at: [2026, 10, 29], lat: 48.8566, lon: 2.3522, method: 'france12', expect: { fajr: '06:23', isha: '18:45' } },
  { name: 'Paris', source: 'calendriersolaire.com, ISNA 15°', tz: 'Europe/Paris', at: [2026, 10, 29], lat: 48.8566, lon: 2.3522, method: 'isna', expect: { fajr: '06:04', isha: '19:04' } },
  { name: 'Paris', source: 'calendriersolaire.com, Karachi 18°', tz: 'Europe/Paris', at: [2026, 10, 29], lat: 48.8566, lon: 2.3522, method: 'karachi', expect: { fajr: '05:46', isha: '19:22' } },
  { name: 'Lisbon', source: 'Comunidade Islâmica de Lisboa timetable', tz: 'Europe/Lisbon', at: [2027, 1, 1], lat: 38.7223, lon: -9.1393, method: 'portugal', expect: { fajr: '06:20', sunrise: '07:54', dhuhr: '12:46', asr: '15:08', maghrib: '17:29', isha: '18:46' } },
  { name: 'Lisbon', source: 'Comunidade Islâmica de Lisboa timetable', tz: 'Europe/Lisbon', at: [2026, 8, 31], lat: 38.7223, lon: -9.1393, method: 'portugal', expect: { fajr: '05:33', sunrise: '07:04', dhuhr: '13:42', asr: '17:17', maghrib: '20:12', isha: '21:29' } },
  { name: 'Lisbon', source: 'Comunidade Islâmica de Lisboa timetable', tz: 'Europe/Lisbon', at: [2026, 10, 31], lat: 38.7223, lon: -9.1393, method: 'portugal', expect: { fajr: '05:34', sunrise: '07:02', dhuhr: '12:26', asr: '15:14', maghrib: '17:41', isha: '18:58' } },
  // In June the sun never reaches 18° below Berlin's horizon: Fajr and Isha meet at the middle of the night.
  { name: 'Berlin (midsummer)', source: 'pray.zone, MWL', tz: 'Europe/Berlin', at: [2026, 6, 21], lat: 52.52, lon: 13.405, method: 'mwl', expect: { fajr: '01:08', sunrise: '04:42', dhuhr: '13:09', asr: '17:33', maghrib: '21:33', isha: '01:08' } },
];

describe('prayer times match published timetables', () => {
  it.each(CASES)('$name $at ($source)', ({ tz, at, lat, lon, method, expect: want }) => {
    const times = computeDayTimes(noonIn(tz, ...at), { latitude: lat, longitude: lon }, {}, method);
    for (const id of IDS) {
      const w = want[id];
      if (!w) continue;
      const diff = Math.abs(((local(times[id], tz) - hm(w) + 720 + 1440) % 1440) - 720);
      if (diff > 1) throw new Error(`${id}: got ${local(times[id], tz)} min, want ${w}`);
    }
  });
});

describe('Umm al-Qura in Ramadan', () => {
  it('puts Isha two hours after Maghrib in Ramadan, an hour and a half otherwise', () => {
    const riyadh = { latitude: 24.6312, longitude: 46.7135 };
    const gap = (d: Date) => {
      const t = computeDayTimes(d, riyadh, {}, 'ummalqura');
      return Math.round((t.isha.getTime() - t.maghrib.getTime()) / 60000);
    };
    expect(gap(new Date(2027, 1, 20, 12))).toBe(120); // 13 Ramadan 1448
    expect(gap(new Date(2027, 2, 20, 12))).toBe(90); // Shawwal
  });
});

describe('every listed place', () => {
  it('has all six times, in order, every month of the year', () => {
    for (const p of PLACES) {
      for (let m = 0; m < 12; m++) {
        const t = computeDayTimes(new Date(2026, m, 15, 12), p, {}, p.method);
        const ms = IDS.map((id) => t[id].getTime());
        if (ms.some((x) => Number.isNaN(x))) throw new Error(`${p.id} month ${m + 1}: missing time`);
        // Fajr < sunrise < dhuhr < asr < maghrib, and Isha after Maghrib (it may pass midnight in summer up north).
        for (let i = 1; i < 5; i++) if (!(ms[i] > ms[i - 1])) throw new Error(`${p.id} month ${m + 1}: ${IDS[i]} not after ${IDS[i - 1]}`);
        if (!(ms[5] > ms[4])) throw new Error(`${p.id} month ${m + 1}: isha not after maghrib`);
      }
    }
  });
});

describe('stored method', () => {
  it('keeps any offered method and falls back to Umm al-Qura for an unknown one', () => {
    expect(mergeSettings({ method: 'turkey' }).method).toBe('turkey');
    expect(mergeSettings({ method: 'france15' }).method).toBe('france15');
    // Ids from 1.0.41 carry over to the renamed methods.
    expect(mergeSettings({ method: 'uoif' }).method).toBe('france12');
    expect(mergeSettings({ method: 'paris18' }).method).toBe('france18');
    expect(mergeSettings({ method: 'bogus' }).method).toBe('ummalqura');
  });
});
