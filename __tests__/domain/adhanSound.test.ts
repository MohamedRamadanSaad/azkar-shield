import { adhanOf, muezzinOf } from '../../src/domain/adhanSound';
import { alarmItems, customAdhan, planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { channelFor, soundFor } from '../../src/services/notifications';

const FILE = { uri: 'file:///sounds/fajr.mp3', name: 'فجر' };
const own: Settings = {
  ...DEFAULT_SETTINGS,
  muezzin: 'mulla',
  prayerAdhan: { ...DEFAULT_SETTINGS.prayerAdhan, maghrib: { source: 'muezzin', muezzin: 'surayhi' }, fajr: { source: 'file', file: FILE } },
};

describe('each prayer’s own adhan', () => {
  it('follows the unified sound unless the prayer has its own', () => {
    expect(DEFAULT_SETTINGS.prayerAdhan.isha).toBeNull();
    expect(adhanOf(own, 'isha')).toEqual({ kind: 'muezzin', muezzin: 'mulla' });
    expect(adhanOf(own, 'maghrib')).toEqual({ kind: 'muezzin', muezzin: 'surayhi' });
    expect(adhanOf(own, 'fajr')).toEqual({ kind: 'file', file: FILE });
    expect(adhanOf(own, undefined)).toEqual({ kind: 'muezzin', muezzin: 'mulla' });
    // A prayer with a file keeps the unified muezzin's takbir.
    expect(muezzinOf(own, 'fajr')).toBe('mulla');
  });

  it('plays a prayer’s own muezzin through his channel, and a prayer’s file from the app', () => {
    const plan = planNotifications(new Date(2026, 11, 12, 0, 1), own, 1);
    const maghrib = plan.find((p) => p.kind === 'adhan' && p.prayer === 'maghrib')!;
    const fajr = plan.find((p) => p.kind === 'adhan' && p.prayer === 'fajr')!;
    const isha = plan.find((p) => p.kind === 'adhan' && p.prayer === 'isha')!;
    expect(channelFor(maghrib, own)).toBe('adhan_surayhi_still');
    expect(soundFor(maghrib, own, 'android')).toBe('adhan_surayhi.mp3');
    expect(channelFor(isha, own)).toBe('adhan_mulla_still');
    expect(customAdhan(own, 'fajr')).toBe(true);
    expect(customAdhan(own, 'isha')).toBe(false);
    expect(soundFor(fajr, own, 'android')).toBe(false);
    const items = alarmItems(plan, own);
    expect(items.find((i) => i.id === fajr.id)).toMatchObject({ kind: 'uri', source: FILE.uri });
    expect(items.find((i) => i.id === isha.id)).toBeUndefined();
  });

  it('keeps only valid choices from stored settings', () => {
    const s = mergeSettings({
      settingsVersion: 10,
      prayerAdhan: { fajr: { source: 'muezzin', muezzin: 'nobody' }, dhuhr: { source: 'file', file: { uri: '' } }, asr: { source: 'muezzin', muezzin: 'tobar' }, maghrib: 'x' },
    } as never);
    expect(s.prayerAdhan).toEqual({ fajr: null, dhuhr: null, asr: { source: 'muezzin', muezzin: 'tobar' }, maghrib: null, isha: null });
  });
});
