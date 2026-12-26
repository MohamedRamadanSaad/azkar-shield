import { BANNER_LINE_MAX, nudgesFor, planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Lang, Settings } from '../../src/domain/types';
import { applyRead, newPlan, todayOf } from '../../src/domain/wird';
import { openTargetOf } from '../../src/services/notifications';

const NOW = new Date(2026, 10, 19, 13, 0);
const plan = newPlan({ startDate: '2026-11-19', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
const withWird = (over: Partial<Settings['wird']> = {}, lang: Lang = 'ar'): Settings => ({ ...DEFAULT_SETTINGS, language: lang, wird: { ...DEFAULT_SETTINGS.wird, plan, ...over } });

describe('the daily wird reminder', () => {
  it('is planned at the chosen time with the pages of that day', () => {
    const r = planNotifications(NOW, withWird(), 2).filter((p) => p.kind === 'wird');
    expect(r.map((p) => p.id)).toEqual(['2026-11-19:wird', '2026-11-20:wird']);
    expect(r[0].at).toEqual(new Date(2026, 10, 19, 21, 0));
    expect(r[0]).toMatchObject({ title: 'ورد اليوم', body: 'الصفحات ١–٢١' });
  });

  it('drops today once today\'s portion is read, and is off with the switch or without a plan', () => {
    const read = applyRead(withWird().wird, todayOf(plan, '2026-11-19').portion, '2026-11-19');
    expect(planNotifications(NOW, { ...withWird(), wird: read }, 1).some((p) => p.kind === 'wird')).toBe(false);
    expect(planNotifications(NOW, withWird({ reminder: { on: false, minute: 1260 } }), 3).some((p) => p.kind === 'wird')).toBe(false);
    expect(planNotifications(NOW, DEFAULT_SETTINGS, 3).some((p) => p.kind === 'wird')).toBe(false);
  });

  it('fits one banner line in every language and never vibrates until opened', () => {
    for (const lang of ['ar', 'en', 'fr', 'de', 'pt', 'ur'] as const) {
      const s = withWird({}, lang);
      for (const p of planNotifications(NOW, s, 10).filter((x) => x.kind === 'wird')) {
        expect([lang, p.title, p.title.length <= BANNER_LINE_MAX]).toEqual([lang, p.title, true]);
        expect([lang, p.body, p.body.length <= BANNER_LINE_MAX]).toEqual([lang, p.body, true]);
      }
      const all = planNotifications(NOW, { ...s, azkarNudge: true }, 2);
      const wirdAt = all.filter((p) => p.kind === 'wird').map((p) => p.at.getTime());
      expect(nudgesFor(all, { ...s, azkarNudge: true }).filter((n) => wirdAt.includes(n.at))).toEqual([]);
    }
  });

  it('opens the wird when tapped', () => {
    expect(openTargetOf({ kind: 'wird' })).toBe('wird');
    expect(openTargetOf({ kind: 'azkar-m' })).toBe('m');
    expect(openTargetOf({ kind: 'adhan' })).toBeNull();
  });
});
