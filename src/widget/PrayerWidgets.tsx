/**
 * The five «الصلاة القادمة» widgets (Mohamed, 20 Dec; board أ/ب/ج, all three wanted, and «المواقيت والقوس»):
 *   - PrayerWide  (4×2; redrawn 22 Dec, board «prayerwide», ج): the next prayer large, a small dome, the five prayers in a row.
 *   - PrayerLine  (4×2; 22 Dec, the same board, ب «خط اليوم»): a straight line with the prayers on it and the sun or moon on its way.
 *   - PrayerList  (ب, 4×3): the next prayer, its time and countdown; the arc over a list of six.
 *   - PrayerArc   (ج, 4×3): the arc the full width on top, the next prayer, a grid of six.
 *   - PrayerTimes (2×3, «وكمان ده», 18:54): option ب's left column alone — the arc over the six times,
 *     with a small shield in its top corner.
 * In every one: the temperature in the middle of the arc above the ground line, whose ends say
 * «شروق» and «غروب»; the shield with the morning and evening azkar (the next reminder, or «قُرئت»),
 * the shield full when both are read. A tap on the shield or an azkar line opens that session's
 * azkar (muslimshield://azkar/m|e; while the azkar reminder taps, the app's own rule opens its
 * session); a tap anywhere else opens the app on the prayer times. The countdown is the native
 * Chronometer slot (patches/react-native-android-widget): it ticks every second; the rest is
 * redrawn at each prayer and every few minutes.
 */
import type { ReactElement } from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import type { Snapshot } from '../domain/snapshot';
import { weatherOver, wordsClip, wxFaint, wxOf, wxRays, wxToneOf, type Rect } from '../art/weatherOver';
import type { AzkarDayLine } from '../domain/azkarDay';
import { isRtl, type SessionKind } from '../domain/types';
import { fmt } from '../i18n/format';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import { shieldSvg } from './svg';
import { moonReach, sunReach } from '../art/discPlace';
import { domeSvg, moonSvg, moonTrail, planDome, SUN_GOLD, sunIcon } from '../art/sky';
import { ARC_MIN_H, arcGeometry, arcPoint, discFor, discRadius, prayerArcSvg, type ArcGeometry } from './prayerArt';
import { AMBER, bareTime, boldEms, cardBackground, sunriseName, countEms, datesFit, datesH, DatesLines, fitSize, LINE_EM, textEms, timeEms, type DatesFit, type WidgetSize } from './ShieldWidgets';

export const PRAYER_WIDGET_NAMES = { wide: 'PrayerWide', list: 'PrayerList', arc: 'PrayerArc', times: 'PrayerTimes', line: 'PrayerLine' } as const;

/** Opens a session's azkar (AppShell, useAppLinks). */
export const azkarUri = (kind: SessionKind) => `muslimshield://azkar/${kind}`;

/** The «بعد ٥٢ دقيقة» line is redrawn at least this often (the countdown itself ticks every second). */
export const PRAYER_WIDGET_REFRESH_MS = 5 * 60_000;

const BOLD = 'IBMPlexSansArabicBold';
const REGULAR = 'IBMPlexSansArabic';

/** The colours of the snapshot's look (Settings → الودجتات, domain/widgetLook). */
function pal(s: Snapshot) {
  const L = s.look;
  return {
    text: L.text as ColorProp,
    soft: L.muted as ColorProp,
    chip: L.panel as ColorProp,
    gold: L.accent as ColorProp,
    pill: L.pill as ColorProp,
    pillText: L.pillText as ColorProp,
    countdown: L.countdown,
  };
}
const READ = '#7BD99A';
const MISSED = '#F0A39C';
const CLEAR: ColorProp = '#00000000';

const line = (size: number) => Math.ceil(size * LINE_EM);
const rtlOf = (s: Snapshot) => isRtl(s.lang);
/** Children in reading order: Arabic rows run right to left. */
const ordered = (s: Snapshot, items: ReactElement[]) => (rtlOf(s) ? [...items].reverse() : items);

/** Redraw at the next change of the picture, and at least every few minutes for «بعد…». */
export function prayerRefreshAt(s: Snapshot): number {
  const built = s.builtAtMs ?? Date.now();
  return Math.min(s.refreshAtMs, built + PRAYER_WIDGET_REFRESH_MS) + 1500;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * The box the launcher gave the widget (widgetInfo.width/height in dp, again on every resize), or the
 * designed one. Every part below is sized from it, so the content fills the box on a small phone and
 * on a large one (Mohamed, 20 Dec 22:57: the empty bands and the small text).
 */
function boxOf(size: WidgetSize | undefined, w0: number, h0: number) {
  const W = size && size.width > 0 ? size.width : w0;
  const H = size && size.height > 0 ? size.height : h0;
  const pad = clamp(Math.round(Math.min(W, H) * 0.065), 7, 14);
  return { W, H, pad, iw: W - 2 * pad, ih: H - 2 * pad };
}

const urgentOf = (s: Snapshot) => s.azkarAlert.level === 'urgent' && s.azkarAlert.endsAtMs !== null;

/**
 * The native countdown (amber while the azkar time runs out). With its seconds switched off
 * (Settings → الودجتات) the time left in hours and minutes, redrawn each minute.
 */
function Countdown({ s, width, size, color }: { s: Snapshot; width: number; size: number; color?: string }) {
  const urgent = urgentOf(s);
  const c = pal(s);
  if (!urgent && s.show && !s.show.seconds) {
    return (
      <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} accessibilityLabel={s.next.countdown} style={{ width, height: Math.round(size * 1.3), alignItems: 'center', justifyContent: 'center' }}>
        <TextWidget allowFontScaling={false} text={s.next.left} maxLines={1} style={{ fontSize: fitSize(s.next.left, width, size), color: (color ?? c.countdown) as ColorProp, fontFamily: BOLD, fontWeight: 'bold' }} />
      </FlexWidget>
    );
  }
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      clickActionData={{
        countdownTo: urgent ? s.azkarAlert.endsAtMs! : s.next.atMs,
        color: urgent ? AMBER : (color ?? c.countdown),
        size,
        ...(urgent ? { flash: true } : {}),
        refreshAt: prayerRefreshAt(s),
      }}
      accessibilityLabel={urgent ? s.azkarAlert.endsLabel : s.next.countdown}
      style={{ width, height: Math.round(size * 1.3) }}
    />
  );
}

/**
 * How the next prayer's block fits its box: the name's size, and whether the date over it and the
 * countdown under it fit too; `raw` how the rawatib line goes under them.
 */
type HeadFit = { readonly n: number; readonly date: DatesFit | null; readonly sub: boolean; readonly full: boolean; readonly raw: RawFit };

const smOf = (n: number) => clamp(Math.round(n * 0.46), 10, 17);
/** The live countdown under the name: bold, a little over half the name's size. */
const liveOf = (n: number) => clamp(Math.round(n * 0.62), 11, 24);
/** The next prayer's time beside its name, smaller. */
const timeOf = (n: number) => Math.max(10, Math.round(n * 0.6));
const showOf = (s: Snapshot) => s.show ?? { temp: true, seconds: true, azkar: true, date: true, next: true, mark: true };

/** The name and, beside it, its time (Mohamed, 20 Dec 23:14), in em of the name's size. */
function nameEms(s: Snapshot): number {
  return textEms(s.next.name, 0.5) + (showOf(s).next ? 0.4 + 0.6 * timeEms(s.next.time) : 0);
}

/**
 * The biggest name (with its time beside it) that fits `width` × `height`, never above `cap`; the
 * dates over it and the live countdown under it. The dates take the place of «الصلاة القادمة»
 * (Mohamed, 20 Dec 23:14) and are never left out (21 Dec 07:31): the name gives way down to 10 dp
 * first, then the countdown. `full` says whether everything asked for fits.
 */
