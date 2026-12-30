/** «وصول سريع», «أذكار النوم» and «ذكر من الحصن» (Mohamed, 30 Dec). */
import { HISN } from '../../src/data/hisn';
import { BEADS_AZKAR, findBeads } from '../../src/domain/beads';
import { DEFAULT_MISBAHA, misbahaReducer, sanitizeMisbaha } from '../../src/domain/misbaha';
import { cleanQuick, flipQuick, MAX_QUICK, QUICK_SECTIONS, targetOf } from '../../src/domain/quick';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { needsReplan } from '../../src/domain/settingsImpact';
import { nextSleep, nightOf, SLEEP_AZKAR, sleepOf } from '../../src/domain/sleepAzkar';
import { QUICK_TEXT } from '../../src/i18n/quick';
import { quickRoute } from '../../src/ui/routes';

describe('the shortcuts', () => {
  it('keeps what it knows, once each, and nothing else', () => {
    expect(cleanQuick(null)).toEqual([]);
    expect(cleanQuick([{ k: 'sleep' }, { k: 'sleep' }, { k: 'hisn:26' }, { k: 'hisn:999' }, { k: 'hisn:29' }, { k: 'sura:18' }, { k: 'sura:115' }, { k: 'book:12', t: 'كتاب' }, { k: 'place:12:7' }, { k: 'place:12' }, { k: 'section:qibla' }, { k: 'section:nothing' }, 'x', { k: 3 }])).toEqual([
      { k: 'sleep' }, { k: 'hisn:26' }, { k: 'sura:18' }, { k: 'book:12', t: 'كتاب' }, { k: 'place:12:7' }, { k: 'section:qibla' },
    ]);
    expect(mergeSettings({ quick: [{ k: 'last' }, { k: 'no' }] }).quick).toEqual([{ k: 'last' }]);
    expect(mergeSettings({}).quick).toEqual([]);
  });
  it('adds at the end, takes away, and stops at its most', () => {
    const one = flipQuick([], { k: 'sleep' });
    expect(flipQuick(one, { k: 'last' })).toEqual([{ k: 'sleep' }, { k: 'last' }]);
    expect(flipQuick(one, { k: 'sleep' })).toEqual([]);
    const full = Array.from({ length: MAX_QUICK }, (_, i) => ({ k: `sura:${i + 1}` }));
    expect(flipQuick(full, { k: 'sleep' })).toBe(full);
  });
  it('plans no alert again when they change', () => expect(needsReplan(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, quick: [{ k: 'sleep' }] })).toBe(false));
  it('opens what each says', () => {
    const s = { ...DEFAULT_SETTINGS, library: { ...DEFAULT_SETTINGS.library, kept: { 12: 1, 13: 1 }, at: { 12: 9 }, pos: { 12: 4 }, marks: { 12: [{ id: 7, at: 3, b: 2, note: '' }] } } };
    const home = { name: 'home' };
    const book = { name: 'libraryBook', id: 12, back: home };
    const to = (k: string) => quickRoute({ k }, s);
    expect(to('sleep')).toEqual({ name: 'sleep' });
    expect(to('hisn:26')).toEqual({ name: 'hisnChapter', id: 26 });
    expect(to('sura:18')).toEqual({ name: 'mushaf', at: 2140, back: home });
    expect(to('last')).toEqual({ name: 'mushaf', page: s.quran.page, back: home });
    expect(to('book:12')).toEqual({ name: 'libraryRead', id: 12, at: 9, block: 4, back: book });
    expect(to('place:12:7')).toEqual({ name: 'libraryRead', id: 12, at: 3, block: 2, y: undefined, back: book });
    // A mark rubbed out opens the book where he stopped; a book not on the phone, or never read, its own page.
    expect(to('place:12:8')).toEqual({ name: 'libraryRead', id: 12, at: 9, block: 4, back: book });
    expect(to('book:13')).toEqual({ ...book, id: 13 });
    expect(to('book:14')).toEqual({ ...book, id: 14 });
    expect(to('section:evening')).toEqual({ name: 'azkar', kind: 'e' });
    for (const id of QUICK_SECTIONS) expect(to(`section:${id}`)).not.toBeNull();
    expect(targetOf('')).toBeNull();
  });
  it('has its words in every language, with no mid-dot in Arabic or Urdu', () => {
    for (const w of Object.values(QUICK_TEXT)) for (const v of Object.values(w)) if (typeof v === 'string') expect(v.trim()).not.toBe('');
    expect(JSON.stringify([QUICK_TEXT.ar, QUICK_TEXT.ur])).not.toContain('·');
  });
});

