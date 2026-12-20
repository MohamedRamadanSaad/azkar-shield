import { AZKAR } from '../../src/data/azkar';
import { AZKAR_EN } from '../../src/data/azkarEn';
import { PLACES, locationLabel, searchPlaces } from '../../src/data/places';
import { ERA, fmt } from '../../src/i18n/format';
import { REWARD_NAMES, STRINGS } from '../../src/i18n/strings';
import { THEMES } from '../../src/ui/themes';

/** Every string value (and function output with sample args) in a strings object. */
function allText(obj: unknown): string[] {
  if (typeof obj === 'string') return [obj];
  if (typeof obj === 'function') return [String((obj as (...a: unknown[]) => unknown)(3, 5, 7))];
  if (obj && typeof obj === 'object') return Object.values(obj).flatMap(allText);
  return [];
}

describe('formatters', () => {
  const ar = fmt('ar');
  const en = fmt('en');
  const base = new Date(2026, 10, 23, 6, 0).getTime();

  it('floors the countdown so words agree with the h:mm:ss clock', () => {
    const target = base + (5 * 3600 + 18 * 60 + 54) * 1000;
    expect(ar.countdownClock(base, target)).toBe('٥:١٨:٥٤');
    expect(ar.countdown(base, target)).toBe('بعد ٥ ساعات و١٨ دقيقة');
    expect(en.countdownClock(base, target)).toBe('5:18:54');
    expect(en.countdown(base, target)).toBe('in 5 h 18 min');
    expect(ar.countdown(base, base + 30000)).toBe('بعد أقل من دقيقة');
    expect(ar.countdown(base, base)).toBe('الآن');
  });

  it('formats clocks, dates and counts per language', () => {
    const d = new Date(2026, 10, 23, 14, 43);
    expect(ar.clock(d)).toBe('٢:٤٣ م');
    expect(en.clock(d)).toBe('2:43 PM');
    expect(ar.gregorian(d)).toBe('الاثنين، ٢٣ نوفمبر');
    expect(en.gregorian(d)).toBe('Monday, 23 November');
    expect(ar.hijri(d)).toBe('١٣ جمادى الآخرة ١٤٤٨ هـ');
    expect(en.hijri(d)).toBe('13 Jumada al-Akhirah 1448 AH');
    expect(ar.gregorianFull(d)).toBe('٢٣ نوفمبر ٢٠٢٦ م');
    expect(ar.times(3)).toBe('٣ مرات');
    expect(en.times(1)).toBe('once');
    expect(ar.days(2)).toBe('يومين');
    expect(ar.percent(25)).toBe('٢٥٪');
    expect(ERA.ar).toEqual({ hijri: 'هـ', greg: 'م' });
  });
});

describe('strings', () => {
  it('Arabic never uses « · » as a separator (it reads like the digit zero)', () => {
    for (const s of allText(STRINGS.ar)) expect(s).not.toContain('·');
  });

  it('English has the same keys and no Arabic letters except Islamic terms that stay Arabic', () => {
    const keys = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(STRINGS.en).sort()).toEqual(keys(STRINGS.ar).sort());
    for (const s of allText(STRINGS.en)) expect(s.replace(/عربي|ﷺ/g, '')).not.toMatch(/[؀-ۿ]/);
  });

  it('the app is called «درع المسلم» / Muslim Shield', () => {
    expect(STRINGS.ar.appName).toBe('درع المسلم');
    expect(STRINGS.en.appName).toBe('Muslim Shield');
  });

  it('every dhikr has English title, meaning, reward and source; every reward has both names', () => {
    for (const z of AZKAR) {
      const e = AZKAR_EN[z.id];
      expect(e).toBeDefined();
      expect(e.title.m.length).toBeGreaterThan(3);
      expect(e.meaning.length).toBeGreaterThan(10);
      // The opening line (z00) has no narrated reward to translate.
      if (z.virtue) {
        expect(e.virtue.length).toBeGreaterThan(10);
        expect(e.source.length).toBeGreaterThan(3);
      } else expect(e.virtue + e.source).toBe('');
      if (z.title.e) expect(e.title.e).toBeDefined();
      expect(REWARD_NAMES.ar[z.icon]).toBeTruthy();
      expect(REWARD_NAMES.en[z.icon]).toMatch(/^[A-Z]/);
    }
  });
});

describe('places in both languages', () => {
  it('every place has an English name and search works in both languages', () => {
    for (const p of PLACES) expect(p.nameEn).toMatch(/^\p{Lu}/u);
    expect(searchPlaces('ishbil').map((p) => p.id)).toContain('ry-ishbiliyah');
    expect(searchPlaces('JEDDAH').map((p) => p.id)).toEqual(['jeddah']);
  });

  it('labels the location in the interface language', () => {
    expect(locationLabel({ latitude: 24.788, longitude: 46.802, label: 'إشبيلية', placeId: 'ry-ishbiliyah' }, 'en')).toBe('Ishbiliyah');
    expect(locationLabel({ latitude: 24.7, longitude: 46.6, label: 'الرياض' }, 'en')).toBe('Riyadh');
    // A GPS name in the other script: the nearest listed place, else "my location".
    expect(locationLabel({ latitude: 24.79, longitude: 46.80, label: 'حي اشبيلية' }, 'en')).toBe('Ishbiliyah');
    expect(locationLabel({ latitude: 24.79, longitude: 46.80, label: 'حي اشبيلية' }, 'ar')).toBe('حي اشبيلية');
    expect(locationLabel({ latitude: 30.06, longitude: 31.22, label: 'Zamalek' }, 'ar')).toBe('القاهرة');
    expect(locationLabel({ latitude: 1, longitude: 1, label: 'Zamalek' }, 'ar')).toBe('موقعي الحالي');
    expect(locationLabel({ latitude: 1, longitude: 1, label: 'حي ما' }, 'de')).toBe('Mein Standort');
    expect(locationLabel({ latitude: 1, longitude: 1, label: 'Zamalek' }, 'en')).toBe('Zamalek');
  });
});

describe('themes', () => {
  it('has eight themes, each with three swatches and light and dark colours', () => {
    expect(THEMES).toHaveLength(8);
    expect(THEMES[0].id).toBe('emerald');
    for (const t of THEMES) {
      expect(t.swatch).toHaveLength(3);
      for (const mode of [t.light, t.dark]) {
        for (const v of Object.values(mode)) expect(v).toMatch(/^#[0-9A-F]{6}$/i);
      }
    }
  });
});
