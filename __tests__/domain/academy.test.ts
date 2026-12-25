/** «الأكاديميات» (Mohamed, 22 Dec): the phone, the request, the ayahs and the azkar's marks. */
import { SAHABA } from '../../src/data/sahaba';
import { ageOn, answered, ayahCount, azkarMark, birthOf, contestStage, COUNTRIES, dayState, EMPTY_FORM, flagOf, fullPhone, joinProblems, pageCount, phoneProblem, searchCountries, validRange, type JoinForm, type MyContest } from '../../src/domain/academy';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import type { SessionRecord } from '../../src/domain/stats';
import { azkarDays } from '../../src/ui/academy/daySync';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { academyText as A } from '../../src/i18n/academy';
import { restartAt } from '../../src/ui/navHistory';

describe('the countries', () => {
  it('are found by number, Arabic or Western, or by name', () => {
    expect(COUNTRIES).toHaveLength(215);
    expect(new Set(COUNTRIES.map((c) => c[0])).size).toBe(215);
    for (const q of ['٩٦٦', '966', '+966', '00966', 'السعوديه']) expect(searchCountries(q).map((c) => c[0])).toEqual(['SA']);
    expect(searchCountries('20')[0][0]).toBe('EG');
    expect(searchCountries('201001234567').map((c) => c[0])).toEqual(['EG']);
    expect(searchCountries('مصر')[0][0]).toBe('EG');
    expect(searchCountries('زززز')).toEqual([]);
    expect(searchCountries(' ')).toHaveLength(215);
    expect(flagOf('EG')).toBe('🇪🇬');
  });
});

describe('the phone', () => {
  it('drops the home zero and says what is wrong', () => {
    expect(fullPhone('20', '٠١٠٠ ١٢٣ ٤٥٦٧')).toBe('+201001234567');
    expect(fullPhone('39', '0612345678')).toBe('+390612345678');
    expect([phoneProblem('20', ''), phoneProblem('20', '0'), phoneProblem('20', '010012345'), phoneProblem('20', '01001234567'), phoneProblem('20', '010012345678')]).toEqual(['empty', 'empty', 'short', null, 'long']);
    expect([phoneProblem('966', '0501234567'), phoneProblem('1', '2025550123'), phoneProblem('1', '20')]).toEqual([null, null, 'short']);
  });
});

describe('the request', () => {
  const today = '2026-12-23';
  const good: JoinForm = { ...EMPTY_FORM, name: 'عبدالرحمن محمد علي', day: '١٠', month: '5', year: '2015', gender: 'm', grade: 'p6', teacher: 't1', guardian: 'محمد علي', guardianOk: true, juz: 0, sahabi: 'أبو بكر الصديق' };
  it('names every box still wrong', () => {
    expect(joinProblems(good, today, 1)).toEqual([]);
    expect(joinProblems(good, today, 2)).toEqual([]);
    expect(joinProblems(EMPTY_FORM, today, 1)).toEqual(['name', 'birth', 'gender', 'grade', 'teacher']);
    expect(joinProblems(EMPTY_FORM, today, 2)).toEqual(['juz', 'sahabi']);
    expect(joinProblems({ ...good, name: 'عبدالرحمن محمد' }, today, 1)).toEqual(['name']);
    expect(joinProblems({ ...good, name: 'أحمد ١٢ علي' }, today, 1)).toEqual(['name']);
    expect(joinProblems({ ...good, day: '31', month: '2' }, today, 1)).toEqual(['birth']);
    expect(joinProblems({ ...good, year: '2026' }, today, 1)).toEqual(['birth']);
    expect(joinProblems({ ...good, guardian: '', guardianOk: false }, today, 1)).toEqual(['guardian', 'guardianOk']);
  });
  it('asks no guardian of a grown man', () => {
    expect(joinProblems({ ...good, year: '1990', guardian: '', guardianOk: false }, today, 1)).toEqual([]);
    expect([birthOf(good), ageOn('2015-05-10', '2026-05-09'), ageOn('2015-05-10', '2026-05-10')]).toEqual(['2015-05-10', 10, 11]);
  });
});

describe('the ayahs', () => {
  it('count between two suras and refuse what is not there', () => {
    expect([ayahCount([45, 1], [45, 6]), ayahCount([113, 1], [114, 6]), pageCount([78, 1], [78, 40])]).toEqual([6, 11, 2]);
    expect([validRange([45, 1], [45, 37]), validRange([45, 1], [45, 38]), validRange([45, 6], [45, 1]), validRange([46, 1], [45, 1]), validRange([45, 0], [45, 1])]).toEqual([true, false, false, false, false]);
  });
});