describe('the sleep azkar', () => {
  it('are the book’s own chapter, word for word', () => {
    expect(SLEEP_AZKAR).toBe(HISN[28].items);
    expect(SLEEP_AZKAR).toHaveLength(15);
  });
  it('are one night’s from noon to noon', () => {
    expect(nightOf(new Date(2026, 11, 30, 23, 50))).toBe(nightOf(new Date(2026, 11, 31, 2, 10)));
    expect(nightOf(new Date(2026, 11, 31, 11, 59))).toBe('2026-12-30');
    expect(nightOf(new Date(2026, 11, 31, 12, 1))).toBe('2026-12-31');
  });
  it('go on from where he stopped that night, and begin again the next', () => {
    const night = new Date(2026, 11, 30, 23, 0);
    const kept = { night: '2026-12-30', counts: [3, 1, 99, 'x'] };
    expect(sleepOf(kept, night).counts.slice(0, 5)).toEqual([3, 1, 1, 0, 0]);
    expect(nextSleep(sleepOf(kept, night).counts)).toBe(3);
    expect(sleepOf(kept, new Date(2026, 11, 31, 23, 0)).counts.every((n) => n === 0)).toBe(true);
    expect(sleepOf('junk', night).counts).toHaveLength(15);
    expect(nextSleep(SLEEP_AZKAR.map((z) => z.count))).toBe(14);
  });
});

describe('a dhikr of the book on the misbaha', () => {
  it('offers those said more than once, each once, in the book’s words', () => {
    const texts = new Set(HISN.flatMap((c) => c.items.map((z) => z.text)));
    expect(BEADS_AZKAR.length).toBeGreaterThan(12);
    expect(BEADS_AZKAR.every((d) => d.count > 1 && texts.has(d.text))).toBe(true);
    expect(BEADS_AZKAR.some((d) => d.text.startsWith('يَجْمَعُ') || d.chapter.id === 17)).toBe(false);
    expect(BEADS_AZKAR.filter((d) => d.count === 100).length).toBeGreaterThanOrEqual(3);
  });
  it('looks in the whole book', () => {
    expect(findBeads('الاستخارة').length).toBeGreaterThan(0);
    expect(findBeads('سبحان الله')[0].count).toBeGreaterThan(1);
    expect(findBeads('زقزقة')).toEqual([]);
  });
  it('chooses the one already there, or adds it whole with the book’s count', () => {
    const there = misbahaReducer(DEFAULT_MISBAHA, { type: 'bring', id: 'n', text: 'سُبْحَانَ اللَّهِ', target: 33 });
    expect(there.items).toHaveLength(8);
    expect(there.items[there.active].id).toBe('t5');
    const long = SLEEP_AZKAR[10].text;
    expect(long.length).toBeGreaterThan(400);
    const added = misbahaReducer(DEFAULT_MISBAHA, { type: 'bring', id: 'n', text: long, target: 1 });
    expect(added.items[added.active]).toMatchObject({ id: 'n', text: long, target: 1, count: 0 });
    expect(sanitizeMisbaha(JSON.parse(JSON.stringify(added))).items[8].text).toBe(long);
  });
});
