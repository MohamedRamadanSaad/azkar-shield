import { cleanAyahNumber, DEFAULT_AYAH_NUMBER, NUMBER_INKS, NUMBER_SHAPES, numberColors, numberInk, SHAPE_LOOK, shapeOf } from '../../src/domain/ayahNumber';
import { cleanQuran, DEFAULT_QURAN } from '../../src/domain/quranSettings';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** A wash of `top` (#RRGGBBAA) over an opaque page. */
const over = (top: string, page: string) => {
  const a = parseInt(top.slice(7, 9), 16) / 255;
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(top.slice(i, i + 2), 16) * a + parseInt(page.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('')}`;
};

describe('«رقم الآية» (Mohamed, 26 Dec)', () => {
  it('offers three ready green shapes and tells each by its parts', () => {
    expect(NUMBER_SHAPES.map((k) => shapeOf(SHAPE_LOOK[k]))).toEqual([...NUMBER_SHAPES]);
    expect(shapeOf({ ring: 'green', fill: 'red', num: 'ink' })).toBe('filled');
    expect(shapeOf(DEFAULT_AYAH_NUMBER)).toBe('one');
  });

  it('keeps the black it always had until something is chosen, and reads back only what it knows', () => {
    expect(cleanQuran({}).ayahNumber).toEqual(DEFAULT_AYAH_NUMBER);
    expect(DEFAULT_QURAN.ayahNumber).toEqual({ ring: 'ink', fill: 'none', num: 'ink' });
    expect(cleanQuran({ ayahNumber: { ring: 'green', fill: 'red', num: 'gold' } }).ayahNumber).toEqual({ ring: 'green', fill: 'red', num: 'gold' });
    expect(cleanAyahNumber({ ring: 'pink', fill: 3 })).toEqual(DEFAULT_AYAH_NUMBER);
  });

  it('keeps every number readable on every fill, by day and by night', () => {
    for (const [night, ink, page] of [[false, '#1A1712', '#FBF6EA'], [false, '#1A1712', '#EDF3F9'], [true, '#ECE4D2', '#000000']] as const)
      for (const num of NUMBER_INKS)
        for (const fill of [...NUMBER_INKS, 'none'] as const) {
          const c = numberColors({ ring: num, fill, num }, night, ink);
          expect([night, num, fill, contrast(numberInk(num, night, ink), c.fill ? over(c.fill, page) : page) >= 3]).toEqual([night, num, fill, true]);
        }
  });
});