function headFit(s: Snapshot, width: number, height: number, cap: number): HeadFit {
  const show = showOf(s);
  const fitN = Math.max(9, Math.min(Math.round(cap), Math.floor(width / nameEms(s))));
  // The dates a little under the name's size; at 9 dp when the room is short.
  const dateAt = (n: number, small = false) => (show.date ? datesFit(s, width, small ? 9 : smOf(n), true) : null);
  const need = (n: number, sub: boolean, small: boolean) => line(n) + ((d) => (d ? datesH(d) : 0))(dateAt(n, small)) + (sub ? Math.round(liveOf(n) * 1.3) : 0);
  const best = (sub: boolean, least: number, small = false): HeadFit | null => {
    let n = fitN;
    while (n > least && need(n, sub, small) > height) n -= 1;
    return n >= least && need(n, sub, small) <= height ? { n, date: dateAt(n, small), sub, full: sub === show.next, raw: NO_RAW } : null;
  };
  const d9 = dateAt(10, true);
  const forced = clamp(Math.min(fitN, Math.floor((height - (d9 ? datesH(d9) : 0)) / LINE_EM)), 10, 99);
  const fit = best(show.next, 13) ?? best(show.next, 10) ?? best(show.next, 10, true) ?? best(false, 10, true) ?? { n: forced, date: d9, sub: false, full: !show.next, raw: NO_RAW };
  // The rawatib line in the room left once everything else fits (21 Dec): the name gives up to a
  // fifth of its size for it, never under 13; else it is left out.
  if (!fit.full || !s.rawatib) return fit;
  const used = (n: number) => line(n) + (fit.date ? datesH(fit.date) : 0) + (fit.sub ? Math.round(liveOf(n) * 1.3) : 0);
  for (let n = fit.n; n >= Math.max(13, Math.round(fit.n * 0.8)); n -= 1) {
    const raw = rawatibFit(s, width, height - used(n), n);
    if (raw.fs) return { ...fit, n, raw };
  }
  return fit;
}

/** How the rawatib line is drawn: its size and its lines (0 and none: left out). */
type RawFit = { readonly fs: number; readonly lines: readonly string[] };
const NO_RAW: RawFit = { fs: 0, lines: [] };

/**
 * The rawatib line in `width` × `room`: as large as the dates (never under 10), on one line, else its
 * title over its words; left out when neither fits whole.
 */
function rawatibFit(s: Snapshot, width: number, room: number, n: number): RawFit {
  const r = s.rawatib;
  if (!r) return NO_RAW;
  const fits = (lines: string[], fs: number) => lines.every((l) => textEms(l, 0.5) * fs + 2 <= width) && lines.length * line(fs) <= room;
  for (let fs = smOf(n); fs >= 10; fs -= 1) {
    if (fits([r.line], fs)) return { fs, lines: [r.line] };
    if (fits([r.title, r.body], fs)) return { fs, lines: [r.title, r.body] };
  }
  return NO_RAW;
}

/** The rawatib line («سنة الظهر: أربع قبلها وركعتان بعدها»), muted, each of its lines whole. */
function RawatibLines({ s, fit }: { s: Snapshot; fit: RawFit }) {
  const c = pal(s);
  return (
    <FlexWidget style={{ flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
      {fit.lines.map((l, i) => (
        <TextWidget key={i} allowFontScaling={false} text={l} maxLines={1} style={{ fontSize: fit.fs, color: c.soft, fontFamily: BOLD, fontWeight: 'bold' }} />
      ))}
    </FlexWidget>
  );
}

/** The dates, then the next prayer's name (bold, as big as the box allows) with its time, then the live countdown. */
function Head({ s, width, fit }: { s: Snapshot; width: number; fit: HeadFit }) {
  const c = pal(s);
  const show = showOf(s);
  const items: ReactElement[] = [];
  if (fit.date) items.push(<DatesLines key="l" d={fit.date} color={c.gold} align={rtlOf(s) ? 'flex-end' : 'flex-start'} />);
  const tf = timeOf(fit.n);
  items.push(
    <FlexWidget key="n" style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(s, [
        <TextWidget key="n" allowFontScaling={false} text={s.next.name} maxLines={1} style={{ fontSize: fit.n, color: c.text, fontFamily: BOLD, fontWeight: 'bold' }} />,
        ...(show.next
          ? [
              <FlexWidget key="g" style={{ width: Math.round(fit.n * 0.3) }} />,
              <TextWidget key="t" allowFontScaling={false} text={s.next.time} maxLines={1} style={{ fontSize: tf, color: c.text, fontFamily: BOLD, fontWeight: 'bold' }} />,
            ]
          : []),
      ])}
    </FlexWidget>,
  );
  if (fit.sub) {
    const cd = Math.max(10, Math.min(liveOf(fit.n), Math.floor(width / countEms(s))));
    items.push(<Countdown key="c" s={s} width={Math.min(width, Math.round(cd * countEms(s)))} size={cd} />);
  }
  if (fit.raw.fs) items.push(<RawatibLines key="r" s={s} fit={fit.raw} />);
  return <FlexWidget style={{ flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start', width }}>{items}</FlexWidget>;
}

/** «قُرئت», the reminder's time, «حان وقتها» or «لم تُقرأ». */
export function azkarValue(s: Snapshot, l: AzkarDayLine): string {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  if (l.state === 'read') return T.read;
  if (l.state === 'now') return T.now;
  if (l.state === 'missed') return T.missed;
  return l.atMs === null ? '' : fmt(s.lang).clock(new Date(l.atMs));
}

const azkarLines = (s: Snapshot, compact: boolean) => (compact ? [s.azkarDay.show] : [s.azkarDay.m, s.azkarDay.e]);
/** The shield as tall as its lines. */
/** The day's azkar as a percentage, written inside every shield (Mohamed, 21 Dec 07:31). */
const dayPercent = (s: Snapshot) => fmt(s.lang).percent(s.azkarDay.percent);
/** A shield is never under 27 × 30 dp, so its percentage reads at 9 dp or more. */
const SHIELD_MIN_H = 30;
const shieldH = (fs: number, compact: boolean) => Math.max(SHIELD_MIN_H, compact ? Math.round(line(fs) * 1.05) : 2 * line(fs));
const shieldW = (fs: number, compact: boolean) => Math.round((shieldH(fs, compact) * 120) / 134);

/** The biggest size (never above `cap`, never under 10) at which the shield and its azkar lines fit `width` × `height`. */
function azkarEms(s: Snapshot, compact: boolean): number {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  return Math.max(...azkarLines(s, compact).map((l) => textEms(T.session[l.kind], 0.5) + textEms(azkarValue(s, l), 0.5))) + 1.5;
}

/** Whether the shield and its azkar lines fit `width` at `fs` (else they go to the sky's corner, never over the times). */
const azkarFits = (s: Snapshot, width: number, fs: number, compact: boolean) => shieldW(fs, compact) + 6 + azkarEms(s, compact) * fs <= width;

function azkarFs(s: Snapshot, width: number, height: number, cap: number, compact: boolean): number {
  const ems = azkarEms(s, compact);
  let fs = Math.round(cap);
  while (fs > 10 && (shieldW(fs, compact) + 6 + ems * fs > width || shieldH(fs, compact) > height)) fs -= 1;
  return fs;
}

function AzkarLine({ s, l, fs }: { s: Snapshot; l: AzkarDayLine; fs: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const c = pal(s);
  const dot = l.state === 'read' ? READ : l.state === 'missed' ? MISSED : c.gold;
  const value = azkarValue(s, l);
  const d = Math.round(fs * 0.55);
  return (
    <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(l.kind) }} accessibilityLabel={T.openAzkar(T.session[l.kind], value)} style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(s, [
        <FlexWidget key="d" style={{ width: d, height: d, borderRadius: d, backgroundColor: dot }} />,
        <FlexWidget key="g" style={{ width: Math.round(fs * 0.35) }} />,
        <TextWidget key="n" allowFontScaling={false} text={T.session[l.kind]} maxLines={1} style={{ fontSize: fs, color: c.soft, fontFamily: BOLD, fontWeight: 'bold' }} />,
        <FlexWidget key="g2" style={{ width: Math.round(fs * 0.35) }} />,
        <TextWidget key="v" allowFontScaling={false} text={value} maxLines={1} style={{ fontSize: fs, color: l.state === 'read' ? c.text : c.gold, fontFamily: BOLD, fontWeight: 'bold' }} />,
      ])}
    </FlexWidget>
  );
}

/** The shield (full when both sessions are read) and the azkar lines beside it; `compact` shows only the next session's. */
function Azkar({ s, fs, compact = false }: { s: Snapshot; fs: number; compact?: boolean }) {
  const d = s.azkarDay;
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const w = shieldW(fs, compact);
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(s, [
        <FlexWidget key="s" clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(d.show.kind) }} accessibilityLabel={T.openAzkar(T.session[d.show.kind], azkarValue(s, d.show))}>
          <SvgWidget svg={shieldSvg(d.percent, w, s.theme, dayPercent(s))} style={{ width: w, height: Math.round((w * 134) / 120) }} />
        </FlexWidget>,
        <FlexWidget key="g" style={{ width: 6 }} />,
        <FlexWidget key="l" style={{ flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
          {azkarLines(s, compact).map((l) => (
            <AzkarLine key={l.kind} s={s} l={l} fs={fs} />
          ))}
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
}

/**
 * The words of the arc, as `Sky` lays them out, and the boxes their letters take (21 Dec 00:20): the
 * temperature sits inside the arch, under the sun's path and clear of the sun or the moon wherever
 * it stands; where the arch is too low for that, it goes down to the band under the horizon, between
 * «شروق» and «غروب». The labels' letters stay whole under the horizon line, which the sun and the
 * moon never pass below, so no word is ever under the disc.
 */
export function skyWords(s: Snapshot, width: number, height: number, disc = discRadius(height)) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const w = s.weather;
  // A letter's ink is about 1.2 em tall, centred in its line (LINE_EM, with the font's padding).
  const ink = (size: number, mid: number, x: number, wd: number): Rect => ({ x: x - 2, y: mid - 0.6 * size - 1, w: wd + 4, h: 1.2 * size + 2 });
  // Digits and the degree sign run about 0.62 em each in bold; the condition is 0.78 of their size.
  const widthAt = (size: number, cond: boolean) => (w ? w.deg.length * 0.62 * size + (cond ? 4 + textEms(w.cond, 0.5) * Math.max(9, Math.round(size * 0.78)) : 0) : 0);
  const labels = (g: ArcGeometry, size: number): Rect[] => {
    const mid = (g.base + height) / 2;
    const sw = textEms(T.sunrise, 0.5) * size;
    const ew = textEms(T.sunset, 0.5) * size;
    return [ink(size, mid, 4, sw), ink(size, mid, width - 4 - ew, ew)];
  };
  const labelOf = (g: ArcGeometry) => clamp(Math.floor((height - g.base - 4) / 1.2), 9, 14);

  // In the arch: as large as fits under the path, a disc's ink (with the sun's rays) and a little room away.
  const g = arcGeometry(width, height, undefined, disc);
  const tall = Math.min(26, Math.round(height * 0.22));
  // The disc's whole reach (its glow included) and a dp of air: the sun passes over the words, never on
  // them; failing that at its full size, a smaller sun (radius 3) passes over them (21 Dec 07:23).
  const fitIn = (cond: boolean, disc: number) => {
    const gd = arcGeometry(width, height, undefined, disc);
    const reach = sunReach(disc) + 1;
    const path = Array.from({ length: 61 }, (_, i) => arcPoint(gd, i / 60));
    const clearOfPath = (r: Rect) => path.every((p) => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h)) >= reach);
    for (let size = tall; size >= 10; size -= 1) {
      const tw = widthAt(size, cond);
      if (tw > (gd.right - gd.left) * 0.9) continue;
      const pad = Math.max(0, Math.round(3 - 0.22 * size));
      // The row sits on the arch's floor; its letters end about 0.22 em above the row's bottom.
      const bottom = g.base - pad - 0.22 * size + 1;
      const rect = ink(size, bottom - 0.6 * size, (width - tw) / 2, tw);
      if (clearOfPath(rect)) return { size, cond, pad, rect };
    }
    return null;
  };
  // The condition beside the degrees unless it makes them small (under 13, or under 0.8 of the degrees alone).
  const choose = (disc: number) => {
    const alone = w ? fitIn(false, disc) : null;
    const both = w ? fitIn(true, disc) : null;
    return both && (!alone || both.size >= Math.max(13, alone.size * 0.8)) ? both : alone;
  };
  // «شروق» and «غروب» only where both fit whole at the horizon's ends (a narrow arc leaves them out rather than cut them).
  const endsFit = (size: number, middle: number) => (textEms(T.sunrise, 0.5) + textEms(T.sunset, 0.5)) * size + middle + 16 <= width;
  const pick = choose(disc) ?? choose(Math.min(3, disc));
  if (pick) {
    const labelSize = endsFit(labelOf(g), 0) ? labelOf(g) : 0;
    return { inArch: true, g, ground: height - g.base, labelSize, tempSize: pick.size, condSize: Math.max(9, Math.round(pick.size * 0.78)), cond: pick.cond, pad: pick.pad, rects: [pick.rect, ...(labelSize ? labels(g, labelSize) : [])] };
  }
  if (!w) {
    const labelSize = endsFit(labelOf(g), 0) ? labelOf(g) : 0;
    return { inArch: true, g, ground: height - g.base, labelSize, tempSize: 0, condSize: 0, cond: false, pad: 0, rects: labelSize ? labels(g, labelSize) : [] };
  }
  // Under the horizon, one row: «شروق», the temperature, «غروب»; the band as tall as its words.
  const ground = clamp(Math.round(height * 0.34), 16, 30);
  const gs = arcGeometry(width, height, ground);
  const size = clamp(Math.floor((ground - 4) / 1.2), 9, 16);
  // The ends' words only when the temperature still fits whole between them.
  const withEnds = 2 * Math.max(textEms(T.sunrise, 0.5), textEms(T.sunset, 0.5)) * size + 20 + widthAt(9, false) <= width;
  const ends = withEnds ? labels(gs, size) : [];
  const room = withEnds ? width - 2 * (Math.max(ends[0].w, ends[1].w) + 10) : width - 8;
  const cond = widthAt(size, true) <= room;
  const tempSize = cond ? size : clamp(Math.floor(room / Math.max(1, w.deg.length * 0.62)), 9, size);
  const tw = widthAt(tempSize, cond);
  const rect = ink(tempSize, (gs.base + height) / 2, (width - tw) / 2, tw);
  return { inArch: false, g: gs, ground, labelSize: withEnds ? size : 0, tempSize, condSize: Math.max(9, Math.round(tempSize * 0.78)), cond, pad: 0, rects: [rect, ...ends] };
}

