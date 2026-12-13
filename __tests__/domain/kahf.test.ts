import { kahfAt, planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_SETTINGS, KAHF_AFTER_ASR, mergeSettings } from '../../src/domain/settings';
import { CHANNELS, channelFor, openTargetOf } from '../../src/services/notifications';

describe('the Friday Kahf reminder', () => {
  // Saturday 12 Dec 2026, 6 am: the next Friday is 18 Dec.
  const NOW = new Date(2026, 11, 12, 6, 0);

  it('reminds on Fridays only, at 9 in the morning by default, and opens al-Kahf', () => {
    const kahf = planNotifications(NOW, DEFAULT_SETTINGS, 10).filter((p) => p.kind === 'kahf');
    expect(kahf.map((p) => p.at)).toEqual([new Date(2026, 11, 18, 9, 0)]);
    expect(kahf[0].title).toBe('يوم الجمعة: سورة الكهف');
    expect(channelFor(kahf[0], DEFAULT_SETTINGS)).toBe(CHANNELS.azkarStill);
    expect(openTargetOf({ kind: 'kahf' })).toBe('kahf');
  });

  it('follows its switch and its time', () => {
    const off = mergeSettings({ kahf: { on: false, minute: 540 } } as never);
    expect(planNotifications(NOW, off, 10).some((p) => p.kind === 'kahf')).toBe(false);
    const late = mergeSettings({ kahf: { on: true, minute: KAHF_AFTER_ASR } } as never);
    expect(planNotifications(NOW, late, 10).find((p) => p.kind === 'kahf')?.at.getHours()).toBe(15);
    // A time not offered falls back to 9.
    expect(mergeSettings({ kahf: { on: true, minute: 3 } } as never).kahf).toEqual({ on: true, minute: 540 });
  });
});

describe('when the Kahf reminder rings', () => {
  const day = new Date(2026, 11, 18, 12);
  const at = (h: number, m = 0) => new Date(2026, 11, 18, h, m);
  const times = { dhuhr: at(11, 47), asr: at(14, 50), maghrib: at(17, 10) };

  it('waits until after the khutbah when it would fall in it', () => {
    expect(kahfAt(day, 11 * 60 + 30, times)).toEqual(at(12, 47));
    expect(kahfAt(day, 11 * 60, times)).toEqual(at(11, 0));
  });

  it('comes 20 minutes after Asr when chosen, and never later than 45 minutes before Maghrib', () => {
    expect(kahfAt(day, KAHF_AFTER_ASR, times)).toEqual(at(15, 10));
    // A northern winter: Asr 13:20, Maghrib 15:50.
    const north = { dhuhr: at(11, 55), asr: at(13, 20), maghrib: at(15, 50) };
    expect(kahfAt(day, KAHF_AFTER_ASR, north)).toEqual(at(13, 40));
    expect(kahfAt(day, 16 * 60, north)).toEqual(at(15, 5));
  });
});
