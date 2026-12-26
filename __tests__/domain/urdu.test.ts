/** The app in Urdu (Mohamed, 26 Dec): its own books, and Asr as most of its readers' mosques call it. */
import { HISN } from '../../src/data/hisn';
import { hisnBook, hisnTitle } from '../../src/data/hisnI18n';
import { HADITHS as UR } from '../../src/data/hadeethenc.ur';
import { RIYADH_UR } from '../../src/data/riyadhUr';
import { riyadhBookName, riyadhTitle } from '../../src/data/riyadhI18n';
import { RIYADH_TOC } from '../../src/data/riyadhToc';
import { AZKAR } from '../../src/data/azkar';
import { AZKAR_UR } from '../../src/data/azkarUr';
import { searchHisn } from '../../src/domain/hisn';
import { asrAfter, asrOf, computeDayTimes } from '../../src/domain/prayerTimes';
import { mergeSettings } from '../../src/domain/settings';
import { isRtl } from '../../src/domain/types';

/** Letters Urdu writes otherwise: a word with one of them was left in Arabic. */
const ARABIC_ONLY = /[\u0643\u064a]/;

describe('Urdu', () => {
  it('reads from right to left', () => expect([isRtl('ur'), isRtl('ar'), isRtl('en')]).toEqual([true, true, false]));

  it('has a meaning and a reference for every dhikr of Hisn al-Muslim', () => {
    const book = hisnBook('ur')!;
    for (const c of HISN) {
      expect([c.id, book[c.id].items.length]).toEqual([c.id, c.items.length]);
      expect(book[c.id].title).not.toMatch(/^[\s۔0-9]|[\ufb50-\ufdf9\ufdfb-\ufdfc\ufe70-\ufefc]/);
      for (const x of book[c.id].items) expect(x?.text.length ?? 0).toBeGreaterThan(2);
    }
    expect(hisnBook('en')).toBeNull();
    expect(hisnTitle(HISN[27], 'ur')).toBe('شام کے اذکار');
    expect(hisnTitle(HISN[27], 'fr')).toBe(HISN[27].title);
  });

  it('never says that Allah has offspring: al-Ikhlas is the mushaf translation, not the book’s misprint', () => {
    const all = Object.values(hisnBook('ur')!).flatMap((c) => c.items.map((x) => x?.text ?? ''));
    expect(all.filter((x) => /اس کی کوئی اولاد ہے/.test(x))).toEqual([]);
    expect(all.filter((x) => x.includes('نہ اس سے کوئی پیدا ہوا نہ')).length).toBe(4);
  });

  it('says evening in the evening', () => {
    const e = hisnBook('ur')![28].items;
    for (const i of [3, 6, 7, 15, 16]) expect([i, /شام|رات/.test(e[i]!.text), /صبح/.test(e[i]!.text)]).toEqual([i, true, false]);
  });

  it('finds a chapter by its Urdu words, typed with either yaa', () => {
    expect(searchHisn(HISN, 'سونے', hisnBook('ur')).map((c) => c.id)).toContain(29);
    expect(searchHisn(HISN, 'نيند', hisnBook('ur')).map((c) => c.id)).toContain(1);
  });

  it('has every morning and evening dhikr', () => {
    for (const z of AZKAR) {
      const u = AZKAR_UR[z.id];
      expect([z.id, !!u?.meaning, !!u?.title.e === !!z.title.e]).toEqual([z.id, true, true]);
      expect([z.id, !!u.virtue === !!z.virtue, !!u.notice === !!z.notice, !!u.proof === !!z.proof]).toEqual([z.id, true, true, true]);
    }
  });

  it('puts under a hadith of Riyad as-Salihin only one the encyclopedia has in Urdu', () => {
    const pairs = Object.entries(RIYADH_UR);
    expect(pairs.length).toBeGreaterThan(1000);
    for (const [n, id] of pairs) expect([n, !!UR[id]?.text]).toEqual([n, true]);
  });

  it('names every chapter and book of Riyad as-Salihin', () => {
    for (const e of RIYADH_TOC) {
      expect([e.p, ARABIC_ONLY.test(riyadhTitle(e, 'ur')), riyadhTitle(e, 'ur').length > 3]).toEqual([e.p, false, true]);
      if (e.k) expect(riyadhBookName(e.k, 'ur')).not.toBe(e.k);
    }
  });
});

describe('the school of Asr', () => {
  const lahore = { latitude: 31.5204, longitude: 74.3587 };
  const day = new Date(2026, 11, 26, 12);
  it('is later for the Hanafi school, and nothing else moves', () => {
    const a = computeDayTimes(day, lahore, {}, 'karachi');
    const b = computeDayTimes(day, lahore, {}, 'karachi', 'hanafi');
    expect(b.asr.getTime() - a.asr.getTime()).toBeGreaterThan(30 * 60000);
    expect([b.fajr, b.dhuhr, b.maghrib, b.isha]).toEqual([a.fajr, a.dhuhr, a.maghrib, a.isha]);
  });
  it('comes with the countries of Karachi’s method, and stays as saved', () => {
    // Refreshing the place keeps the choice; another country's method brings its own.
    expect([asrAfter({ method: 'karachi', asr: 'standard' }, 'karachi'), asrAfter({ method: 'karachi', asr: 'hanafi' }, 'ummalqura'), asrAfter({ method: 'ummalqura', asr: 'hanafi' })]).toEqual(['standard', 'standard', 'hanafi']);
    expect([asrOf('karachi'), asrOf('ummalqura'), asrOf('turkey')]).toEqual(['hanafi', 'standard', 'standard']);
    expect(mergeSettings({}).asr).toBe('standard');
    expect(mergeSettings({ method: 'karachi' }).asr).toBe('standard');
    expect(mergeSettings({ asr: 'hanafi' }).asr).toBe('hanafi');
  });
});
