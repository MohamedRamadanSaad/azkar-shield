import { AZKAR } from '../../src/data/azkar';
import { GEM_OUTLINE, ICON_KEYS, ICON_NAMES, STAR_PATH, iconPath } from '../../src/data/icons';

describe('azkar data', () => {
  it('has the 32 azkar in the agreed order', () => {
    expect(AZKAR).toHaveLength(32);
    expect(AZKAR[0].title.m).toBe('أول سورة البقرة');
    expect(AZKAR[1].title.m).toBe('آية الكرسي');
    expect(AZKAR[2].title.m).toBe('خواتيم سورة البقرة');
    expect(AZKAR[30].title.m).toBe('التسبيح');
    expect(AZKAR[31].title.m).toBe('التهليل');
  });

  it('has unique ids', () => {
    expect(new Set(AZKAR.map((z) => z.id)).size).toBe(AZKAR.length);
  });

  it('uses the requested repeat counts', () => {
    const byTitle = Object.fromEntries(AZKAR.map((z) => [z.title.m, z.repeat]));
    expect(byTitle['سورة الإخلاص']).toBe(3);
    expect(byTitle['سورة الفلق']).toBe(3);
    expect(byTitle['سورة الناس']).toBe(3);
    expect(byTitle['حسبي الله']).toBe(7);
    expect(byTitle['كلمات الله التامات']).toBe(3);
    expect(byTitle['من غضبه وعقابه']).toBe(7);
    expect(byTitle['من كل شيطان وهامة']).toBe(7);
    expect(byTitle['اللهم بك أصبحنا']).toBe(3);
    expect(byTitle['سيد الاستغفار']).toBe(1);
    expect(byTitle['الإشهاد']).toBe(4);
    expect(byTitle['بسم الله']).toBe(3);
    expect(byTitle['الرضا']).toBe(3);
    expect(byTitle['الصلاة على النبي ﷺ']).toBe(10);
    expect(byTitle['التسبيح']).toBe(100);
    expect(byTitle['التهليل']).toBe(100);
    for (const z of AZKAR) expect(z.repeat).toBeGreaterThanOrEqual(1);
  });

  it('has non-empty texts and evening variants that really differ', () => {
    for (const z of AZKAR) {
      expect(z.text.m.trim().length).toBeGreaterThan(5);
      if (z.text.e !== undefined) {
        expect(z.text.e).not.toBe(z.text.m);
      }
    }
  });

  it('switches morning words to evening words in the variants', () => {
    const stripMarks = (s: string) => s.replace(/[ً-ْٰ]/g, '');
    const withEvening = AZKAR.filter((z) => z.text.e);
    expect(withEvening.map((z) => z.title.m)).toEqual([
      'أصبحنا وأصبح الملك لله',
      'اللهم بك أصبحنا',
      'الإشهاد',
      'شكر النعمة',
      'تمام النعمة والعافية والستر',
      'فطرة الإسلام',
      'خير هذا اليوم',
    ]);
    for (const z of withEvening) {
      expect(stripMarks(z.text.e!)).toMatch(/أمسيت|أمسى|أمسينا|الليلة/);
      expect(stripMarks(z.text.m)).toMatch(/أصبحت|أصبح|أصبحنا|اليوم/);
    }
  });

  it('starts the Quran items with the right verses', () => {
    expect(AZKAR[1].text.m.startsWith('اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ')).toBe(true);
    expect(AZKAR[2].text.m.startsWith('لِلَّهِ مَا فِي السَّمَاوَاتِ')).toBe(true);
    expect(AZKAR[2].text.m).toContain('﴿٢٨٦﴾');
  });
});

describe('reward icons, virtues and essentials', () => {
  it('gives every zikr a known reward icon', () => {
    for (const z of AZKAR) {
      expect(ICON_KEYS).toContain(z.icon);
      expect(iconPath(z.icon, 'm')).toMatch(/^M/);
      expect(iconPath(z.icon, 'e')).toMatch(/^M/);
    }
  });

  it('uses a distinct icon per reward; only Al-Falaq and An-Nas share one', () => {
    const counts = new Map<string, string[]>();
    for (const z of AZKAR) counts.set(z.icon, [...(counts.get(z.icon) ?? []), z.title.m]);
    const shared = [...counts.entries()].filter(([, titles]) => titles.length > 1);
    expect(shared).toEqual([['muawwidhat', ['سورة الفلق', 'سورة الناس']]]);
    expect(counts.size).toBe(31);
  });

  it('names every icon after its reward and uses every icon', () => {
    expect(ICON_KEYS).toHaveLength(31);
    const used = new Set(AZKAR.map((z) => z.icon));
    expect([...used].sort()).toEqual([...ICON_KEYS].sort());
    for (const k of ICON_KEYS) expect(ICON_NAMES[k].length).toBeGreaterThan(2);
  });

  it('matches icons to the narrated rewards', () => {
    const iconOf = (title: string) => AZKAR.find((z) => z.title.m === title)!.icon;
    expect(iconOf('سيد الاستغفار')).toBe('gate');
    expect(iconOf('الصلاة على النبي ﷺ')).toBe('dome');
    expect(iconOf('التسبيح')).toBe('waves');
    expect(iconOf('عدد خلقه')).toBe('scale');
    expect(iconOf('خواتيم سورة البقرة')).toBe('treasure');
    expect(iconOf('حسبي الله')).toBe('mountain');
  });

  it('marks exactly the 15 essential azkar with the sapphire', () => {
    expect(AZKAR.filter((z) => z.essential).map((z) => z.title.m)).toEqual([
      'أول سورة البقرة',
      'آية الكرسي',
      'خواتيم سورة البقرة',
      'سورة الإخلاص',
      'سورة الفلق',
      'سورة الناس',
      'حسبي الله',
      'بسم الله',
      'كلمات الله التامات',
      'من غضبه وعقابه',
      'من كل شيطان وهامة',
      'عدد خلقه',
      'الصلاة على النبي ﷺ',
      'التسبيح',
      'التهليل',
    ]);
  });

  it('documents the reward and its source for every zikr', () => {
    for (const z of AZKAR) {
      expect(z.virtue.text.length).toBeGreaterThan(15);
      expect(z.virtue.source.length).toBeGreaterThan(2);
    }
  });

  it('flags disputed chains instead of hiding them', () => {
    const sourceOf = (title: string) => AZKAR.find((z) => z.title.m === title)!.virtue.source;
    expect(sourceOf('الإشهاد')).toContain('ضعّفه الألباني');
    expect(sourceOf('شكر النعمة')).toContain('ضعّفه الألباني');
    expect(sourceOf('سيد الاستغفار')).toBe('البخاري');
    expect(sourceOf('التهليل')).toBe('متفق عليه');
  });

  it('switches the sunrise icon to a moonrise in the evening', () => {
    expect(iconPath('dawn', 'm')).not.toBe(iconPath('dawn', 'e'));
    expect(iconPath('gate', 'm')).toBe(iconPath('gate', 'e'));
  });

  it('exposes closed star and gem outlines', () => {
    expect(STAR_PATH.trim().endsWith('Z')).toBe(true);
    expect(GEM_OUTLINE.trim().endsWith('z')).toBe(true);
  });
});
