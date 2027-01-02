import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ANDROID_SOUND_FILES, iosSoundFile } from '../../src/data/muezzins';
import { iphonePlan, IPHONE_MAX, renewAt, RENEW_ID } from '../../src/domain/iphoneAlerts';
import { planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { IPHONE_TEXT } from '../../src/i18n/iphone';
import { continueAdhan } from '../../src/services/adhanPlayback';
import { iphoneRequests, iphoneUntil, type IphoneAlarm } from '../../src/services/iphoneAlerts';
import { movedHome } from '../../src/services/iphonePaths';
import { adhanCame, reschedule } from '../../src/services/notifications';

const NOW = new Date(2026, 10, 19, 9);
const busy: Settings = {
  ...DEFAULT_SETTINGS,
  rawatib: true,
  alerts: { fajr: 'adhan', dhuhr: 'adhan', asr: 'adhan', maghrib: 'adhan', isha: 'adhan' },
  iqama: { fajr: 20, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 },
};
const phone = (made: string | null = 'clip_x.caf', reach = 0) => {
  const asked: { uri: string; whole: boolean }[] = [];
  const alarms: (readonly IphoneAlarm[])[] = [];
  return { asked, alarms, makeClip: async (uri: string, whole: boolean) => (asked.push({ uri, whole }), made), setAlarms: async (x: readonly IphoneAlarm[]) => (alarms.push(x), x.length ? reach || x[x.length - 1].at : 0) };
};

describe('the alerts of an iPhone', () => {
  it('keeps to what the phone holds, the prayers first and furthest', () => {
    const ahead = planNotifications(NOW, busy, 14, Infinity);
    const kept = iphonePlan(ahead);
    expect(kept.length).toBeLessThan(IPHONE_MAX);
    const prayers = kept.filter((p) => p.kind === 'adhan');
    expect(prayers).toHaveLength(40);
    // No prayer is left out between now and the last one kept.
    expect(ahead.filter((p) => p.kind === 'adhan').slice(0, 40).map((p) => p.id)).toEqual(prayers.map((p) => p.id));
    expect(kept.map((p) => p.at.getTime())).toEqual([...kept.map((p) => p.at.getTime())].sort((a, b) => a - b));
    expect(renewAt(kept, ahead)!.getTime()).toBe(prayers[39].at.getTime() + 3_600_000);
  });

  it('gives the prayers the room that nothing else takes, and asks for no renewal when none is beyond', () => {
    const only = planNotifications(NOW, busy, 14, Infinity).filter((p) => p.kind === 'adhan');
    expect(iphonePlan(only)).toHaveLength(IPHONE_MAX - 1);
    expect(renewAt(only.slice(0, 5), only.slice(0, 5))).toBeNull();
  });

  it('has a clip of thirty seconds for every sound of Android', () => {
    for (const f of ANDROID_SOUND_FILES) expect([f, existsSync(join(__dirname, '../../assets/sounds', iosSoundFile(f.replace('.mp3', ''))))]).toEqual([f, true]);
  });

  it('sounds the adhan by its clip, urgent, with the reader’s own file made into one', async () => {
    const p = phone();
    const out = await iphoneRequests({ ...busy, prayerAdhan: { ...busy.prayerAdhan, asr: { source: 'file', file: { uri: 'file:///a/mine.mp3', name: 'mine' } } }, adhanSeconds: 60 }, NOW, p);
    const of = (id: string) => out.find((r) => r.identifier === `2026-11-19:${id}`)!.content;
    expect(of('dhuhr').sound).toBe('adhan_mulla_ios.wav');
    expect(of('dhuhr').interruptionLevel).toBe('timeSensitive');
    expect(of('asr').sound).toBe('clip_x.caf');
    expect(p.asked).toEqual([{ uri: 'file:///a/mine.mp3', whole: false }]);
    expect(of('dhuhr:iqama').sound).toBe('default');
    expect(out.find((r) => r.identifier!.endsWith(':rawatib'))!.content.sound).toBe(false);
    expect(p.alarms).toEqual([[]]);
    expect(out[out.length - 1].identifier).toBe(RENEW_ID);
  });

  it('never cuts a recitation: one too long gives way to the takbir', async () => {
    const p = phone(null);
    const s: Settings = { ...busy, clips: [{ id: 'eid1', name: 'x', about: '', secs: 90, type: 'audio/mpeg', uri: 'file:///eid1.mp3' }], preAlarms: { ...busy.preAlarms, asr: { ...busy.preAlarms.asr, on: true, sound: 'suggested', suggested: 'eid1' } } };
    const out = await iphoneRequests(s, NOW, p);
    expect(p.asked).toEqual([{ uri: 'file:///eid1.mp3', whole: true }]);
    expect(out.find((r) => r.identifier === '2026-11-19:asr:pre')!.content.sound).toBe('adhan_mulla_short_ios.wav');
  });

  it('with the alarms on, the notification is quiet as far as they reach and sounds after', async () => {
    const ahead = planNotifications(NOW, busy, 14, Infinity).filter((x) => x.kind === 'adhan');
    const p = phone('c', ahead[2].at.getTime());
    const out = await iphoneRequests({ ...busy, adhanAwake: true }, NOW, p);
    expect(p.alarms[0].slice(0, 3).map((a) => a.sound)).toEqual(['adhan_mulla_ios.wav', 'adhan_mulla_ios.wav', 'adhan_mulla_ios.wav']);
    const sound = (i: number) => out.find((r) => r.identifier === ahead[i].id)!.content.sound;
    expect([sound(2), sound(3)]).toEqual([false, 'adhan_mulla_ios.wav']);
  });

  it('writes them all, and takes the old ones away first', async () => {
    const calls: string[] = [];
    const api = {
      getAllScheduledNotificationsAsync: async () => [{ identifier: 'old' }, { identifier: '2026-11-19:dhuhr' }],
      cancelScheduledNotificationAsync: async (id: string) => void calls.push(`-${id}`),
      scheduleNotificationAsync: async (r: { identifier: string }) => (calls.push(r.identifier), r.identifier),
    };
    const n = await reschedule(busy, NOW, api as never, 'ios', undefined, phone());
    expect(calls[0]).toBe('-old');
    expect(calls.filter((c) => c.startsWith('-'))).toHaveLength(1);
    expect(n).toBe(calls.length - 1);
    expect(n).toBeLessThanOrEqual(IPHONE_MAX);
    expect(iphoneUntil(busy, NOW, calls.map((identifier) => ({ identifier })))!.getTime()).toBeGreaterThan(NOW.getTime() + 6 * 86_400_000);
  });

  it('goes on with the whole adhan from its notification, once, and not from an old one', () => {
    const played: unknown[] = [];
    const alarm = { playSound: (x: unknown) => void played.push(x), playingAlarm: () => null };
    adhanCame.at = 1_000_000;
    expect(continueAdhan('asr', DEFAULT_SETTINGS, 1_000_000 + 3_600_000, alarm)).toBe(false);
    expect(continueAdhan('asr', DEFAULT_SETTINGS, 1_020_000, alarm)).toBe(true);
    expect(played).toEqual([{ kind: 'raw', source: 'adhan_mulla', seconds: 0, title: '', body: '', open: 'adhan', prayer: 'asr' }]);
    expect(continueAdhan('asr', DEFAULT_SETTINGS, 1_020_000, alarm)).toBe(false);
  });

  it('finds the reader’s own sound after an update has moved the app’s folder', () => {
    const kept = JSON.stringify({ adhanFile: { uri: 'file:///var/mobile/Containers/Data/Application/AAA/Documents/sounds/1.mp3', name: 'x' }, clips: [{ uri: 'file:///var/mobile/Containers/Data/Application/AAA/Documents/clips/e.mp3' }] });
    const now = JSON.parse(movedHome(kept, 'file:///var/mobile/Containers/Data/Application/BBB/Documents'));
    expect([now.adhanFile.uri, now.clips[0].uri]).toEqual(['file:///var/mobile/Containers/Data/Application/BBB/Documents/sounds/1.mp3', 'file:///var/mobile/Containers/Data/Application/BBB/Documents/clips/e.mp3']);
  });

  it('says it in every language, the renewal in one line of a banner', () => {
    for (const w of Object.values(IPHONE_TEXT)) expect(w.limits && w.alarm.hint && w.renewTitle.length < 30).toBeTruthy();
  });
});
