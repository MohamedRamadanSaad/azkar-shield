import { SURAS } from '../../src/data/quranMeta';
import { ayahByNumber, ayahPlace, foldArabic, suraDivisions } from '../../src/domain/ayahPick';

const BAQARA = 1;
const g = (sura: number, aya: number) => SURAS[sura].start + aya - 1;

describe('where an ayah lies (Madinah mushaf)', () => {
  it('Ayat al-Kursi: juz 3, hizb 5, its first quarter, page 42', () => {
    expect(ayahPlace(g(BAQARA, 255))).toMatchObject({ sura: 1, aya: 255, juz: 3, hizb: 5, rub: 1, quarter: 17, page: 42 });
  });
  it('the first and last ayahs of the Quran', () => {
    expect(ayahPlace(0)).toMatchObject({ sura: 0, aya: 1, juz: 1, hizb: 1, rub: 1, page: 1 });
    expect(ayahPlace(6235)).toMatchObject({ sura: 113, aya: 6, juz: 30, hizb: 60, rub: 4, page: 604 });
  });
});

describe("a sura's ajza, ahzab and quarters", () => {
  it('al-Baqara runs through juz 1 to 3, hizb 1 to 5, twenty quarters, each from the ayah it starts at', () => {
    const d = suraDivisions(BAQARA);
    expect(d.map((j) => j.juz)).toEqual([1, 2, 3]);
    expect(d.map((j) => j.aya)).toEqual([1, 142, 253]);
    expect(d.flatMap((j) => j.hizbs.map((h) => h.hizb))).toEqual([1, 2, 3, 4, 5]);
    const rubs = d.flatMap((j) => j.hizbs.flatMap((h) => h.rubs));
    expect(rubs).toHaveLength(20);
    // The first quarter of the mushaf starts in al-Fatiha: in al-Baqara it counts from ayah 1.
    expect(rubs.slice(0, 5).map((r) => [r.aya, r.page])).toEqual([[1, 2], [26, 5], [44, 7], [60, 9], [75, 11]]);
    expect(rubs[16]).toMatchObject({ quarter: 17, rub: 1, aya: 253, page: 42 });
    expect(d[2].hizbs[0].rubs.map((r) => r.rub)).toEqual([1, 2, 3, 4]);
  });
  it('a short sura inside one quarter has one juz, one hizb and one quarter', () => {
    const d = suraDivisions(111);
    expect(d).toHaveLength(1);
    expect(d[0].hizbs).toHaveLength(1);
    expect(d[0].hizbs[0].rubs).toHaveLength(1);
    expect(d[0].hizbs[0].rubs[0].aya).toBe(1);
  });
  it('every quarter of the mushaf is listed across all suras', () => {
    const seen = new Set<number>();
    SURAS.forEach((_, i) => suraDivisions(i).forEach((j) => j.hizbs.forEach((h) => h.rubs.forEach((r) => seen.add(r.quarter)))));
    expect(seen.size).toBe(240);
  });
});

describe('finding an ayah', () => {
  it('by its number, in either digits, only within the sura', () => {
    expect(ayahByNumber(BAQARA, '255')).toBe(g(BAQARA, 255));
    expect(ayahByNumber(BAQARA, '٢٥٥')).toBe(g(BAQARA, 255));
    expect(ayahByNumber(BAQARA, '287')).toBeNull();
    expect(ayahByNumber(BAQARA, '0')).toBeNull();
    expect(ayahByNumber(BAQARA, 'الحي')).toBeNull();
  });
  it('by a word typed without marks, matching the King Fahd text with its marks', () => {
    const text = 'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلۡحَيُّ ٱلۡقَيُّومُۚ لَا تَأۡخُذُهُۥ سِنَةࣱ وَلَا نَوۡمࣱۚ';
    expect(foldArabic(text)).toContain(foldArabic('الحي القيوم'));
    expect(foldArabic(text)).toContain(foldArabic('لا إله إلا هو'));
    expect(foldArabic(text)).toContain(foldArabic('سنة ولا نوم'));
    // Written with a small alif in the mushaf, typed with a full one today.
    expect(foldArabic('ذَٰلِكَ ٱلۡكِتَٰبُ لَا رَيۡبَۛ فِيهِۛ')).toContain(foldArabic('ذلك الكتاب'));
    expect(foldArabic('وَيُقِيمُونَ ٱلصَّلَوٰةَ')).toContain(foldArabic('الصلاة'));
    expect(foldArabic('وَءَاتُواْ ٱلزَّكَوٰةَ')).toContain(foldArabic('الزكاة'));
  });
});
