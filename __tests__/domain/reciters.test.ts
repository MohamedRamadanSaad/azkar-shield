import { RECITERS, ayahAudioUrl } from '../../src/domain/quranSettings';
import { STRINGS } from '../../src/i18n/strings';

describe('the seventeen reciters (Mohamed, 14 Dec)', () => {
  it('offers Minshawi and Husary first, then 13 more, Ibrahim Al-Akhdar left out for his low quality', () => {
    expect(RECITERS).toHaveLength(17);
    expect(RECITERS.slice(0, 4).map((r) => r.id)).toEqual(['minshawi', 'minshawi-mujawwad', 'husary', 'husary-mujawwad']);
    expect(RECITERS.some((r) => r.edition === 'ar.ibrahimakhbar')).toBe(false);
    expect(new Set(RECITERS.map((r) => r.id)).size).toBe(17);
  });

  it('names every reciter in all five languages', () => {
    for (const lang of ['ar', 'en', 'fr', 'de', 'pt', 'ur'] as const) {
      for (const r of RECITERS) expect(STRINGS[lang].quran.listen.reciters[r.id]).toBeTruthy();
    }
    expect(STRINGS.ar.quran.listen.reciters.alafasy).toBe('مشاري العفاسي');
  });

  it('builds each ayah file at the rate the source serves for that reciter', () => {
    expect(ayahAudioUrl('alafasy', 261)).toBe('https://cdn.islamic.network/quran/audio/128/ar.alafasy/262.mp3');
    expect(ayahAudioUrl('sudais', 0)).toBe('https://cdn.islamic.network/quran/audio/192/ar.abdurrahmaansudais/1.mp3');
    expect(ayahAudioUrl('shuraym', 6235)).toBe('https://cdn.islamic.network/quran/audio/64/ar.saoodshuraym/6236.mp3');
  });
});
