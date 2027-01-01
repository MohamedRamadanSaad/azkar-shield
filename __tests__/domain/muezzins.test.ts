import fs from 'fs';
import path from 'path';
import { ANDROID_SOUND_FILES, DEFAULT_MUEZZIN, FAJR_CALLER, MUEZZINS, androidSoundFile, callerAt, iosSoundFile, muezzinById, soundBase } from '../../src/data/muezzins';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';

const ROOT = path.join(__dirname, '..', '..');
const soundPath = (f: string) => path.join(ROOT, 'assets', 'sounds', f);
const wavSeconds = (f: string) => {
  const buf = fs.readFileSync(soundPath(f));
  return (buf.length - 44) / buf.readUInt32LE(28);
};

describe('muezzins', () => {
  it('offers nine voices, named in both languages', () => {
    expect(MUEZZINS.map((m) => m.name.ar)).toEqual(['علي أحمد ملا', 'محمد رمضان', 'عبدالمجيد السريحي', 'محمد مروان قصاص', 'عبد الباسط عبد الصمد', 'نصر الدين طوبار', 'محمد رفعت', 'محمد صديق المنشاوي', 'ناصر القطامي']);
    expect(MUEZZINS.map((m) => m.id)).toEqual(['mulla', 'ramadan', 'surayhi', 'qassas', 'abdulbasit', 'tobar', 'rifaat', 'minshawi', 'qatami']);
    for (const m of MUEZZINS) {
      expect(m.name.en).toMatch(/^[A-Z]/);
      expect(m.place.ar.length).toBeGreaterThan(1);
      // No leftover upload wording or "short tone" voice.
      expect(m.place.ar).not.toMatch(/رفعته|الملف/);
    }
    expect(muezzinById('qassas').place.ar).toBe('المسجد النبوي، المدينة المنورة');
  });

  it('defaults to the Makkah adhan, first in the list, as it always was (Mohamed, 1 Jan)', () => {
    expect(DEFAULT_MUEZZIN).toBe('mulla');
    expect(MUEZZINS[0].id).toBe('mulla');
    expect(DEFAULT_SETTINGS.muezzin).toBe('mulla');
    expect(muezzinById('nobody' as never).id).toBe('mulla');
    // Whoever chose his recording keeps it.
    expect(mergeSettings({ muezzin: 'ramadan' }).muezzin).toBe('ramadan');
  });

  it('always uses the Fajr recording (with «الصلاة خير من النوم») at Fajr', () => {
    expect(soundBase('tobar', 'fajr')).toBe('adhan_tobar_fajr');
    expect(soundBase('tobar', 'maghrib')).toBe('adhan_tobar');
    expect(soundBase('qassas', 'fajr')).toBe('adhan_qassas_fajr');
    expect(soundBase('qassas', 'isha')).toBe('adhan_qassas');
    // His Fajr is not recorded yet: the Haram's Fajr, never an adhan without «الصلاة خير من النوم».
    expect(soundBase('ramadan', 'fajr')).toBe('adhan_mulla_fajr');
    expect(soundBase('ramadan', 'isha')).toBe('adhan_ramadan');
  });

  it('uses the opening takbeers of the same voice for the short alert', () => {
    expect(soundBase('mulla', 'fajr', 'short')).toBe('adhan_mulla_short');
    expect(soundBase('qassas', 'asr', 'short')).toBe('adhan_qassas_short');
  });

  it('maps sounds to per-platform files', () => {
    expect(androidSoundFile('adhan_surayhi')).toBe('adhan_surayhi.mp3');
    expect(iosSoundFile('adhan_surayhi')).toBe('adhan_surayhi_ios.wav');
  });

  it('ships every sound file it references, for both platforms', () => {
    expect(ANDROID_SOUND_FILES).toHaveLength(23);
    for (const m of MUEZZINS) {
      for (const base of [soundBase(m.id, 'dhuhr'), soundBase(m.id, 'fajr'), soundBase(m.id, 'fajr', 'short')]) {
        expect(fs.existsSync(soundPath(androidSoundFile(base)))).toBe(true);
        expect(fs.existsSync(soundPath(iosSoundFile(base)))).toBe(true);
      }
    }
    expect(fs.existsSync(soundPath('chime.wav'))).toBe(false);
    expect(fs.existsSync(soundPath('adhan_added.mp3'))).toBe(false);
  });

  it('keeps the iOS clips within the 30-second limit, and the takbeer alerts short', () => {
    for (const m of MUEZZINS) {
      expect(wavSeconds(iosSoundFile(soundBase(m.id, 'dhuhr')))).toBeLessThanOrEqual(30);
      expect(wavSeconds(iosSoundFile(soundBase(m.id, 'fajr')))).toBeLessThanOrEqual(30);
      const short = wavSeconds(iosSoundFile(soundBase(m.id, 'fajr', 'short')));
      expect(short).toBeGreaterThan(8);
      expect(short).toBeLessThanOrEqual(26);
    }
  });

  it('registers every sound with the notifications plugin', () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    const plugin = appJson.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
    const listed = plugin[1].sounds.map((s: string) => path.basename(s));
    for (const f of ANDROID_SOUND_FILES) expect(listed).toContain(f);
    // The wav clips are for iOS alone: in an Android build they only add weight (27 MB until 31 Dec).
    expect(listed.filter((f: string) => f.endsWith('.wav'))).toEqual([]);
  });

  it('validates the stored muezzin and moves removed voices', () => {
    expect(mergeSettings({ muezzin: 'tobar' }).muezzin).toBe('tobar');
    expect(mergeSettings({ muezzin: 'unknown' }).muezzin).toBe('mulla');
    expect(mergeSettings({ muezzin: 'added' }).muezzin).toBe('qassas');
    expect(mergeSettings({ muezzin: 'chime' }).muezzin).toBe('mulla');
    expect(mergeSettings({ fajrVariant: false })).not.toHaveProperty('fajrVariant');
  });

  it('names the Fajr recording «أذان للفجر» wherever it plays, and every other adhan by its caller (Mohamed, 1 Jan)', () => {
    for (const m of MUEZZINS) {
      const fajr = callerAt(m.id, 'fajr');
      // The Haram's Fajr recording plays for Mulla and for the voices with no Fajr adhan of their own.
      if (m.id === 'mulla' || m.noFajr) {
        expect(soundBase(m.id, 'fajr')).toBe('adhan_mulla_fajr');
        expect(fajr).toBe(FAJR_CALLER);
        expect(fajr.name.ar).toBe('أذان للفجر');
      } else {
        expect(soundBase(m.id, 'fajr')).toBe(`adhan_${m.id}_fajr`);
        expect(fajr).toBe(m);
      }
      for (const p of ['dhuhr', 'asr', 'maghrib', 'isha'] as const) expect(callerAt(m.id, p)).toBe(m);
    }
    for (const l of ['ar', 'en', 'fr', 'de', 'pt', 'ur'] as const) expect(FAJR_CALLER.name[l].length).toBeGreaterThan(5);
    // Ali Mulla himself is named as he was.
    expect(muezzinById('mulla').name.ar).toBe('علي أحمد ملا');
  });
});
