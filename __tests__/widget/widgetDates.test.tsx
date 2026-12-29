/**
 * The dates in every widget (Mohamed, 21 Dec 07:31: «التواريخ فيها لازم تكون ظاهرة»): in every
 * widget, at every size from the smallest Android allows to a tablet cell, at the default and the
 * large widget text, in every language and on the days with the longest month names, the Hijri day
 * and month and the Gregorian day and month are drawn, whole: never cut with «…», never below 9 dp,
 * never wider than their box. The prayer chips' times are whole too («٤:٠٦ …» was cut).
 */
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, type Snapshot } from '../../src/domain/snapshot';
import type { Lang, Settings } from '../../src/domain/types';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { boldEms, dateEms, datesFit, timeEms, WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };

/** Every text with the width it may take: its own, else its nearest sized box's, less that box's padding. */
function texts(n: Node, avail: number, out: { text: string; fs: number; avail: number; truncate: unknown }[] = []) {
  const p = n.props;
  const pad = Number(p.paddingHorizontal ?? p.padding ?? 0);
  const box = typeof p.width === 'number' ? p.width - 2 * pad : avail - 2 * pad;
  if (n.type === 'TextWidget') out.push({ text: String(p.text), fs: Number(p.fontSize), avail: box, truncate: p.truncate });
  for (const c of n.children ?? []) texts(c, box, out);
  return out;
}

// The hadith and the alerts carry no date: all their room is for their own words.
const NAMES = [...Object.values(WIDGET_NAMES).filter((n) => n !== WIDGET_NAMES.hadith && n !== WIDGET_NAMES.alerts), ...(Object.values(PRAYER_WIDGET_NAMES) as string[])];
/** The smallest size Android lets each widget be resized to. */
const MIN: Record<string, { width: number; height: number }> = {
  AzkarTimes: { width: 250, height: 110 },
  AzkarShield: { width: 110, height: 110 },
  AzkarBoard: { width: 250, height: 180 },
  AzkarWird: { width: 250, height: 110 },
  AzkarAll: { width: 250, height: 110 },
  AzkarHadith: { width: 250, height: 110 },
  AzkarAlerts: { width: 250, height: 110 },
  PrayerWide: { width: 180, height: 110 },
  PrayerLine: { width: 180, height: 110 },
  PrayerList: { width: 250, height: 110 },
  PrayerArc: { width: 250, height: 110 },
  PrayerTimes: { width: 110, height: 110 },
};
const SIZES = [
  { width: 110, height: 110 },
  { width: 180, height: 110 },
  { width: 250, height: 110 },
  { width: 250, height: 180 },
  { width: 320, height: 160 },
  { width: 340, height: 170 },
  { width: 340, height: 330 },
  { width: 420, height: 280 },
];
const sizesOf = (name: string) => [MIN[name], ...SIZES.filter((z) => z.width >= MIN[name].width && z.height >= MIN[name].height)];
/** Long month names: Jumada al-Akhirah with November, Rabi' al-Awwal with September; and today. */
const DAYS = [new Date(2026, 10, 25, 9, 0), new Date(2026, 8, 16, 14, 0), new Date(2026, 11, 21, 7, 23)];
const LANGS: Lang[] = ['ar', 'en', 'fr', 'de', 'pt', 'ur'];

function snap(day: Date, lang: Lang, font: number): Snapshot {
  return buildSnapshot(day, { ...DEFAULT_SETTINGS, onboarded: true, language: lang, widgetFont: font } as Settings, EMPTY_PROGRESS);
}

describe('the dates in every widget', () => {
  for (const lang of LANGS)
    for (const font of [1, 1.3])
      it(`${lang}, widget text ×${font}: both dates whole in every widget and size`, () => {
        const bad: string[] = [];
        for (const day of DAYS) {
          const s = snap(day, lang, font);
          for (const name of NAMES)
            for (const z of sizesOf(name)) {
              const all = texts(buildWidgetTree(renderWidgetFor(name, s, z)), z.width);
              const where = `${name} ${z.width}×${z.height} ${s.dates.short}`;
              // A long month name may take two lines: the lines read in order.
              const read = all.map((t) => t.text).join(' ');
              if (!read.includes(s.dates.hijri)) bad.push(`${where}: no Hijri date`);
              if (!read.includes(s.dates.dayMonth)) bad.push(`${where}: no Gregorian date`);
              const part = (t: string) => t.length >= 3 && (s.dates.hijri.includes(t) || s.dates.dayMonth.includes(t));
              const dated = all.filter((t) => t.text.includes(s.dates.hijri) || t.text.includes(s.dates.dayMonth) || t.text === s.dates.hijriYear || part(t.text));
              const times = all.filter((t) => s.prayers.some((p) => p.time.startsWith(t.text) && t.text.length >= 4));
              const check = (t: (typeof all)[number], ems: number) => {
                if (t.truncate) bad.push(`${where}: «${t.text}» may be cut`);
                if (!(t.fs >= 9)) bad.push(`${where}: «${t.text}» at ${t.fs} dp`);
                if (ems * t.fs > t.avail + 0.5) bad.push(`${where}: «${t.text}» ${Math.round(ems * t.fs)} dp in ${Math.round(t.avail)}`);
              };
              for (const t of dated) check(t, name === WIDGET_NAMES.times || name === WIDGET_NAMES.all ? boldEms(t.text, 0.5) : dateEms(t.text));
              // The times by the bold face's own digits (timeEms): half an em a letter called «١١:٤٠» 70 dp where it is 49.
              for (const t of times) check(t, timeEms(t.text));
            }
        }
        expect(bad).toEqual([]);
      });

  it('keeps the live countdown beside the dates in every prayer widget and the dashboard', () => {
    const bad: string[] = [];
    const flat = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flat)];
    for (const lang of LANGS)
      for (const font of [1, 1.3]) {
        const s = snap(DAYS[0], lang, font);
        for (const name of [...(Object.values(PRAYER_WIDGET_NAMES) as string[]), WIDGET_NAMES.times, WIDGET_NAMES.board])
          for (const z of sizesOf(name)) {
            // «أ» squeezed to 180 dp in German and Portuguese on a day of Jumada al-Akhirah: the Hijri date
            // takes three lines there and the countdown gives way (the date never does).
            if (z.width < 250 && (lang === 'de' || lang === 'pt') && name === PRAYER_WIDGET_NAMES.wide) continue;
            const tree = buildWidgetTree(renderWidgetFor(name, s, z));
            if (!flat(tree).some((n) => (n.props.clickActionData as { countdownTo?: number } | undefined)?.countdownTo)) bad.push(`${lang} ×${font} ${name} ${z.width}×${z.height}`);
          }
      }
    expect(bad).toEqual([]);
  });

  it('falls back from the long line to the short one, then to two lines, never below 9 dp', () => {
    const s = snap(DAYS[0], 'ar', 1);
    expect(datesFit(s, 400, 12, true).lines).toEqual([s.dates.line]);
    expect(datesFit(s, 200, 12, true).lines).toEqual([s.dates.short]);
    const two = datesFit(s, 90, 12, true);
    expect(two.lines).toEqual([s.dates.hijri, s.dates.dayMonth]);
    expect(two.fs).toBeGreaterThanOrEqual(9);
  });
});
