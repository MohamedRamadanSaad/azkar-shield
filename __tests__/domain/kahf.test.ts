import { planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { CHANNELS, channelFor, openTargetOf } from '../../src/services/notifications';

describe('the Friday Kahf reminder', () => {
  // Saturday 12 Dec 2026, 6 am: the next Friday is 18 Dec.
  const NOW = new Date(2026, 11, 12, 6, 0);

  it('reminds on Fridays only, at 9 in the morning by default, and opens al-Kahf', () => {
    const kahf = planNotifications(NOW, DEFAULT_SETTINGS, 10).filter((p) => p.kind === 'kahf');
    expect(kahf.map((p) => p.at)).toEqual([new Date(2026, 11, 18, 9, 0)]);
    expect(kahf[0].title).toBe('يوم الجمعة: سورة الكهف');
    expect(channelFor(kahf[0], DEFAULT_SETTINGS)).toBe(CHANNELS.azkar);
    expect(openTargetOf({ kind: 'kahf' })).toBe('kahf');
  });

  it('follows its switch and its time', () => {
    const off = mergeSettings({ kahf: { on: false, minute: 540 } } as never);
    expect(planNotifications(NOW, off, 10).some((p) => p.kind === 'kahf')).toBe(false);
    const late = mergeSettings({ kahf: { on: true, minute: 960 } } as never);
    expect(planNotifications(NOW, late, 10).find((p) => p.kind === 'kahf')?.at).toEqual(new Date(2026, 11, 18, 16, 0));
    // A time not offered falls back to 9.
    expect(mergeSettings({ kahf: { on: true, minute: 3 } } as never).kahf).toEqual({ on: true, minute: 540 });
  });
});
