import { HISN } from '../../src/data/hisn';
import { cleanChapterIds, searchHisn, searchable, toggleFavorite } from '../../src/domain/hisn';
import { mergeSettings } from '../../src/domain/settings';

describe('حصن المسلم data', () => {
  it('has every chapter, numbered in order, each with adhkar, counts and references', () => {
    expect(HISN.length).toBe(133);
    HISN.forEach((c, i) => {
      expect(c.id).toBe(i + 1);
      expect(c.title.length).toBeGreaterThan(2);
      expect(c.items.length).toBeGreaterThan(0);
      for (const z of c.items) {
        expect(z.text.length).toBeGreaterThan(2);
        expect(Number.isInteger(z.count) && z.count >= 1).toBe(true);
        expect(z.ref.length).toBeGreaterThan(2);
      }
    });
    expect(HISN.reduce((n, c) => n + c.items.length, 0)).toBe(302);
  });

  it('carries the typo fixes against the printed book', () => {
    const words = HISN.flatMap((c) => c.items.flatMap((z) => z.text.split(/\s+/)));
    const shaddas = (w: string) => (w.match(/\u0651/g) ?? []).length;
    const bare = (w: string) => w.replace(/[\u064B-\u0652]/g, '');
    expect(words.filter((w) => bare(w).startsWith('النشور')).every((w) => shaddas(w) === 1)).toBe(true);
    expect(words.filter((w) => bare(w).startsWith('الحق')).every((w) => shaddas(w) === 1)).toBe(true);
  });
});

describe('searching حصن المسلم', () => {
  it('ignores diacritics and alef forms, and finds by title before text', () => {
    expect(searchable('أَذْكَارُ الصَّبَاحِ')).toBe('اذكار الصباح');
    const hits = searchHisn(HISN, 'دعاء الكرب');
    expect(hits[0].title).toContain('الكَرْبِ');
    const byText = searchHisn(HISN, 'حسبي الله');
    expect(byText.length).toBeGreaterThan(0);
    expect(searchHisn(HISN, '  ')).toBe(HISN);
    expect(searchHisn(HISN, '٣٦')[0].id).toBe(36);
  });
});

describe('favourites', () => {
  it('toggles and keeps only known chapters', () => {
    expect(toggleFavorite([3], 5)).toEqual([3, 5]);
    expect(toggleFavorite([3, 5], 3)).toEqual([5]);
    expect(cleanChapterIds([1, 1, 0, 999, 'x', 7], 133)).toEqual([1, 7]);
    const s = mergeSettings({ hisnFavorites: [2, 2, 500], hisnLast: 900 });
    expect(s.hisnFavorites).toEqual([2]);
    expect(s.hisnLast).toBeNull();
    expect(mergeSettings({}).hisnFavorites).toEqual([]);
  });
});
