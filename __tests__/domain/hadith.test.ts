import { HADEETHENC, HADITHS, HADITH_CATEGORIES } from '../../src/data/hadeethenc';
import { buildIndex, categoryPath, cleanHadithIds, gradeTone, searchHadiths, textParts, type Hadith } from '../../src/domain/hadith';
import { mergeSettings } from '../../src/domain/settings';

const h = (id: number, title: string, text: string, categories: number[], intro = ''): Hadith => ({
  id,
  title,
  intro,
  text,
  attribution: 'متفق عليه',
  grade: 'صحيح',
  explanation: '',
  hints: [],
  meanings: [],
  reference: '',
  categories,
});

describe('hadith index', () => {
  const cats = [
    { id: 5, parent: 0, title: 'الفضائل والآداب' },
    { id: 268, parent: 5, title: 'فقه الأدعية والأذكار' },
    { id: 301, parent: 268, title: 'أذكار الصباح والمساء' },
    { id: 7, parent: 0, title: 'السيرة والتاريخ' },
  ];
  const list = [h(30, 'ثالث', 'نص', [301]), h(10, 'أول', 'نص', [268]), h(20, 'ثان', 'نص', [301, 268])];
  const index = buildIndex(list, cats);

  it('gathers a topic with everything under it, each hadith once, in id order', () => {
    expect(index.inCategory(5).map((x) => x.id)).toEqual([10, 20, 30]);
    expect(index.inCategory(301).map((x) => x.id)).toEqual([20, 30]);
    expect(index.inCategory(7)).toEqual([]);
    expect(index.children.get(0)!.map((c) => c.id)).toEqual([5, 7]);
  });

  it('walks the path from the main topic down', () => {
    expect(categoryPath(index, 301).map((c) => c.title)).toEqual(['الفضائل والآداب', 'فقه الأدعية والأذكار', 'أذكار الصباح والمساء']);
    expect(categoryPath(index, 999)).toEqual([]);
  });
});

describe('search', () => {
  const list = [h(1, 'إنما الأعمال بالنيات', 'عَنْ عُمَرَ: «إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ»', []), h(2, 'حديث آخر', 'وَفِيهِ ذِكْرُ النِّيَّاتِ', [])];

  it('ignores diacritics, puts title matches first, and finds a hadith by its number', () => {
    expect(searchHadiths(list, 'النيات').map((x) => x.id)).toEqual([1, 2]);
    expect(searchHadiths(list, 'انما الاعمال').map((x) => x.id)).toEqual([1]);
    expect(searchHadiths(list, '2').map((x) => x.id)).toEqual([2]);
    expect(searchHadiths(list, '  ')).toBe(list);
  });
});

describe('textParts', () => {
  it('splits for display only: joining the parts gives the text back exactly', () => {
    const intro = 'عن أبي هريرة رضي الله عنه قال:';
    const text = `${intro} قال رسول الله صلى الله عليه وسلم: «الدِّينُ النَّصِيحَةُ» قُلْنَا: لِمَنْ؟ قال: «لِلَّهِ»`;
    const parts = textParts({ text, intro });
    expect(parts.map((p) => p.text).join('')).toBe(text);
    expect(parts[0]).toEqual({ text: intro, intro: true });
    expect(parts.filter((p) => p.quote).map((p) => p.text)).toEqual(['«الدِّينُ النَّصِيحَةُ»', '«لِلَّهِ»']);
  });

  it('keeps every hadith of the data whole', () => {
    for (const x of HADITHS) expect(textParts(x).map((p) => p.text).join('')).toBe(x.text);
  });
});

describe('grade and saved ids', () => {
  it('colours صحيح and حسن', () => {
    expect(gradeTone('صحيح')).toBe('sahih');
    expect(gradeTone('صحيح لغيره')).toBe('sahih');
    expect(gradeTone('حسن')).toBe('hasan');
    expect(gradeTone('')).toBe('other');
  });

  it('keeps saved hadith ids clean', () => {
    expect(cleanHadithIds([5, 5, '7', -1, 2.5, 9])).toEqual([5, 9]);
    expect(cleanHadithIds('x')).toEqual([]);
    const s = mergeSettings({ hadithFavorites: [3, 3, 'a'], hadithLast: 'nope' } as never);
    expect(s.hadithFavorites).toEqual([3]);
    expect(s.hadithLast).toBeNull();
  });
});

describe('the encyclopedia data', () => {
  it('names its source and version (the encyclopedia\'s terms)', () => {
    expect(HADEETHENC.source).toBe('HadeethEnc.com');
    // The app ships the encyclopedia's real data, never the development sample.
    expect(HADEETHENC.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(HADITHS.length).toBeGreaterThan(3000);
  });

  it('files every hadith only in known topics, and every topic under a known parent', () => {
    const ids = new Set(HADITH_CATEGORIES.map((c) => c.id));
    for (const c of HADITH_CATEGORIES) expect(c.parent === 0 || ids.has(c.parent)).toBe(true);
    for (const x of HADITHS) {
      expect(x.text.length).toBeGreaterThan(10);
      for (const c of x.categories) expect(ids.has(c)).toBe(true);
    }
  });
});
