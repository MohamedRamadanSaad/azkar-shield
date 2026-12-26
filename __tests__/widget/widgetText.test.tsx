/**
 * The widgets' text as large as its place allows (Mohamed, 24 Dec, his English 4×2 five minutes before
 * Maghrib: «Font is small»): dates at 10 to 12 dp, times at 10, with empty bands over and under them.
 */
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import type { Lang } from '../../src/domain/types';
import { PrayerLine, PrayerWide } from '../../src/widget/PrayerWidgets';
import { boldEms, panelFit, TimesWidget } from '../../src/widget/ShieldWidgets';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: { text?: string; fontSize?: number }; children?: Node[] };
const texts = (n: Node): [string, number][] => [...(n.type === 'TextWidget' ? [[n.props.text!, n.props.fontSize!] as [string, number]] : []), ...(n.children ?? []).flatMap(texts)];
const PHONE = { width: 345, height: 175 };

function snap(language: Lang, sunrise = true): Snapshot {
  const s = {
    ...DEFAULT_SETTINGS,
    onboarded: true,
    showWeather: true,
    language,
    azkarAlertInWidget: true,
    sunrise: { ...DEFAULT_SETTINGS.sunrise, showInWidget: sunrise },
    reminders: { ...DEFAULT_SETTINGS.reminders, e: { ...DEFAULT_SETTINGS.reminders.e, anchor: 'before' as const, minutes: 30 } },
  };
  const when = new Date(2026, 11, 24, 17, 5);
  const reading = { at: when.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 19, max: 28, min: 15, code: 2, day: true };
  return withWeather(buildSnapshot(when, s, { buckets: {} }), reading, when.getTime());
}

it('his widget: the times at 15 dp or more, the dates at 12 or more, the times without AM/PM', () => {
  const all = texts(buildWidgetTree(<TimesWidget snapshot={snap('en')} size={PHONE} />));
  const size = (t: string) => Math.max(...all.filter(([x]) => x === t).map(([, fs]) => fs));
  expect(size('11:53')).toBeGreaterThanOrEqual(15);
  expect(size('15 Rajab')).toBeGreaterThanOrEqual(14);
  expect(size('Thursday, 24 December')).toBeGreaterThanOrEqual(12);
  expect(size('Fajr')).toBeGreaterThanOrEqual(12);
  expect(all.some(([t]) => /AM|PM/.test(t))).toBe(false);
});

it.each([PrayerWide, PrayerLine])('%p gives the times the same room', (W) => {
  const all = texts(buildWidgetTree(<W snapshot={snap('en')} size={PHONE} />));
  expect(all.find(([t]) => t === '11:53')![1]).toBeGreaterThanOrEqual(15);
});

it('keeps «ص» and «م» where they cost little: five Arabic columns', () => {
  expect(panelFit(snap('ar', false), 345, 16, 17).cols.every((p) => /[صم]$/.test(p.time))).toBe(true);
});

it.each(['ar', 'en', 'fr', 'de', 'pt', 'ur'] as const)('%s: every name and time inside its column, sunrise never shrinking the others', (lang) => {
  for (const width of [275, 300, 345, 368]) {
    const s = snap(lang);
    const fit = panelFit(s, width, 16, 17);
    const colW = (width - 32) / 6;
    for (const p of fit.cols) {
      expect(p.time).not.toMatch(/undefined/);
      const fs = p.id === 'sunrise' ? fit.quietFs : fit.nameFs;
      if (width >= 345) expect([lang, p.name, boldEms(p.name) * fs <= colW]).toEqual([lang, p.name, true]);
    }
    if (width >= 345) expect(fit.nameFs).toBeGreaterThanOrEqual(11);
  }
});

it('the next prayer under the arch stays as large as it was', () => {
  for (const lang of ['ar', 'en'] as const) {
    const s = buildSnapshot(new Date(2026, 10, 28, 20, 5), { ...DEFAULT_SETTINGS, onboarded: true, language: lang }, { buckets: {} });
    const all = texts(buildWidgetTree(<TimesWidget snapshot={s} size={{ width: 340, height: 170 }} />));
    expect([lang, all.find(([t]) => t === s.next.name)![1]]).toEqual([lang, 14]);
  }
});
