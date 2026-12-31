import fs from 'fs';
import path from 'path';
import { ANDROID_SOUND_FILES, DEFAULT_MUEZZIN, MUEZZINS, androidSoundFile, iosSoundFile, muezzinById, soundBase } from '../../src/data/muezzins';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';

const ROOT = path.join(__dirname, '..', '..');
const soundPath = (f: string) => path.join(ROOT, 'assets', 'sounds', f);
const wavSeconds = (f: string) => {
  const buf = fs.readFileSync(soundPath(f));
  return (buf.length - 44) / buf.readUInt32LE(28);
};

describe('muezzins', () => {
  it('offers nine voices, named in both languages', () => {
    expect(MUEZZINS.map((m) => m.name.ar)).toEqual(['محمد رمضان', 'علي أحمد ملا', 'عبدالمجيد السريحي', 'محمد مروان قصاص', 'عبد الباسط عبد الصمد', 'نصر الدين طوبار', 'محمد رفعت', 'محمد صديق المنشاوي', 'ناصر القطامي']);
    expect(MUEZZINS.map((m) => m.id)).toEqual(['ramadan', 'mulla', 'surayhi', 'qassas', 'abdulbasit', 'tobar', 'rifaat', 'minshawi', 'qatami']);
    for (const m of MUEZZINS) {
      expect(m.name.en).toMatch(/^[A-Z]/);
      expect(m.place.ar.length).toBeGreaterThan(1);
      // No leftover upload wording or "short tone" voice.
      expect(m.place.ar).not.toMatch(/رفعته|الملف/);
    }
    expect(muezzinById('qassas').place.ar).toBe('المسجد النبوي، المدينة المنورة');
  });

  it('defaults to his own adhan, for a new install alone (Mohamed, 31 Dec)', () => {
    expect(DEFAULT_MUEZZIN).toBe('ramadan');
    expect(DEFAULT_SETTINGS.muezzin).toBe('ramadan');
    expect(muezzinById('nobody' as never).id).toBe('ramadan');
    expect(mergeSettings({ muezzin: 'mulla' }).muezzin).toBe('mulla');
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
    expect(mergeSettings({ muezzin: 'unknown' }).muezzin).toBe('ramadan');
    expect(mergeSettings({ muezzin: 'added' }).muezzin).toBe('qassas');
    expect(mergeSettings({ muezzin: 'chime' }).muezzin).toBe('ramadan');
    expect(mergeSettings({ fajrVariant: false })).not.toHaveProperty('fajrVariant');
  });
});
