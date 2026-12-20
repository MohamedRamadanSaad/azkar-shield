import { AZKAR } from '../../src/data/azkar';
import { HISN } from '../../src/data/hisn';
import { DEFAULT_HIDDEN, LEGACY_HIDDEN } from '../../src/domain/azkarCounts';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { GEM_OUTLINE, ICON_KEYS, ICON_NAMES, STAR_PATH, iconPath } from '../../src/data/icons';

describe('azkar data', () => {
  it('has the 32 azkar in the agreed order, and the opening line (z00, 20 Dec) stored last', () => {
    expect(AZKAR).toHaveLength(33);
    expect(AZKAR[32].id).toBe('z00');
    expect(AZKAR[32].text.m).toBe('الْحَمْدُ لِلَّهِ وَحْدَهُ، وَالصَّلَاةُ وَالسَّلَامُ عَلَى مَنْ لَا نَبِيَّ بَعْدَهُ.');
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
    // No number is narrated for these two (Islamic review, 20 Dec): 1 by default, the user may change it.
    expect(byTitle['من غضبه وعقابه']).toBe(1);
    expect(byTitle['من كل شيطان وهامة']).toBe(1);
    expect(byTitle['اللهم بك أصبحنا']).toBe(1); // حصن المسلم: مرة واحدة
    expect(byTitle['سيد الاستغفار']).toBe(1);
    expect(byTitle['الإشهاد']).toBe(4);
    expect(byTitle['بسم الله']).toBe(3);
    expect(byTitle['الرضا']).toBe(3);
    expect(byTitle['الصلاة على النبي ﷺ']).toBe(10);
    expect(byTitle['التسبيح']).toBe(100);
    expect(byTitle['التهليل']).toBe(100);
    for (const z of AZKAR) expect(z.repeat).toBeGreaterThanOrEqual(1);
  });

  // Mohamed, 5 Dec: the default count of every dhikr that حصن المسلم lists in
  // its morning and evening chapters is the count printed there (the user's
  // order is kept); the azkar the book does not list start switched off.
  it('takes its default counts from حصن المسلم and hides what the book does not list', () => {
    const morning = HISN.find((c) => c.id === 27)!;
    const evening = HISN.find((c) => c.id === 28)!;
    const hisnCount = (text: string) => [...morning.items, ...evening.items].find((it) => it.text.startsWith(text))?.count;
    const byId = Object.fromEntries(AZKAR.map((z) => [z.id, z.repeat]));
    expect(hisnCount('أَصْبَحْنَا وَأَصْبَحَ المُلْكُ لِلَّهِ، وَالحَمْدُ')).toBe(byId.z07);
    expect(hisnCount('اللَّهُمَّ بِكَ أَصْبَحْنَا')).toBe(byId.z08);
    expect(hisnCount('اللَّهُمَّ إِنِّي أَصْبَحْتُ أُشْهِدُكَ')).toBe(byId.z10);
    expect(hisnCount('اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ')).toBe(byId.z11);
    expect(hisnCount('اللَّهُمَّ عَافِنِي فِي بَدَنِي')).toBe(byId.z15);
    expect(hisnCount('يَا حَيُّ يَا قَيُّومُ')).toBe(byId.z21);
    expect(hisnCount('أَصْبَحْنَا عَلَى فِطْرَةِ الإِسْلَامِ')).toBe(byId.z22);
    expect(hisnCount('اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا')).toBe(byId.z27);
    expect(hisnCount('سُبْحَانَ اللَّهِ وَبِحَمْدِهِ عَدَدَ خَلْقِهِ')).toBe(byId.z29);
    expect(hisnCount('حَسْبِيَ اللَّهُ')).toBe(byId.z16);
    expect(hisnCount('بِسْمِ اللَّهِ الذِي لَا يَضُرُّ')).toBe(byId.z19);
    expect(hisnCount('رَضِيتُ بِاللَّهِ')).toBe(byId.z24);
    expect(hisnCount('أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ')).toBe(byId.z29);
    expect(hisnCount('اللَّهُمَّ صَلِّ وَسَلِّمْ')).toBe(byId.z30);
    expect(hisnCount('سُبْحَانَ اللَّهِ وَبِحَمْدِهِ')).toBe(byId.z31);
    // 20 Dec (Mohamed): خواتيم البقرة، من غضبه وعقابه، من كل شيطان وهامة are on for a new install.
    expect(DEFAULT_HIDDEN).toEqual(['z01', 'z12', 'z13', 'z14', 'z28']);
    expect(LEGACY_HIDDEN).toEqual(['z01', 'z03', 'z12', 'z13', 'z14', 'z25', 'z26', 'z28']);
    expect(DEFAULT_SETTINGS.hidden).toEqual(DEFAULT_HIDDEN);
    expect(mergeSettings(undefined).hidden).toEqual(DEFAULT_HIDDEN);
    // Settings saved before 5 Dec (no `hidden`) keep the default of that time; an explicit list is kept as is.
    const { hidden: _h, ...legacy } = DEFAULT_SETTINGS;
    expect(mergeSettings(legacy).hidden).toEqual(LEGACY_HIDDEN);
    expect(mergeSettings({ ...DEFAULT_SETTINGS, hidden: LEGACY_HIDDEN }).hidden).toEqual(LEGACY_HIDDEN);
    expect(mergeSettings({ ...DEFAULT_SETTINGS, hidden: [] }).hidden).toEqual([]);
    // 33 azkar with the opening line; 28 show by default for a new install.
    expect(AZKAR.filter((z) => !DEFAULT_HIDDEN.includes(z.id))).toHaveLength(28);
    for (const id of ['z03', 'z16', 'z25', 'z26', 'z00']) expect(DEFAULT_HIDDEN).not.toContain(id);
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
    expect(counts.size).toBe(32);
  });

  it('names every icon after its reward and uses every icon', () => {
    expect(ICON_KEYS).toHaveLength(32);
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

  it('marks exactly the 13 essential azkar with the sapphire', () => {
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
      'عدد خلقه',
      'الصلاة على النبي ﷺ',
      'التسبيح',
      'التهليل',
    ]);
  });

  it('documents the reward and its source for every zikr but the opening line', () => {
    for (const z of AZKAR) {
      if (z.id === 'z00') {
        // The opening carries no narrated reward or count: nothing is attributed to it.
        expect(z.virtue).toBeUndefined();
        expect(z.hisn).toBeUndefined();
        expect(z.repeat).toBe(1);
        continue;
      }
      expect(z.virtue!.text.length).toBeGreaterThan(15);
      expect(z.virtue!.source.length).toBeGreaterThan(2);
    }
  });

  it('flags disputed chains instead of hiding them', () => {
    const sourceOf = (title: string) => AZKAR.find((z) => z.title.m === title)!.virtue!.source;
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
