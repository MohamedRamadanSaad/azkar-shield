import fs from 'fs';
import path from 'path';
import {
  ANDROID_SOUND_FILES,
  DEFAULT_MUEZZIN,
  MUEZZINS,
  androidSoundFile,
  iosSoundFile,
  muezzinById,
  soundBase,
} from '../../src/data/muezzins';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';

const ROOT = path.join(__dirname, '..', '..');
const soundPath = (f: string) => path.join(ROOT, 'assets', 'sounds', f);

describe('muezzins', () => {
  it('offers the Egyptian and Saudi voices plus a short chime', () => {
    expect(MUEZZINS.map((m) => m.name)).toEqual([
      'علي أحمد ملا',
      'عبدالمجيد السريحي',
      'عبد الباسط عبد الصمد',
      'نصر الدين طوبار',
      'الأذان المضاف',
      'نغمة قصيرة',
    ]);
    expect(MUEZZINS.filter((m) => m.country === 'eg')).toHaveLength(2);
    expect(MUEZZINS.filter((m) => m.country === 'sa').map((m) => m.place)).toEqual([
      'المسجد الحرام، مكة المكرمة',
      'المسجد النبوي، المدينة المنورة',
    ]);
  });

  it('uses the uploaded recording: full Fajr, and a cut version for the other prayers', () => {
    expect(soundBase('added', 'fajr', true)).toBe('adhan_added_fajr');
    expect(soundBase('added', 'maghrib', true)).toBe('adhan_added');
    expect(soundBase('added', 'fajr', false)).toBe('adhan_added');
    expect(ANDROID_SOUND_FILES).toEqual(expect.arrayContaining(['adhan_added.mp3', 'adhan_added_fajr.mp3']));
  });

  it('defaults to the Makkah adhan', () => {
    expect(DEFAULT_MUEZZIN).toBe('mulla');
    expect(DEFAULT_SETTINGS.muezzin).toBe('mulla');
    expect(muezzinById('nobody' as never).id).toBe('mulla');
  });

  it('uses the Fajr recording only for Fajr, when available and enabled', () => {
    expect(soundBase('tobar', 'fajr', true)).toBe('adhan_tobar_fajr');
    expect(soundBase('tobar', 'fajr', false)).toBe('adhan_tobar');
    expect(soundBase('tobar', 'maghrib', true)).toBe('adhan_tobar');
    expect(soundBase('mulla', 'fajr', true)).toBe('adhan_mulla_fajr');
    expect(soundBase('surayhi', 'fajr', true)).toBe('adhan_surayhi_fajr');
    expect(soundBase('mulla', 'fajr', false)).toBe('adhan_mulla');
    expect(soundBase('chime', 'fajr', true)).toBe('chime');
  });

  it('maps sounds to per-platform files', () => {
    expect(androidSoundFile('adhan_surayhi')).toBe('adhan_surayhi.mp3');
    expect(iosSoundFile('adhan_surayhi')).toBe('adhan_surayhi_ios.wav');
    expect(androidSoundFile('chime')).toBe('chime.wav');
    expect(iosSoundFile('chime')).toBe('chime.wav');
  });

  it('ships every sound file it references', () => {
    const bases = MUEZZINS.flatMap((m) =>
      m.id === 'chime' ? ['chime'] : m.hasFajr ? [`adhan_${m.id}`, `adhan_${m.id}_fajr`] : [`adhan_${m.id}`],
    );
    for (const b of bases) {
      expect(fs.existsSync(soundPath(androidSoundFile(b)))).toBe(true);
      expect(fs.existsSync(soundPath(iosSoundFile(b)))).toBe(true);
    }
    expect(ANDROID_SOUND_FILES).toHaveLength(11);
  });

  it('keeps the iOS clips within the 30-second limit', () => {
    const wavSeconds = (f: string) => {
      const buf = fs.readFileSync(soundPath(f));
      const byteRate = buf.readUInt32LE(28);
      return (buf.length - 44) / byteRate;
    };
    for (const m of MUEZZINS) {
      const base = soundBase(m.id, 'dhuhr', false);
      expect(wavSeconds(iosSoundFile(base))).toBeLessThanOrEqual(30);
    }
  });

  it('registers every sound with the notifications plugin', () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    const plugin = appJson.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
    const listed = plugin[1].sounds.map((s: string) => path.basename(s));
    for (const f of ANDROID_SOUND_FILES) expect(listed).toContain(f);
    for (const m of MUEZZINS) expect(listed).toContain(iosSoundFile(soundBase(m.id, 'asr', false)));
  });

  it('validates the stored muezzin', () => {
    expect(mergeSettings({ muezzin: 'tobar', fajrVariant: false })).toMatchObject({ muezzin: 'tobar', fajrVariant: false });
    expect(mergeSettings({ muezzin: 'unknown' }).muezzin).toBe('mulla');
  });
});
