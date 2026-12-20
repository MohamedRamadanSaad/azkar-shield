/**
 * Characterization tests written before the clean-code moves (20 Dec 2026):
 * they pin today's behaviour so the refactors that follow cannot change it.
 */
import { SURAS } from '../../src/data/quranMeta';
import { refOf, TOTAL_AYAHS } from '../../src/domain/wird';
import { dayLook, statValue, ZERO } from '../../src/ui/screens/StatsScreen';
import { tokensFor } from '../../src/ui/theme';
import { parseTarget } from '../../src/ui/screens/MisbahaScreen';
import { ayahByNumber } from '../../src/domain/ayahPick';
import { toNumber } from '../../src/domain/suraFind';
import { searchable } from '../../src/domain/hisn';
import { inLangDigits } from '../../src/i18n/format';
import { toArabicDigits, toWesternDigits, toWesternDigitsAny } from '../../src/domain/arabic';

/** The linear search talib used before it moved to wird's refOf (kept here as the reference). */
function suraAyaOf(g: number): { sura: number; aya: number } {
  let i = SURAS.length - 1;
  while (i > 0 && SURAS[i].start > g) i--;
  return { sura: i + 1, aya: g - SURAS[i].start + 1 };
}

describe('wird refOf gives the same sura and ayah as talib\'s old linear search', () => {
  it('for every ayah of the Quran', () => {
    for (let g = 0; g < TOTAL_AYAHS; g++) {
      const a = suraAyaOf(g);
      const b = refOf(g);
      if (a.sura !== b.sura || a.aya !== b.aya) throw new Error(`g=${g}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
    }
    expect(refOf(SURAS[113].start)).toMatchObject({ sura: 114, aya: 1 });
  });
});

describe('stats look', () => {
  it('statValue shows a dash for zero', () => {
    expect(statValue(0, String)).toBe(ZERO);
    expect(statValue(7, (n) => `<${n}>`)).toBe('<7>');
  });
  it('dayLook is stable for every fill, day kind and mode', () => {
    const out: Record<string, unknown> = {};
    for (const mode of ['light', 'dark'] as const) {
      const c = tokensFor('emerald', mode);
      for (const fill of ['none', 'morning', 'evening', 'full'] as const)
        for (const today of [false, true])
          for (const future of [false, true]) out[`${mode}/${fill}/${today}/${future}`] = dayLook(fill, { today, future }, c);
    }
    expect(out).toMatchSnapshot();
  });
});

describe('typed digits (Western and Arabic-Indic) are read the same everywhere', () => {
  it('misbaha target', () => {
    expect(parseTarget('٣٣')).toBe(33);
    expect(parseTarget('33')).toBe(33);
    expect(parseTarget(' ١٠٠ ')).toBe(100);
    expect(parseTarget('abc')).toBeNull();
  });
  it('ayah by number', () => {
    expect(ayahByNumber(1, '٢٥٥')).toBe(ayahByNumber(1, '255'));
    expect(ayahByNumber(1, '٢٥٥')).toBe(SURAS[1].start + 254);
    expect(ayahByNumber(0, '٨')).toBeNull();
  });
  it('sura number', () => {
    expect(toNumber('١١٤')).toBe(114);
    expect(toNumber('18')).toBe(18);
    expect(toNumber('١٨ب')).toBeNull();
  });
  it('hisn search', () => {
    expect(searchable('الحديث ٣٢')).toBe(searchable('الحديث 32'));
  });
  it('the shared helpers', () => {
    expect(toWesternDigits('صفحة ٠١٢٣٤٥٦٧٨٩ و12')).toBe('صفحة 0123456789 و12');
    expect(toArabicDigits(toWesternDigits('٢٥٥'))).toBe('٢٥٥');
    // Persian digits only where asked for (a typed count).
    expect(toWesternDigits('۳۳')).toBe('۳۳');
    expect(toWesternDigitsAny('۳۳ و٣٣ و33')).toBe('33 و33 و33');
  });
  it('typed count in the language digits', () => {
    expect(inLangDigits('٣a4', (n) => `[${n}]`)).toBe('[34]');
    expect(inLangDigits('', String)).toBe('');
  });
});