describe("the day's azkar", () => {
  const day = new Date(2026, 10, 19);
  const times = computeDayTimes(day, DEFAULT_SETTINGS.location, DEFAULT_SETTINGS.offsets, DEFAULT_SETTINGS.method);
  const rec = (kind: 'm' | 'e', completedAt: number | null, startedAt: number | null, taps = 100): SessionRecord => ({ day: '2026-11-19', kind, done: 1, total: 1, essentialDone: 1, taps, completedAt, startedAt });
  const after = (d: Date, min: number) => d.getTime() + min * 60_000;
  it('are whole only in their time, and said rather than pressed through', () => {
    expect(azkarMark(undefined, times)).toBe(0);
    expect(azkarMark(rec('m', null, null, 0), times)).toBe(0);
    expect(azkarMark(rec('m', null, after(times.fajr, 5)), times)).toBe(1);
    expect(azkarMark(rec('m', after(times.fajr, 20), after(times.fajr, 5)), times)).toBe(2);
    expect(azkarMark(rec('m', after(times.sunrise, 1), after(times.fajr, 5)), times)).toBe(1);
    expect(azkarMark(rec('m', after(times.fajr, 6), after(times.fajr, 5)), times)).toBe(1);
    expect(azkarMark(rec('e', after(times.asr, 30), null), times)).toBe(2);
    expect(azkarMark(rec('e', after(times.maghrib, 1), after(times.asr, 1)), times)).toBe(1);
  });
  it('go to the academy with the tahlil of both places', () => {
    const data = { sessions: [rec('m', after(times.fajr, 20), after(times.fajr, 5))], extras: { '2026-11-19': 60 }, makeups: [] };
    expect(azkarDays(data, ['2026-11-18', '2026-11-19'], DEFAULT_SETTINGS, { '2026-11-19': 33 })).toEqual([
      { day: '2026-11-18', morning: 0, evening: 0, dhikr: 0, beads: 0 },
      { day: '2026-11-19', morning: 2, evening: 0, dhikr: 60, beads: 33 },
    ]);
  });
  it('counts the prayers answered', () => {
    expect([answered({}), answered({ fajr: 'm+', asr: 'h' }), answered({ excused: true })]).toEqual([0, 2, 0]);
  });
});

describe('a contest', () => {
  const contest: MyContest = { id: 'c', name: 'x', from: [78, 1], to: [114, 6], start: '2027-01-12', test: '2027-02-08', days: 27, weights: [70, 15, 15], jabr: 15, done: false, number: null, result: null };
  const result = { total: 858, quran: 610, azkar: 133, prayers: 115, jabr: 0, said: 48, of: 54, dhikr: 0 };
  it('is open, then his until the recitation, then waits for its result', () => {
    const his = { ...contest, number: 'RM-2026-1000' };
    expect(contestStage(contest, '2027-01-20')).toBe('open');
    expect(contestStage(his, '2027-02-08')).toBe('joined');
    expect(contestStage(his, '2027-02-09')).toBe('waiting');
    expect(contestStage({ ...his, done: true, result }, '2027-02-09')).toBe('result');
  });
  it('has a whole day only with both azkar and the five prayers, and an excused one is out of it', () => {
    const five = { fajr: 'm', dhuhr: 'h', asr: 'm', maghrib: 'm+', isha: 'h' } as const;
    expect(dayState({ morning: 2, evening: 2, prayers: five })).toBe('full');
    expect(dayState({ morning: 2, evening: 1, prayers: five })).toBe('part');
    expect(dayState({ morning: 0, evening: 0, prayers: { fajr: 'm' } })).toBe('part');
    expect(dayState({ morning: 0, evening: 0, prayers: {} })).toBe('none');
    expect(dayState({ morning: 2, evening: 2, prayers: { excused: true } })).toBe('off');
  });
});

describe('the companions', () => {
  it('each have a story of their own and its source', () => {
    expect(SAHABA).toHaveLength(60);
    expect(SAHABA.filter((x) => x.woman)).toHaveLength(15);
    expect(new Set(SAHABA.map((x) => x.name)).size).toBe(60);
    for (const x of SAHABA) expect([x.name, x.story.length > 60, x.source.length > 5, /[·A-Za-z]/.test(x.story + x.title + x.source + x.name)]).toEqual([x.name, true, true, false]);
  });
});

describe('the words', () => {
  it('count as Arabic counts', () => {
    expect([1, 2, 3, 10, 11, 100, 103].map((n) => A.years(n, String(n)))).toEqual(['سنة واحدة', 'سنتان', '3 سنوات', '10 سنوات', '11 سنة', '100 سنة', '103 سنوات']);
    expect(A.juz(0, '0')).toBe('لا يحفظ بعد');
    expect(A.error('no such word')).toBe(A.error('server'));
  });
});

describe('the end of a flow', () => {
  it('leaves none of its pages for back', () => {
    const drop = (r: string) => r.startsWith('a');
    expect(restartAt({ route: 'a3', history: ['home', 'a1', 'a2'] }, 'a0', drop)).toEqual({ route: 'a0', history: ['home'] });
    expect(restartAt({ route: 'a1', history: ['a0', 'mushaf'] }, 'a0', drop)).toEqual({ route: 'a0', history: ['a0', 'mushaf'] });
  });
});
