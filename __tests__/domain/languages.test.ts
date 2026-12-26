import { AZKAR } from '../../src/data/azkar';
import { AZKAR_TR, zikrMeaning, zikrTranslation } from '../../src/data/azkarI18n';
import { EVENT_NAMES_DE } from '../../src/i18n/extra.de';
import { EVENT_NAMES_FR } from '../../src/i18n/extra.fr';
import { fmt } from '../../src/i18n/format';
import { LANGUAGES } from '../../src/i18n/languages';
import { REWARD_NAMES, strings } from '../../src/i18n/strings';
import { mergeSettings } from '../../src/domain/settings';
import { THEMES, themeName } from '../../src/ui/themes';

describe('five languages', () => {
  it('offers Arabic, English, French, German and Portuguese, and keeps a saved choice', () => {
    expect(LANGUAGES.map((l) => l.id)).toEqual(['ar', 'en', 'fr', 'de', 'pt', 'ur']);
    expect(mergeSettings({ language: 'pt' }).language).toBe('pt');
    expect(mergeSettings({ language: 'fr' }).language).toBe('fr');
    expect(mergeSettings({ language: 'de' }).language).toBe('de');
    expect(mergeSettings({ language: 'xx' }).language).toBe('ar');
  });

  it('has its own interface text, not English, for French and German', () => {
    expect(strings('fr').tabs.home).not.toBe(strings('en').tabs.home);
    expect(strings('de').tabs.home).not.toBe(strings('en').tabs.home);
    expect(strings('fr').prayers.fajr).toBe('Fajr');
    expect(strings('de').prayers.fajr).toBe('Fadschr');
    for (const lang of ['fr', 'de'] as const) expect(Object.keys(REWARD_NAMES[lang]).sort()).toEqual(Object.keys(REWARD_NAMES.en).sort());
  });

  it('translates every dhikr and every Islamic occasion', () => {
    for (const lang of ['en', 'fr', 'de'] as const) {
      for (const z of AZKAR) {
        const tr = AZKAR_TR[lang][z.id];
        expect(tr?.meaning.length).toBeGreaterThan(10);
        if (z.virtue) expect(tr?.virtue.length).toBeGreaterThan(10);
        else expect(tr?.virtue).toBe('');
      }
    }
    expect(zikrTranslation('z01', 'ar')).toBeNull();
    expect(Object.keys(EVENT_NAMES_FR).sort()).toEqual(Object.keys(EVENT_NAMES_DE).sort());
    expect(Object.keys(EVENT_NAMES_FR).length).toBeGreaterThanOrEqual(18);
    for (const th of THEMES) {
      expect(themeName(th, 'fr')).toBeTruthy();
      expect(themeName(th, 'de')).toBeTruthy();
    }
  });

  it('says evening in the evening, in every language (a user, 26 Dec: «Translation is a bit off»)', () => {
    const words = { en: [/morning|this day/i, /evening|night/i], fr: [/matin/i, /soir|nuit/i], de: [/morgen/i, /abend|nacht/i], pt: [/manhã/i, /tarde|noite/i], ur: [/صبح/, /شام|رات/] } as const;
    const twice = AZKAR.filter((z) => z.text.e && z.text.e !== z.text.m);
    expect(twice.map((z) => z.id)).toEqual(['z07', 'z08', 'z10', 'z11', 'z12', 'z22', 'z23']);
    for (const lang of ['en', 'fr', 'de', 'pt', 'ur'] as const) {
      const [morning, evening] = words[lang];
      for (const z of twice) {
        const said = zikrMeaning(z.id, 'e', lang);
        // One wording for both times names both of them, or neither.
        if (morning.test(said)) expect([lang, z.id, evening.test(said)]).toEqual([lang, z.id, true]);
      }
    }
    for (const z of twice) {
      expect(zikrMeaning(z.id, 'e', 'en')).not.toBe(zikrMeaning(z.id, 'm', 'en'));
      expect(zikrMeaning(z.id, 'm', 'en')).toMatch(/morning|this day|resurrection/);
      expect(zikrMeaning(z.id, 'e', 'en')).toMatch(/evening|this night/);
      if (z.id !== 'z08') expect(zikrMeaning(z.id, 'e', 'en')).not.toMatch(/morning|this day/);
    }
    expect(zikrMeaning('z08', 'e', 'en')).toMatch(/the return\.$/);
    // Urdu follows its own printed Hisn: morning in the morning, evening in the evening.
    for (const z of twice) {
      expect(zikrMeaning(z.id, 'e', 'ur')).toMatch(/شام|اس رات/);
      if (z.id !== 'z08') expect(zikrMeaning(z.id, 'e', 'ur')).not.toMatch(/صبح|اس دن/);
    }
  });

  it('formats dates and times in each language', () => {
    const d = new Date(2026, 10, 28, 14, 5);
    expect(fmt('fr').gregorian(d)).toBe('Samedi 28 novembre');
    expect(fmt('de').gregorian(d)).toBe('Samstag, 28. November');
    expect(fmt('fr').clock(d)).toBe('14:05');
    expect(fmt('de').clock(d)).toBe('14:05');
    expect(fmt('de').times(3)).toBe('3-mal');
  });
});