/** The arc over its ground, the temperature in its arch (or under the horizon), «شروق» and «غروب» at the horizon's ends; all sized from the arc's box. */
function Sky({ s, width, height, disc, over = [] }: { s: Snapshot; width: number; height: number; disc: number; over?: readonly Rect[] }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const c = pal(s);
  const { inArch, g, ground, labelSize, tempSize, condSize, cond: condFits, pad, rects } = skyWords(s, width, height, disc);
  const w = s.weather;
  const hits = (r: Rect) => over.some((o) => o.x < r.x + r.w && r.x < o.x + o.w && o.y < r.y + r.h && r.y < o.y + o.h);
  // The condition gives way when the shield in the corner would touch it (the degrees, narrower, stay).
  const cond = condFits && !(w && rects.length && hits(rects[0]));
  const temp = w ? (
    <FlexWidget accessibilityLabel={w.a11y} style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(s, [
        <TextWidget key="d" allowFontScaling={false} text={w.deg} maxLines={1} style={{ fontSize: tempSize, color: c.text, fontFamily: BOLD, fontWeight: 'bold' }} />,
        ...(cond
          ? [
              <FlexWidget key="g" style={{ width: 4 }} />,
              <TextWidget key="c" allowFontScaling={false} text={w.cond} maxLines={1} style={{ fontSize: condSize, color: c.soft, fontFamily: BOLD, fontWeight: 'bold' }} />,
            ]
          : []),
      ])}
    </FlexWidget>
  ) : null;
  // A word at the horizon's end under the shield (a short arc with the shield in its corner) is left out.
  const clear = (text: string, atStart: boolean) => {
    const w = textEms(text, 0.5) * labelSize;
    const r = { x: atStart ? 4 : width - 4 - w, y: g.base, w, h: height - g.base };
    return !hits(r);
  };
  const label = (text: string) =>
    labelSize && clear(text, text === T.sunrise) ? <TextWidget allowFontScaling={false} text={text} maxLines={1} style={{ fontSize: labelSize, color: c.soft, fontFamily: BOLD, fontWeight: 'bold' }} /> : <FlexWidget style={{ width: 1, height: 1 }} />;
  return (
    <OverlapWidget style={{ width, height }}>
      <SvgWidget
        svg={prayerArcSvg(s.sky, width, height, { line: s.look.line, ground: s.look.ground, horizon: s.look.accent }, wxOf(s.weather?.kind, s.weather?.dim), { avoid: [...rects, ...over], ground, tone: wxToneOf(s.look.id, s.theme), disc })}
        style={{ width, height }}
      />
      {/* The temperature in the arch, on the ground line, under the sun's path. */}
      {temp && inArch ? (
        <FlexWidget style={{ width, height: g.base, flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: pad }}>
          {temp}
        </FlexWidget>
      ) : (
        <FlexWidget style={{ width: 1, height: 1 }} />
      )}
      {/* The horizon's ends: it rises on the left and sets on the right, whatever the language; a low arch has the temperature between them. */}
      <FlexWidget style={{ width, height, flexDirection: 'column', justifyContent: 'flex-end' }}>
        <FlexWidget style={{ width, height: height - g.base, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }}>
          <FlexWidget style={{ flex: 1, alignItems: 'flex-start' }}>{label(T.sunrise)}</FlexWidget>
          {temp && !inArch ? temp : <FlexWidget style={{ width: 1, height: 1 }} />}
          <FlexWidget style={{ flex: 1, alignItems: 'flex-end' }}>{label(T.sunset)}</FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}

