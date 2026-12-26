/**
 * The rawatib line on the prayer widgets (Mohamed, 21 Dec): after a prayer's adhan, its regular
 * sunnah in the reminder's own words; none for Asr, none between sunrise and Dhuhr; only where it
 * fits whole, never cut.
 */
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, type Snapshot } from '../../src/domain/snapshot';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { sunnahNow } from '../../src/domain/sunnah';
import type { Lang, Settings } from '../../src/domain/types';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { textEms } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];
const texts = (n: Node) => flatten(n).filter((x) => x.type === 'TextWidget').map((x) => x.props.text as string);

const MON = new Date(2026, 11, 21);
const at = (h: number, m: number, day = MON) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
function snap(when: Date, lang: Lang = 'ar', extra: Partial<Settings> = {}): Snapshot {
  return buildSnapshot(when, { ...DEFAULT_SETTINGS, onboarded: true, language: lang, ...extra }, EMPTY_PROGRESS);
}
const ALL = Object.values(PRAYER_WIDGET_NAMES);

describe('the rawatib line', () => {
  it('names the prayer whose adhan has gone, until the next one; Fajr’s until sunrise; none for Asr', () => {
    const d = computeDayTimes(MON, DEFAULT_SETTINGS.location, DEFAULT_SETTINGS.offsets, DEFAULT_SETTINGS.method);
    const plus = (x: Date, min: number) => new Date(x.getTime() + min * 60_000);
    expect(sunnahNow(plus(d.fajr, -5), d)).toBe('isha');
    expect(sunnahNow(plus(d.fajr, 1), d)).toBe('fajr');
    expect(sunnahNow(plus(d.sunrise, 1), d)).toBeNull();
    expect(sunnahNow(plus(d.dhuhr, 1), d)).toBe('dhuhr');
    expect(sunnahNow(plus(d.asr, 1), d)).toBeNull();
    expect(sunnahNow(plus(d.maghrib, 1), d)).toBe('maghrib');
    expect(sunnahNow(plus(d.isha, 1), d)).toBe('isha');
    // Friday's Dhuhr is the Friday line.
    const fri = computeDayTimes(new Date(2026, 11, 25), DEFAULT_SETTINGS.location);
    expect(sunnahNow(plus(fri.dhuhr, 1), fri)).toBe('jumuah');
  });

  it('is said in the reminder’s words, in every language', () => {
    expect(snap(at(12, 30)).rawatib).toEqual({ line: 'سنة الظهر: أربع قبلها وركعتان بعدها', title: 'سنة الظهر', body: 'أربع قبلها وركعتان بعدها' });
    expect(snap(at(5, 20)).rawatib?.line).toBe('سنة الفجر: ركعتان قبل الصلاة');
    expect(snap(at(17, 30)).rawatib?.line).toBe('سنة المغرب: ركعتان بعد الصلاة');
    expect(snap(at(12, 30, new Date(2026, 11, 25))).rawatib?.line).toBe('سنة الجمعة: أربع بعدها أو ركعتان');
    expect(snap(at(15, 30)).rawatib).toBeUndefined();
    expect(snap(at(9, 0)).rawatib).toBeUndefined();
    expect(snap(at(12, 30), 'en').rawatib?.line).toBe('Sunnah of Dhuhr: four before, two after');
    expect(snap(at(19, 30), 'fr').rawatib?.line).toBe('Sunna du ‘Icha\u00A0: deux rak‘as après');
    expect(snap(at(12, 30), 'de').rawatib?.line).toBe('Sunna des Dhuhr: vier davor, zwei danach');
    expect(snap(at(17, 30), 'pt').rawatib?.line).toBe('Sunna do Maghrib: duas rak‘as depois');
  });

  it('leaves the widgets at sunrise', () => {
    const s = snap(at(5, 20));
    const sunrise = computeDayTimes(MON, DEFAULT_SETTINGS.location).sunrise.getTime();
    expect(s.refreshAtMs).toBeLessThanOrEqual(sunrise);
  });

  it('shows on «المواقيت والقوس ب» and «ج» at a phone’s size after Dhuhr, and not after Asr', () => {
    for (const name of [PRAYER_WIDGET_NAMES.list, PRAYER_WIDGET_NAMES.arc]) {
      const t = texts(buildWidgetTree(renderWidgetFor(name, snap(at(12, 30)), { width: 340, height: 300 })));
      const r = snap(at(12, 30)).rawatib!;
      expect(t.includes(r.line) || (t.includes(r.title) && t.includes(r.body))).toBe(true);
      const asr = texts(buildWidgetTree(renderWidgetFor(name, snap(at(15, 30)), { width: 340, height: 300 })));
      expect(asr.some((x) => x.startsWith('سنة'))).toBe(false);
    }
  });

  it('is never cut: whole lines on one line each, no wider than the widget, at 10 dp or more', () => {
    const times = [at(5, 20), at(12, 30), at(12, 30, new Date(2026, 11, 25)), at(17, 30), at(19, 30)];
    const sizes = [{ width: 180, height: 110 }, { width: 250, height: 110 }, { width: 250, height: 180 }, { width: 340, height: 170 }, { width: 340, height: 300 }, { width: 110, height: 180 }, { width: 170, height: 300 }];
    for (const lang of ['ar', 'en', 'fr', 'de', 'pt', 'ur'] as const)
      for (const font of [1, 1.3])
        for (const when of times) {
          const s = snap(when, lang, { widgetFont: font });
          const r = s.rawatib!;
          for (const name of ALL)
            for (const z of sizes) {
              const nodes = flatten(buildWidgetTree(renderWidgetFor(name, s, z))).filter((n) => n.type === 'TextWidget' && [r.line, r.title, r.body].includes(n.props.text as string));
              for (const n of nodes) {
                expect(n.props.maxLines).toBe(1);
                expect(n.props.fontSize as number).toBeGreaterThanOrEqual(10);
                expect(textEms(n.props.text as string, 0.5) * (n.props.fontSize as number)).toBeLessThanOrEqual(z.width);
              }
              // The title is never alone: its words come with it.
              const shown = nodes.map((n) => n.props.text);
              if (shown.includes(r.title)) expect(shown).toContain(r.body);
            }
        }
  });
});