/** The shield beside the header of «المواقيت والقوس» when the arc gives way. */
const SIDE_SHIELD_W = 27;
function SideShield({ s }: { s: Snapshot }) {
  const d = s.azkarDay;
  const T = PRAYER_WIDGET_TEXT[s.lang];
  return (
    <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(d.show.kind) }} accessibilityLabel={T.openAzkar(T.session[d.show.kind], azkarValue(s, d.show))}>
      <SvgWidget svg={shieldSvg(d.percent, SIDE_SHIELD_W, s.theme, dayPercent(s))} style={{ width: SIDE_SHIELD_W, height: Math.round((SIDE_SHIELD_W * 134) / 120) }} />
    </FlexWidget>
  );
}

/** The small shield's width in a sky `height` tall (its height is 134/120 of it). */
const skyShieldW = (height: number) => clamp(Math.round(height * 0.3), 27, 30);

/**
 * The sky, with the azkar's small shield in its top start corner when `shield` (as «المواقيت
 * والقوس» has it, and the other widgets when their head has no room for the azkar line beside the
 * dates and the countdown): half per session, full when both are read; a tap opens the azkar.
 */
function SkyShield({ s, width, height, shield, disc }: { s: Snapshot; width: number; height: number; shield: boolean; disc: number }) {
  if (!shield) return <Sky s={s} width={width} height={height} disc={disc} />;
  const d = s.azkarDay;
  const sw = skyShieldW(height);
  const sh = Math.round((sw * 134) / 120);
  return (
    <OverlapWidget style={{ width, height }}>
      {/* The sun and the moon keep clear of the shield too. */}
      <Sky s={s} width={width} height={height} disc={disc} over={[{ x: rtlOf(s) ? width - sw : 0, y: 0, w: sw, h: sh }]} />
      <FlexWidget style={{ width, flexDirection: 'row', justifyContent: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
        <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(d.show.kind) }} accessibilityLabel={PRAYER_WIDGET_TEXT[s.lang].openAzkar(PRAYER_WIDGET_TEXT[s.lang].session[d.show.kind], azkarValue(s, d.show))}>
          <SvgWidget svg={shieldSvg(d.percent, sw, s.theme, dayPercent(s))} style={{ width: sw, height: sh }} />
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}

type Row = { id: string; name: string; time: string; atMs: number; isNext: boolean; quiet: boolean };
function rowsOf(s: Snapshot, sunrise: boolean): Row[] {
  return s.prayers.flatMap((p) => {
    const row = { id: p.id, name: p.name, time: p.time, atMs: p.atMs ?? 0, isNext: p.isNext, quiet: false };
    return p.id === 'fajr' && sunrise ? [row, { id: 'sunrise', name: s.sunrise.name, time: s.sunrise.time, atMs: s.sunrise.atMs, isNext: false, quiet: true }] : [row];
  });
}

/** The prayers side by side in columns: which rows, how written and how far apart, so every one is whole. */
function columnsFit(s: Snapshot, sunrise: boolean, width: number, wantTime: number, rows: 1 | 2 = 1) {
  // Every name and time whole at 9 dp at least (21 Dec: «٤:٠٦ …» was cut): sunrise gives way first,
  // then «ص»/«م», then the gaps between the chips narrow. Names in Latin letters at 0.55 em (measured).
  const colOf = (n: number, gap: number) => (width - gap * (Math.ceil(n / rows) - 1)) / Math.ceil(n / rows);
  const fits = (list: Row[], gap: number) => list.every((r) => timeEms(r.time) * 9 <= colOf(list.length, gap) - 2 && boldEms(r.name) * 9 <= colOf(list.length, gap) - 2);
  const bare = (list: Row[]) => list.map((r) => ({ ...r, time: bareTime(r.time) }));
  const named = (list: Row[]) => list.map((r) => (r.quiet ? { ...r, name: sunriseName(s, colOf(list.length, 3) - 2) } : r));
  const tries = [3, 1].flatMap((gap) => [named(rowsOf(s, sunrise)), rowsOf(s, false)].flatMap((l) => [{ l, gap }, { l: bare(l), gap }]));
  const found = tries.find((t) => fits(t.l, t.gap));
  const { l, gap } = found ?? tries[tries.length - 1];
  // Whole, but clearly smaller than the height allows because of «ص»/«م»: they are left out (24 Dec, as panelFit).
  const timesAt = (list: Row[]) => Math.min(wantTime, ...list.map((r) => Math.floor((colOf(list.length, gap) - 4) / timeEms(r.time))));
  const all = timesAt(bare(l)) >= timesAt(l) * 1.25 ? bare(l) : l;
  // Still too narrow (five Latin names on a widget squeezed to 180 dp): Android shrinks each name to its chip, never cuts it.
  const squeeze = !found;
  const per = Math.ceil(all.length / rows);
  const colW = colOf(all.length, gap);
  return { all, gap, colW, per, squeeze };
}

/** One size for the prayers' names; a long word for sunrise is written smaller by itself, never shrinking theirs. */
function columnNames(all: readonly Row[], room: number, cap: number) {
  const at = (list: readonly Row[]) => Math.max(9, Math.min(cap, ...list.map((r) => Math.floor(room / boldEms(r.name)))));
  const nameFs = at(all.filter((r) => !r.quiet));
  return { nameFs, quietFs: Math.min(nameFs, at(all.filter((r) => r.quiet))) };
}

/** A prayer's name over its time; sunrise's smaller word in a box as tall as the others', so its time stays on their line. */
function ColumnName({ r, nameFs, quietFs, colW, squeeze, color }: { r: Row; nameFs: number; quietFs: number; colW: number; squeeze: boolean; color: ColorProp }) {
  const name = (
    <TextWidget
      allowFontScaling={false}
      text={r.name}
      maxLines={1}
      style={{ ...(squeeze ? { adjustsFontSizeToFit: true, width: Math.floor(colW) - 2, height: line(nameFs), textAlign: 'center' as const } : {}), fontSize: r.quiet ? quietFs : nameFs, color, fontFamily: r.quiet ? REGULAR : BOLD, fontWeight: r.quiet ? 'normal' : 'bold' }}
    />
  );
  return r.quiet && quietFs < nameFs && !squeeze ? <FlexWidget style={{ height: line(nameFs), justifyContent: 'center' }}>{name}</FlexWidget> : name;
}

/**
 * The prayers as chips filling `width` × `height`, in one row or two (a grid of three when tall), the
 * next one gold. The names and times are as big as a chip allows.
 */
function Chips({ s, sunrise, width, height, rows = 1 }: { s: Snapshot; sunrise: boolean; width: number; height: number; rows?: 1 | 2 }) {
  const f = s.font ?? 1;
  const roomAt = (g: number) => ((height - g * (rows - 1)) / rows - 4) / LINE_EM;
  const { all, gap, colW, per, squeeze } = columnsFit(s, sunrise, width, Math.min(Math.floor(roomAt(3) * 0.55), Math.round(20 * f)), rows);
  const chipH = (height - gap * (rows - 1)) / rows;
  const room = roomAt(gap);
  const { nameFs, quietFs } = columnNames(all, colW - 4, Math.min(Math.floor(room * 0.45), Math.round(17 * f)));
  // The times by their own glyphs' widths (21 Dec: «٧:٥٨ ص» in Frankfurt overran its chip).
  const timeFs = Math.max(9, Math.min(...all.map((r) => Math.floor((colW - 4) / timeEms(r.time))), Math.floor(room * 0.55), Math.round(20 * f)));
  const radius = clamp(Math.round(chipH * 0.22), 8, 14);
  const c = pal(s);
  const chip = (r: Row, i: number) => (
    <FlexWidget
      key={r.id}
      style={{ flex: 1, height: 'match_parent', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginLeft: i ? gap / 2 : 0, marginRight: i < per - 1 ? gap / 2 : 0, borderRadius: radius, backgroundColor: r.isNext ? c.pill : c.chip }}
    >
      <ColumnName r={r} nameFs={nameFs} quietFs={quietFs} colW={colW} squeeze={squeeze} color={r.isNext ? c.pillText : c.soft} />
      <TextWidget allowFontScaling={false} text={r.time} maxLines={1} style={{ fontSize: timeFs, color: r.isNext ? c.pillText : c.text, fontFamily: BOLD, fontWeight: 'bold' }} />
    </FlexWidget>
  );
  const lines = Array.from({ length: rows }, (_, j) => all.slice(j * per, (j + 1) * per));
  return (
    <FlexWidget style={{ flexDirection: 'column', width, height }}>
      {lines.map((items, j) => (
        <FlexWidget key={j} style={{ flexDirection: 'row', width, height: Math.floor(chipH), marginTop: j ? gap : 0 }}>
          {ordered(s, items.map(chip))}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

const ROW_PAD = 8;
/** The biggest size (never above `cap`) at which every name and time fits a row of `width`. */
function timesFs(s: Snapshot, width: number, cap: number): number {
  return Math.min(...rowsOf(s, true).map((r) => fitSize(`${r.name}   ${r.time}`, width - 2 * ROW_PAD, Math.round(cap))));
}

/**
 * The arc on top and the six times under it to the bottom of the column: the times as big as the
 * width and height allow, the arc taking what is left (within its own limits).
 */
function arcOverTimes(s: Snapshot, width: number, height: number) {
  const f = s.font ?? 1;
  // Too short for six readable rows (a widget squeezed to 2×2 or 4×2 on a small launcher): sunrise goes.
  const sunrise = s.sunrise.showInWidget && Math.floor((height - Math.max(30, Math.round(height * 0.24)) - 4) / 6 / 1.45) >= 10;
  const n = sunrise ? 6 : 5;
  const want = Math.min(timesFs(s, width, 30), Math.round(f * clamp(height / 16, 12, 22)));
  const usual = sunrise ? Math.max(30, Math.round(height * 0.24)) : Math.max(26, Math.round(height * 0.22));
  // The arc never lower than a whole sun needs (21 Dec 07:23); the gap under it gives up what that takes.
  const skyMin = Math.max(ARC_MIN_H, usual);
  const top = Math.max(0, 4 - (skyMin - usual));
  const skyMax = Math.max(skyMin, Math.round(width * 0.62));
  const rowsFor = (sky: number) => Math.floor((height - sky - top) / n / 1.45);
  const skyH = clamp(height - top - n * Math.ceil(Math.min(want, rowsFor(skyMin)) * 1.8), skyMin, skyMax);
  return { skyH, rowFs: Math.max(9, Math.min(want, rowsFor(skyH))), top, sunrise, fits: rowsFor(skyH) >= 9 };
}

/** The times alone filling `height` (no arc over them): sunrise only when six rows stay at 10 dp or more. */
function timesOnly(s: Snapshot, width: number, height: number) {
  const f = s.font ?? 1;
  const sunrise = s.sunrise.showInWidget && Math.floor(height / 6 / 1.45) >= 10;
  const n = sunrise ? 6 : 5;
  const rows = Math.floor(height / n / 1.45);
  // Rows of 9 dp need about 1.55 em each to keep their letters clear of the card's rounded corner.
  return { rowFs: Math.max(9, Math.min(timesFs(s, width, 30), Math.round(f * clamp(height / 16, 12, 22)), rows)), sunrise, fits: Math.floor(height / n / 1.55) >= 9 };
}

/** The six times (with sunrise, when it fits) as a list filling the rest of its column, the next one on gold. */
function TimesList({ s, width, rowFs, top, sunrise, countdown = false }: { s: Snapshot; width: number; rowFs: number; top: number; sunrise: boolean; countdown?: boolean }) {
  const radius = clamp(Math.round(rowFs * 0.6), 6, 12);
  const c = pal(s);
  // With no room for the next prayer's own line, its row counts down in place of its time.
  const timeCell = (r: Row) =>
    countdown && r.isNext ? (
      <Countdown key="t" s={s} width={Math.min(Math.round(width * 0.5), Math.round(rowFs * countEms(s)))} size={rowFs} color={c.pillText as string} />
    ) : (
      <TextWidget key="t" allowFontScaling={false} text={r.time} maxLines={1} style={{ fontSize: rowFs, color: r.isNext ? c.pillText : c.text, fontFamily: BOLD, fontWeight: 'bold' }} />
    );
  return (
    <FlexWidget style={{ flex: 1, flexDirection: 'column', width, marginTop: top }}>
      {rowsOf(s, sunrise).map((r) => (
        <FlexWidget key={r.id} style={{ flex: 1, flexDirection: 'row', width, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: ROW_PAD, borderRadius: radius, backgroundColor: r.isNext ? c.pill : CLEAR }}>
          {ordered(s, [
            <TextWidget key="n" allowFontScaling={false} text={r.name} maxLines={1} style={{ fontSize: rowFs, color: r.isNext ? c.pillText : r.quiet ? c.soft : c.text, fontFamily: r.quiet ? REGULAR : BOLD, fontWeight: r.quiet ? 'normal' : 'bold' }} />,
            timeCell(r),
          ])}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** «حدِّد موقعك» in place of the prayers until a place is chosen, filling their space. */
function SetPlace({ s, width, fs }: { s: Snapshot; width: number; fs: number }) {
  const text = PRAYER_WIDGET_TEXT[s.lang].setPlace;
  const c = pal(s);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ flex: 1, width, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: c.chip, marginTop: 4 }}>
      <TextWidget allowFontScaling={false} text={text} maxLines={1} style={{ fontSize: fitSize(text, width - 12, fs), color: c.gold, fontFamily: BOLD, fontWeight: 'bold' }} />
    </FlexWidget>
  );
}

function card(s: Snapshot, pad: number) {
  return { width: 'match_parent' as const, height: 'match_parent' as const, ...cardBackground(s), borderRadius: 24, padding: pad };
}

/** The small shield beside the head: half per session, full when both are read; a tap opens the azkar. */
function HeadShield({ s, width }: { s: Snapshot; width: number }) {
  const d = s.azkarDay;
  const T = PRAYER_WIDGET_TEXT[s.lang];
  return (
    <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(d.show.kind) }} accessibilityLabel={T.openAzkar(T.session[d.show.kind], azkarValue(s, d.show))}>
      <SvgWidget svg={shieldSvg(d.percent, width, s.theme, dayPercent(s))} style={{ width, height: Math.round((width * 134) / 120) }} />
    </FlexWidget>
  );
}

/** The temperature in the small dome: as large as leaves the whole sun its way over it. */
function domeFit(s: Snapshot, width: number, height: number, disc: number) {
  const w = s.weather;
  const at = (size: number) => {
    const tw = w ? w.deg.length * 0.62 * size : 0;
    const words: Rect[] = w ? [{ x: (width - tw) / 2 - 2, y: height - 4 - 1.2 * size, w: tw + 4, h: 1.2 * size }] : [];
    return { size: w ? size : 0, words, dome: planDome(width, height, words, disc, 0) };
  };
  if (!w) return at(0);
  for (let size = clamp(Math.round(height * 0.34), 11, 28); size > 10; size -= 1) {
    const f = at(size);
    if (f.dome.r >= disc) return f;
  }
  return at(10);
}

/** Half an ellipse from horizon to horizon with the sun or tonight's moon on it, the temperature inside. */
function SmallDome({ s, width, height, disc }: { s: Snapshot; width: number; height: number; disc: number }) {
  const { size, words, dome } = domeFit(s, width, height, disc);
  const w = s.weather;
  return (
    <OverlapWidget style={{ width, height }}>
      <SvgWidget svg={domeSvg(s.sky, s.look.line, width, height, dome, s.theme === 'light', wxOf(w?.kind, w?.dim), words, wxToneOf(s.look.id, s.theme))} style={{ width, height }} />
      {w ? (
        <FlexWidget accessibilityLabel={w.a11y} style={{ width, height, flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: Math.max(0, Math.round(4 - 0.1 * size)) }}>
          <TextWidget allowFontScaling={false} text={w.deg} maxLines={1} style={{ fontSize: size, color: pal(s).text, fontFamily: BOLD, fontWeight: 'bold' }} />
        </FlexWidget>
      ) : (
        <FlexWidget style={{ width: 1, height: 1 }} />
      )}
    </OverlapWidget>
  );
}

/**
 * «الصلاة القادمة», 4×2 (board «prayerwide», design ج; Mohamed, 22 Dec): the dates, the next prayer
 * with its time and its live countdown, large; the shield; a small dome with the sun or the moon and
 * the temperature in it, no band under it; the five prayers as chips to the bottom.
 */
export function PrayerWide({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const box = boxOf(size, 368, 183);
  const f = s.font ?? 1;
  const show = showOf(s);
  const disc = discFor(box.H);
  const plan = (tight: number) => {
    // On a small widget the chips and the margins give way a step at a time, then the dome is narrower
    // (2), and on one too narrow for it (a 4×2 squeezed to 180 dp) it is left out (3).
    const pad = box.pad - (tight >= 2 ? 1 : 0);
    const iw = box.W - 2 * pad;
    const ih = box.H - 2 * pad;
    const gapV = tight >= 1 ? 2 : clamp(Math.round(ih * 0.04), 4, 8);
    const chipsH = tight >= 1 ? 34 : clamp(Math.round(ih * 0.37), 34, 130);
    const topH = ih - chipsH - gapV;
    const shieldW = show.azkar ? clamp(Math.round(topH * 0.4), SIDE_SHIELD_W, 40) : 0;
    const domeW = tight >= 3 ? 0 : clamp(Math.round(topH * 1.35), Math.round(iw * (tight >= 2 ? 0.28 : 0.3)), Math.round(iw * (tight >= 2 ? 0.28 : 0.37)));
    const domeH = Math.min(topH, Math.round(domeW * 0.72));
    const headW = iw - (shieldW ? shieldW + 6 : 0) - (domeW ? domeW + 4 : 0);
    const fit = headFit(s, headW, topH, Math.round(38 * f));
    // A dome too low for the whole disc to travel over the temperature is not drawn at all.
    const ok = fit.full && (!domeW || domeFit(s, domeW, domeH, disc).dome.r >= disc);
    return { pad, iw, gapV, chipsH, topH, shieldW, domeW, domeH, headW, fit, ok };
  };
  const plans = [0, 1, 2, 3].map(plan);
  const { pad, iw, gapV, chipsH, topH, shieldW, domeW, domeH, headW, fit } = plans.find((p) => p.ok) ?? plans[3];
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(s, pad), flexDirection: 'column' }}>
      <FlexWidget style={{ flexDirection: 'row', width: iw, height: topH, alignItems: 'center', justifyContent: 'space-between' }}>
        {ordered(s, [
          <FlexWidget key="h" style={{ flexDirection: 'column', width: headW, height: topH, justifyContent: 'center', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
            <Head s={s} width={headW} fit={fit} />
          </FlexWidget>,
          ...(shieldW ? [<HeadShield key="sh" s={s} width={shieldW} />] : []),
          ...(domeW ? [<SmallDome key="sky" s={s} width={domeW} height={domeH} disc={disc} />] : []),
        ])}
      </FlexWidget>
      <FlexWidget style={{ width: iw, height: gapV }} />
      {s.locationSet ? <Chips s={s} sunrise={s.sunrise.showInWidget} width={iw} height={chipsH} /> : <SetPlace s={s} width={iw} fs={Math.round(16 * f)} />}
    </FlexWidget>
  );
}

/**
 * Where now stands among the prayers, in columns from the day's start: 0.5 the middle of the first
 * one's column, 1.5 the second's; before Fajr on its way to it from yesterday's Isha.
 */
export function dayLineAt(times: readonly number[], now: number): number {
  if (!times.length) return 0;
  const last = times[times.length - 1];
  if (now <= times[0]) return 0.5 * clamp((now - (last - 86400000)) / Math.max(1, times[0] - (last - 86400000)), 0, 1);
  for (let i = 1; i < times.length; i += 1) if (now <= times[i]) return i - 0.5 + (now - times[i - 1]) / Math.max(1, times[i] - times[i - 1]);
  return times.length - 0.5 + 0.5 * clamp((now - last) / Math.max(1, times[0] + 86400000 - last), 0, 1);
}

/** The day's line: a dot over each prayer, the next one in gold, and the sun or tonight's moon where now stands between them. */
function dayLineSvg(s: Snapshot, all: readonly Row[], width: number, height: number, disc: number): string {
  const n = (v: number) => v.toFixed(1);
  const light = s.theme === 'light';
  const col = width / all.length;
  const body = s.sky.sun ?? s.sky.moon;
  const reach = body ? (s.sky.sun ? sunReach(disc) : moonReach(disc)) : 4;
  const y = height / 2;
  const along = (u: number) => (rtlOf(s) ? width - u * col : u * col);
  const start = along(0) + (rtlOf(s) ? -2 : 2);
  const at = dayLineAt(all.map((r) => r.atMs), s.builtAtMs ?? Date.now());
  const x = clamp(along(at), reach + 0.5, width - reach - 0.5);
  const lit = s.sky.sun ? SUN_GOLD : moonTrail(light);
  let o = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><!--bounds ${width} ${height}-->`;
  o += `<path d="M2 ${n(y)}H${width - 2}" stroke="${s.look.line}" stroke-opacity="0.32" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  if (at > 0.5) o += `<!--elapsed ${(at / all.length).toFixed(3)}--><path d="M${n(start)} ${n(y)}H${n(x)}" stroke="${lit}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  const dot = (r: Row, i: number) => {
    const cx = along(i + 0.5);
    const past = at > 0.5 && i + 0.5 < at;
    const rr = r.isNext ? 5 : r.quiet ? 2.5 : 3.5;
    o += `<circle cx="${n(cx)}" cy="${n(y)}" r="${rr}" fill="${r.isNext ? s.look.accent : past ? lit : s.look.line}"${r.isNext || past ? '' : ' opacity="0.75"'}/>`;
  };
  all.forEach(dot);
  if (!body) return `${o}<circle cx="${n(x)}" cy="${n(y)}" r="4" fill="none" stroke="${s.look.accent}" stroke-width="2"/></svg>`;
  const wx = wxOf(s.weather?.kind, s.weather?.dim);
  const mark = (rr: number) => [x - rr, y - rr, 2 * rr, 2 * rr].map((v) => v.toFixed(2)).join(',');
  o += `<!--disc ${mark(disc)}--><!--reach ${mark(reach)}-->`;
  o += s.sky.sun ? sunIcon(x, y, disc, SUN_GOLD, { rays: wxRays(wx), faint: wxFaint(wx) }) : moonSvg(x, y, disc, s.sky.moon!, light, wxFaint(wx));
  // The cloud keeps off the prayers' dots, as it keeps off the words on an arc.
  const avoid: Rect[] = all.flatMap((r, i) => {
    const d = (r.isNext ? 5 : 3.5) + 1;
    const cx = along(i + 0.5);
    return Math.abs(cx - x) > reach + d + 1 ? [{ x: cx - d, y: y - d, w: 2 * d, h: 2 * d }] : [];
  });
  const fit = { box: { w: width, h: height }, avoid, tone: wxToneOf(s.look.id, s.theme), tuck: true };
  const clip = wordsClip('wd', width, height, avoid);
  o += `<defs>${clip.def}</defs>${clip.open}${weatherOver(wx, x, y, disc, fit)}</g>`;
  // The next prayer's dot stays in sight: over the cloud as the sun comes near it.
  all.forEach((r, i) => {
    if (r.isNext && Math.abs(along(i + 0.5) - x) >= disc + 5) dot(r, i);
  });
  return `${o}</svg>`;
}

/**
 * «خط اليوم», 4×2 (board «prayerwide», design ب; Mohamed, 22 Dec): the dates over the next prayer and
 * its countdown side by side, the temperature and the shield; then a straight line with the prayers on
 * it, the sun or the moon on its way to the next one; under each dot its name and time, no boxes.
 */
export function PrayerLine({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const box = boxOf(size, 368, 183);
  const f = s.font ?? 1;
  const c = pal(s);
  const show = showOf(s);
  const disc = discFor(box.H);
  const { pad, iw, ih } = box;
  const { all, colW, squeeze } = columnsFit(s, s.sunrise.showInWidget, iw, Math.min(Math.floor(((ih * 0.36) / LINE_EM) * 0.54), Math.round(22 * f)));
  const lineH = Math.max(Math.ceil(2 * Math.max(sunReach(disc), moonReach(disc))) + 2, clamp(Math.round(ih * 0.17), 18, 40));
  const least = 2 * line(9);
  // The countdown beside the name, a little smaller, never under 9 dp.
  const cdOf = (k: number) => Math.max(9, Math.round(k * 0.8));
  const plan = (withTemp: boolean, share: number) => {
    const colsH = Math.max(least, Math.round(ih * share));
    const headH = ih - lineH - colsH;
    const shieldW = show.azkar ? clamp(Math.min(Math.round(headH * 0.72), 44), SIDE_SHIELD_W, 44) : 0;
    const side = shieldW ? shieldW + 6 : 0;
    // The dates at a size read at a glance first, the name giving up to two fifths of its own for it (25 Dec: at
    // the screen's full width they were 9 dp over a name of 36); then as small as they must be.
    const top = Math.round(36 * f);
    const sizes = [12, 11, 9].flatMap((least) => Array.from({ length: top - 9 }, (_, i) => ({ least, n: top - i })).filter((t) => least === 9 || t.n >= Math.max(16, Math.round(top * 0.6))));
    for (const { least: leastDate, n } of sizes) {
      const tempFs = withTemp && s.weather ? clamp(Math.round(n * 0.9), 11, 32) : 0;
      const tempW = tempFs ? Math.ceil(s.weather!.deg.length * 0.62 * tempFs) + 8 : 0;
      const headW = iw - side - tempW;
      if (textEms(s.next.name, 0.5) * n + (show.next ? Math.round(cdOf(n) * countEms(s)) + Math.round(n * 0.4) : 0) > headW) continue;
      for (const cap of [...new Set([smOf(n), 12, 11, 10, 9])].filter((c) => c <= smOf(n) && c >= leastDate)) {
        const dates = show.date ? datesFit(s, headW, cap, true) : null;
        if (dates && leastDate > 9 && (dates.fs < leastDate || dates.lines.length > 1)) continue;
        const used = line(n) + (dates ? datesH(dates) : 0);
        if (used > headH) continue;
        const raw = s.rawatib ? rawatibFit(s, headW, headH - used, n) : NO_RAW;
        return { colsH, headH, shieldW, n, tempFs, headW, dates, raw };
      }
    }
    return null;
  };
  // Every line whole: the times' share gives way first, then the temperature; the shield and the dates stay.
  const L = plan(true, 0.36) ?? plan(true, 0.3) ?? plan(true, 0) ?? plan(false, 0.3) ?? plan(false, 0);
  const headH = L?.headH ?? ih - lineH - least;
  const shieldW = L?.shieldW ?? 0;
  const headW = L?.headW ?? iw;
  const n = L?.n ?? 10;
  const dates = L ? L.dates : show.date ? datesFit(s, headW, 9) : null;
  const colsH = L?.colsH ?? least;
  const room = colsH / LINE_EM;
  const { nameFs, quietFs } = columnNames(all, colW - 2, Math.min(Math.floor(room * 0.46), Math.round(18 * f)));
  const timeFs = Math.max(9, Math.min(...all.map((r) => Math.floor((colW - 2) / timeEms(r.time))), Math.floor(room * 0.54), Math.round(22 * f)));
  const cd = cdOf(n);
  const align = rtlOf(s) ? ('flex-end' as const) : ('flex-start' as const);
  const cell = (r: Row) => (
    // A width of its own, not a share: Android gives a share on top of the words' width, and the columns, unequal, left their dots.
    <FlexWidget key={r.id} style={{ width: iw / all.length, flexDirection: 'column', alignItems: 'center' }}>
      <ColumnName r={r} nameFs={nameFs} quietFs={quietFs} colW={colW} squeeze={squeeze} color={r.isNext ? c.gold : c.soft} />
      <TextWidget allowFontScaling={false} text={r.time} maxLines={1} style={{ fontSize: timeFs, color: r.isNext ? c.gold : c.text, fontFamily: BOLD, fontWeight: 'bold' }} />
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(s, pad), flexDirection: 'column' }}>
      <FlexWidget style={{ flexDirection: 'row', width: iw, height: headH, alignItems: 'center', justifyContent: 'space-between' }}>
        {ordered(s, [
          <FlexWidget key="h" style={{ flexDirection: 'column', width: headW, height: headH, justifyContent: 'center', alignItems: align }}>
            {dates ? <DatesLines d={dates} color={c.gold} align={align} /> : <FlexWidget style={{ width: 1, height: 1 }} />}
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
              {ordered(s, [
                <TextWidget key="n" allowFontScaling={false} text={s.next.name} maxLines={1} style={{ fontSize: n, color: c.text, fontFamily: BOLD, fontWeight: 'bold' }} />,
                ...(show.next ? [<FlexWidget key="g" style={{ width: Math.round(n * 0.4) }} />, <Countdown key="c" s={s} width={Math.round(cd * countEms(s))} size={cd} />] : []),
              ])}
            </FlexWidget>
            {L?.raw.fs ? <RawatibLines s={s} fit={L.raw} /> : <FlexWidget style={{ width: 1, height: 1 }} />}
          </FlexWidget>,
          ...(L?.tempFs && s.weather
            ? [
                <FlexWidget key="t" accessibilityLabel={s.weather.a11y}>
                  <TextWidget allowFontScaling={false} text={s.weather.deg} maxLines={1} style={{ fontSize: L.tempFs, color: c.text, fontFamily: BOLD, fontWeight: 'bold' }} />
                </FlexWidget>,
              ]
            : []),
          ...(shieldW ? [<HeadShield key="sh" s={s} width={shieldW} />] : []),
        ])}
      </FlexWidget>
      {s.locationSet ? (
        <FlexWidget style={{ flexDirection: 'column', width: iw, height: lineH + colsH }}>
          <SvgWidget svg={dayLineSvg(s, all, iw, lineH, disc)} style={{ width: iw, height: lineH }} />
          <FlexWidget style={{ flexDirection: 'row', width: iw, height: colsH }}>{ordered(s, all.map(cell))}</FlexWidget>
        </FlexWidget>
      ) : (
        <SetPlace s={s} width={iw} fs={Math.round(16 * f)} />
      )}
    </FlexWidget>
  );
}

/**
 * ب, 4×3: the date, the next prayer with its time and countdown, and the azkar, sized to fill their
 * column; the arc over the times, the list to the bottom.
 */
export function PrayerList({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const { iw, ih, pad } = boxOf(size, 368, 262);
  const f = s.font ?? 1;
  const show = showOf(s);
  const gapC = clamp(Math.round(iw * 0.04), 8, 14);
  const leftW = Math.round((iw - gapC) * 0.5);
  const rightW = iw - gapC - leftW;
  const { skyH, rowFs, top, sunrise } = arcOverTimes(s, leftW, ih);
  // The right column: the azkar about a quarter, the next prayer the rest.
  const az = show.azkar ? azkarFs(s, rightW, clamp(Math.round(ih * 0.3), shieldH(10, false), shieldH(18, false)), Math.round(17 * f), false) : 0;
  const withAz = headFit(s, rightW, ih - (show.azkar ? shieldH(az, false) + 6 : 0), Math.round(44 * f));
  const azInSky = show.azkar && (!withAz.full || !azkarFits(s, rightW, az, false));
  const fit = azInSky ? headFit(s, rightW, ih, Math.round(44 * f)) : withAz;
  const align = rtlOf(s) ? 'flex-end' : 'flex-start';
  const right: ReactElement[] = [<Head key="h" s={s} width={rightW} fit={fit} />];
  if (show.azkar && !azInSky) right.push(<Azkar key="a" s={s} fs={az} />);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(s, pad), flexDirection: 'row', justifyContent: 'space-between' }}>
      {ordered(s, [
        <FlexWidget key="r" style={{ width: rightW, height: 'match_parent', flexDirection: 'column', justifyContent: 'space-between', alignItems: align }}>
          {right}
        </FlexWidget>,
        <FlexWidget key="l" style={{ width: leftW, height: 'match_parent', flexDirection: 'column' }}>
          <SkyShield s={s} width={leftW} height={skyH} shield={azInSky} disc={discFor(ih + 2 * pad)} />
          {s.locationSet ? <TimesList s={s} width={leftW} rowFs={rowFs} top={top} sunrise={sunrise} /> : <SetPlace s={s} width={leftW} fs={Math.round(15 * f)} />}
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
}

/**
 * ج, 4×3: the arc the full width on top; the date, the next prayer with its time and countdown, and
 * the azkar in one row; the prayers as chips to the bottom (in two rows of three when the widget is tall).
 */
export function PrayerArc({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const { iw, ih, pad } = boxOf(size, 368, 262);
  const f = s.font ?? 1;
  const show = showOf(s);
  const sunrise = s.sunrise.showInWidget;
  const gapV = clamp(Math.round(ih * 0.03), 4, 8);
  const twoRows = sunrise && ih >= 240 && iw / 6 < 72;
  let skyH = clamp(Math.round(ih * 0.32), ARC_MIN_H, Math.round(iw * 0.4));
  let chipsH = Math.round(ih * (twoRows ? 0.38 : 0.3));
  // The dates, the next prayer and its countdown come first (21 Dec 07:31): the chips give way, then
  // the arc; a widget too short for them even so is drawn as «أ», the arc beside them.
  const headOk = () => headFit(s, iw, ih - skyH - chipsH - 2 * gapV, Math.round(34 * f)).full;
  const chipsMin = twoRows ? 2 * 34 + 3 : 34;
  while (!headOk() && chipsH > chipsMin) chipsH -= 1;
  while (!headOk() && skyH > ARC_MIN_H) skyH -= 1;
  if (!headOk()) return <PrayerWide snapshot={s} size={size} />;
  const headW = show.azkar ? Math.round((iw - 10) * 0.56) : iw;
  const midH = ih - skyH - chipsH - 2 * gapV;
  const compactAz = midH < shieldH(10, false);
  const az = show.azkar ? azkarFs(s, iw - headW - 10, midH, Math.round(15 * f), compactAz) : 0;
  const withAz = headFit(s, headW, midH, Math.round(34 * f));
  // The head takes the whole width and the azkar the sky's corner when the dates and the countdown need the room.
  const azInSky = show.azkar && (!withAz.full || !azkarFits(s, iw - headW - 10, az, compactAz));
  const fit = azInSky ? headFit(s, iw, midH, Math.round(34 * f)) : withAz;
  const mid: ReactElement[] = [<Head key="h" s={s} width={azInSky ? iw : headW} fit={fit} />];
  // With no room under the countdown, the rawatib line goes under the azkar beside it, when it fits there whole.
  const azW = iw - headW - 10;
  const raw = show.azkar && !azInSky && !fit.raw.fs ? rawatibFit(s, azW, midH - shieldH(az, compactAz) - 4, Math.round(24 * f)) : NO_RAW;
  if (show.azkar && !azInSky)
    mid.push(
      raw.fs ? (
        <FlexWidget key="a" style={{ flexDirection: 'column', width: azW, alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
          <Azkar s={s} fs={az} compact={compactAz} />
          <FlexWidget style={{ height: 4 }} />
          <RawatibLines s={s} fit={raw} />
        </FlexWidget>
      ) : (
        <Azkar key="a" s={s} fs={az} compact={compactAz} />
      ),
    );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(s, pad), flexDirection: 'column' }}>
      <SkyShield s={s} width={iw} height={skyH} shield={azInSky} disc={discFor(ih + 2 * pad)} />
      <FlexWidget style={{ flexDirection: 'row', width: iw, height: midH, marginTop: gapV, alignItems: 'center', justifyContent: 'space-between' }}>
        {ordered(s, mid)}
      </FlexWidget>
      <FlexWidget style={{ width: iw, height: gapV }} />
      {s.locationSet ? <Chips s={s} sunrise={sunrise} width={iw} height={chipsH} rows={twoRows ? 2 : 1} /> : <SetPlace s={s} width={iw} fs={Math.round(16 * f)} />}
    </FlexWidget>
  );
}

/**
 * «المواقيت والقوس», 2×3 (Mohamed, 20 Dec 18:54: option ب's left column alone, «وكمان ده»): the short
 * date, the next prayer with its time and live countdown (23:14), the arc over its ground with the
 * temperature in its middle, then the times to the bottom with the next one on gold. A small shield
 * sits in the sky's top corner: half per session, full when both are read; a tap opens the azkar.
 */
export function PrayerTimes({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const box = boxOf(size, 176, 262);
  const f = s.font ?? 1;
  const show = showOf(s);
  const c = pal(s);
  // The header: the dates over a row of the name with its time, and the countdown at the end. The
  // time gives way when the row is too narrow for it (it is on its row in the list below).
  // The countdown is drawn at 0.9 of the name (cd below), with a little gap.
  const cdEms = show.next ? countEms(s) * 0.9 + 0.6 : 0;
  const plan = (level: 0 | 1 | 2 | 3) => {
    // On a short widget the dates and the times come first (21 Dec 07:31): the arc gives way (1),
    // the shield moving beside the header; then the next prayer's own line, its row in the list
    // counting down instead (2); then the shield (3).
    const pad = level ? Math.min(box.pad, 5) : box.pad;
    const iw = box.W - 2 * pad;
    const ih = box.H - 2 * pad;
    const side = level && level < 3 && show.azkar ? SIDE_SHIELD_W + 4 : 0;
    const hw = iw - side;
    // The row as drawn: the name, its time (never under 10 dp, timeOf), the countdown at 0.9 of the name.
    const rowW = (h: number) => textEms(s.next.name, 0.5) * h + 4 + timeEms(s.next.time) * timeOf(h) + (show.next ? Math.round(h * 0.9) * countEms(s) + 6 : 0);
    const withTime = show.next && Math.floor(hw / (nameEms(s) + cdEms)) >= 10 && rowW(clamp(Math.floor(hw / (nameEms(s) + cdEms)), 10, 24)) <= hw;
    const ems = withTime ? nameEms(s) + cdEms : textEms(s.next.name, 0.5) + cdEms;
    const hn = clamp(Math.min(Math.floor(hw / ems), Math.floor((ih * 0.13) / LINE_EM), Math.round(17 * f)), 10, 24);
    const dateFs = clamp(Math.round(hn * 0.72), 9, 14);
    // The dates on top at every size, on two lines when one would not fit.
    const dates = show.date ? datesFit(s, hw, dateFs) : null;
    const headH = Math.max((dates ? datesH(dates) : 0) + (level < 2 ? line(hn) : 0), side ? Math.round((SIDE_SHIELD_W * 134) / 120) : 0) + 2;
    const list = level ? { ...timesOnly(s, iw, ih - headH), skyH: 0, top: 0 } : arcOverTimes(s, iw, ih - headH);
    return { level, pad, iw, hw, side, withTime, hn, dates, list, room: ih - headH };
  };
  const plans = ([0, 1, 2, 3] as const).map(plan);
  // With no place chosen «حدِّد موقعك» stands in the times' room, a row of it at least (25 Dec: it was cut at 2×2).
  // None fits: the least step that leaves the times the most room (a step that gains nothing is not taken).
  const most = Math.max(...plans.map((p) => p.room));
  const { level, pad, iw, hw, side, withTime, hn, dates, list } = plans.find((p) => (s.locationSet ? p.list.fits : p.room - p.list.skyH >= 28)) ?? plans.find((p) => p.level > 0 && p.room >= most)!;
  const cd = Math.round(hn * 0.9);
  const name = (
    <FlexWidget key="n" style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(s, [
        <TextWidget key="n" allowFontScaling={false} text={s.next.name} maxLines={1} style={{ fontSize: hn, color: c.text, fontFamily: BOLD, fontWeight: 'bold' }} />,
        ...(withTime
          ? [
              <FlexWidget key="g" style={{ width: 4 }} />,
              <TextWidget key="t" allowFontScaling={false} text={s.next.time} maxLines={1} style={{ fontSize: timeOf(hn), color: c.text, fontFamily: BOLD, fontWeight: 'bold' }} />,
            ]
          : []),
      ])}
    </FlexWidget>
  );
  const head = (
    <FlexWidget key="h" style={{ width: hw, flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
      {[
        ...(dates ? [<DatesLines key="d" d={dates} color={c.gold} align={rtlOf(s) ? 'flex-end' : 'flex-start'} />] : []),
        ...(level < 2
          ? [
              <FlexWidget key="r" style={{ width: hw, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                {ordered(s, [name, ...(show.next ? [<Countdown key="c" s={s} width={Math.round(cd * countEms(s))} size={cd} color={c.gold as string} />] : [])])}
              </FlexWidget>,
            ]
          : []),
      ]}
    </FlexWidget>
  );
  // Without the arc, the shield sits at the end of the header (left in Arabic).
  const header = side ? (
    <FlexWidget style={{ width: iw, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 2 }}>
      {ordered(s, [head, <SideShield key="s" s={s} />])}
    </FlexWidget>
  ) : (
    <FlexWidget style={{ width: iw, flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start', marginBottom: 2 }}>
      {head}
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(s, pad), flexDirection: 'column' }}>
      {header}
      {level === 0 ? <SkyShield s={s} width={iw} height={list.skyH} shield={show.azkar} disc={discFor(box.H)} /> : <FlexWidget style={{ width: 1, height: 1 }} />}
      {s.locationSet ? (
        <TimesList s={s} width={iw} rowFs={list.rowFs} top={list.top} sunrise={list.sunrise} countdown={level >= 2 && show.next} />
      ) : (
        <SetPlace s={s} width={iw} fs={Math.round(15 * f)} />
      )}
    </FlexWidget>
  );
}
