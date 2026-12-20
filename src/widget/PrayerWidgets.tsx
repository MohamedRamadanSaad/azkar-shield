/**
 * The four «الصلاة القادمة» widgets (Mohamed, 20 Dec; board أ/ب/ج, all three wanted, and «المواقيت والقوس»):
 *   - PrayerWide  (أ, 4×2): the home card's next prayer and arc, the five prayers in a row.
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
import type { AzkarDayLine } from '../domain/azkarDay';
import type { SessionKind } from '../domain/types';
import { fmt } from '../i18n/format';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import { shieldSvg } from './svg';
import { arcGeometry, HORIZON, NAVY, prayerArcSvg, PW_GOLD } from './prayerArt';
import { AMBER, countEms, fitSize, LINE_EM, textEms, type WidgetSize } from './ShieldWidgets';

export const PRAYER_WIDGET_NAMES = { wide: 'PrayerWide', list: 'PrayerList', arc: 'PrayerArc', times: 'PrayerTimes' } as const;

/** Opens a session's azkar (AppShell, useAppLinks). */
export const azkarUri = (kind: SessionKind) => `muslimshield://azkar/${kind}`;

/** The «بعد ٥٢ دقيقة» line is redrawn at least this often (the countdown itself ticks every second). */
export const PRAYER_WIDGET_REFRESH_MS = 5 * 60_000;

const BOLD = 'IBMPlexSansArabicBold';
const REGULAR = 'IBMPlexSansArabic';
const WHITE = '#FFFFFF';
const SOFT = 'rgba(255, 255, 255, 0.82)';
const CHIP = 'rgba(255, 255, 255, 0.10)';
const READ = '#7BD99A';
const MISSED = '#F0A39C';
const CLEAR: ColorProp = '#00000000';

const line = (size: number) => Math.ceil(size * LINE_EM);
const rtlOf = (s: Snapshot) => s.lang === 'ar';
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

/** The native countdown, white on the navy card (amber while the azkar time runs out). */
function Countdown({ s, width, size, color = WHITE }: { s: Snapshot; width: number; size: number; color?: string }) {
  const urgent = urgentOf(s);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      clickActionData={{
        countdownTo: urgent ? s.azkarAlert.endsAtMs! : s.next.atMs,
        color: urgent ? AMBER : color,
        size,
        ...(urgent ? { flash: true } : {}),
        refreshAt: prayerRefreshAt(s),
      }}
      accessibilityLabel={urgent ? s.azkarAlert.endsLabel : s.next.countdown}
      style={{ width, height: Math.round(size * 1.3) }}
    />
  );
}


/** How the next prayer's block fits its box: the name's size, and whether its label and the line under it fit too. */
type HeadFit = { readonly n: number; readonly sm: number; readonly label: boolean; readonly sub: boolean };

const smOf = (n: number) => clamp(Math.round(n * 0.46), 10, 17);
/** The live countdown under the name: bold, a little over half the name's size. */
const liveOf = (n: number) => clamp(Math.round(n * 0.62), 11, 24);

/**
 * The biggest name that fits `width` × `height` (never above `cap`), with «الصلاة القادمة» over it and
 * the line under it («بعد…», or the live countdown) when they fit at a readable size.
 */
function headFit(s: Snapshot, width: number, height: number, cap: number, live = false): HeadFit {
  const fitN = fitSize(s.next.name, width, Math.round(cap));
  const under = (n: number) => (live ? Math.round(liveOf(n) * 1.3) : line(smOf(n)));
  const best = (label: boolean, least: number): HeadFit | null => {
    const need = (n: number) => line(n) + (label ? line(smOf(n)) : 0) + under(n);
    let n = fitN;
    while (n > least && need(n) > height) n -= 1;
    return n >= least && need(n) <= height ? { n, sm: smOf(n), label, sub: true } : null;
  };
  const withLabel = best(true, 18);
  const bare = best(false, 15);
  // The label only when it costs the name little: the name and the countdown come first.
  if (withLabel && (!bare || withLabel.n >= bare.n * 0.85)) return withLabel;
  if (bare) return bare;
  return { n: clamp(Math.min(fitN, Math.floor(height / LINE_EM)), 10, 99), sm: 10, label: false, sub: false };
}

/** The next prayer: its label, its name (bold, as big as the box allows), and how long is left. */
function Head({ s, width, fit, live = false }: { s: Snapshot; width: number; fit: HeadFit; live?: boolean }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const items: ReactElement[] = [];
  if (fit.label) items.push(<TextWidget key="l" allowFontScaling={false} text={T.next} maxLines={1} style={{ fontSize: fitSize(T.next, width, fit.sm), color: SOFT, fontFamily: REGULAR }} />);
  items.push(<TextWidget key="n" allowFontScaling={false} text={s.next.name} maxLines={1} style={{ fontSize: fit.n, color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />);
  if (fit.sub && live) {
    const cd = Math.max(10, Math.min(liveOf(fit.n), Math.floor(width / countEms(s))));
    items.push(<Countdown key="c" s={s} width={Math.min(width, Math.round(cd * countEms(s)))} size={cd} color={PW_GOLD} />);
  } else if (fit.sub) {
    items.push(<TextWidget key="c" allowFontScaling={false} text={s.next.countdown} maxLines={1} style={{ fontSize: fitSize(s.next.countdown, width, fit.sm), color: PW_GOLD, fontFamily: BOLD, fontWeight: 'bold' }} />);
  }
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
const shieldH = (fs: number, compact: boolean) => (compact ? Math.round(line(fs) * 1.05) : 2 * line(fs));
const shieldW = (fs: number, compact: boolean) => Math.round((shieldH(fs, compact) * 120) / 134);

/** The biggest size (never above `cap`, never under 10) at which the shield and its azkar lines fit `width` × `height`. */
function azkarFs(s: Snapshot, width: number, height: number, cap: number, compact: boolean): number {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const ems = Math.max(...azkarLines(s, compact).map((l) => textEms(T.session[l.kind], 0.5) + textEms(azkarValue(s, l), 0.5))) + 1.5;
  let fs = Math.round(cap);
  while (fs > 10 && (shieldW(fs, compact) + 6 + ems * fs > width || shieldH(fs, compact) > height)) fs -= 1;
  return fs;
}

function AzkarLine({ s, l, fs }: { s: Snapshot; l: AzkarDayLine; fs: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const dot = l.state === 'read' ? READ : l.state === 'missed' ? MISSED : PW_GOLD;
  const value = azkarValue(s, l);
  const d = Math.round(fs * 0.55);
  return (
    <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(l.kind) }} accessibilityLabel={T.openAzkar(T.session[l.kind], value)} style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(s, [
        <FlexWidget key="d" style={{ width: d, height: d, borderRadius: d, backgroundColor: dot }} />,
        <FlexWidget key="g" style={{ width: Math.round(fs * 0.35) }} />,
        <TextWidget key="n" allowFontScaling={false} text={T.session[l.kind]} maxLines={1} style={{ fontSize: fs, color: SOFT, fontFamily: REGULAR }} />,
        <FlexWidget key="g2" style={{ width: Math.round(fs * 0.35) }} />,
        <TextWidget key="v" allowFontScaling={false} text={value} maxLines={1} style={{ fontSize: fs, color: l.state === 'read' ? WHITE : PW_GOLD, fontFamily: BOLD, fontWeight: 'bold' }} />,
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
          <SvgWidget svg={shieldSvg(d.percent, w, 'dark', '')} style={{ width: w, height: Math.round((w * 134) / 120) }} />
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

/** The arc over its ground, the temperature in its middle, «شروق» and «غروب» at the horizon's ends; all sized from the arc's box. */
function Sky({ s, width, height }: { s: Snapshot; width: number; height: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const g = arcGeometry(width, height);
  const labelSize = clamp(Math.floor((height - g.base) / 1.45), 9, 14);
  const w = s.weather;
  // The temperature as big as the arch allows: its height, and the arch's width inside the sun's path.
  const room = (g.right - g.left) * 0.78;
  const tall = Math.round(height * 0.22);
  // The condition beside the degrees, unless it would make them small (then the degrees alone).
  const withCond = w ? Math.min(tall, Math.floor(room / (textEms(w.deg, 0.5) + 0.78 * textEms(w.cond, 0.5) + 0.4))) : 0;
  const cond = !!w && withCond >= Math.min(tall, 13);
  const tempSize = clamp(cond || !w ? withCond : Math.min(tall, Math.floor(room / textEms(w.deg, 0.5))), 10, 26);
  return (
    <OverlapWidget style={{ width, height }}>
      <SvgWidget svg={prayerArcSvg(s.sky, width, height)} style={{ width, height }} />
      {/* The temperature in the middle of the arch, a little above the ground line. */}
      {w ? (
        <FlexWidget accessibilityLabel={w.a11y} style={{ width, height: g.base, flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: Math.round((g.base - g.top) * 0.2) }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {ordered(s, [
              <TextWidget key="d" allowFontScaling={false} text={w.deg} maxLines={1} style={{ fontSize: tempSize, color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />,
              ...(cond
                ? [
                    <FlexWidget key="g" style={{ width: 4 }} />,
                    <TextWidget key="c" allowFontScaling={false} text={w.cond} maxLines={1} style={{ fontSize: Math.max(9, Math.round(tempSize * 0.78)), color: SOFT, fontFamily: BOLD, fontWeight: 'bold' }} />,
                  ]
                : []),
            ])}
          </FlexWidget>
        </FlexWidget>
      ) : (
        <FlexWidget style={{ width: 1, height: 1 }} />
      )}
      {/* The horizon's ends: it rises on the left and sets on the right, whatever the language. */}
      <FlexWidget style={{ width, height, flexDirection: 'column', justifyContent: 'flex-end' }}>
        <FlexWidget style={{ width, height: height - g.base, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
          <TextWidget allowFontScaling={false} text={T.sunrise} maxLines={1} style={{ fontSize: labelSize, color: HORIZON, fontFamily: BOLD, fontWeight: 'bold' }} />
          <TextWidget allowFontScaling={false} text={T.sunset} maxLines={1} style={{ fontSize: labelSize, color: HORIZON, fontFamily: BOLD, fontWeight: 'bold' }} />
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}

type Row = { id: string; name: string; time: string; isNext: boolean; quiet: boolean };
function rowsOf(s: Snapshot, sunrise: boolean): Row[] {
  return s.prayers.flatMap((p) => {
    const row = { id: p.id, name: p.name, time: p.time, isNext: p.isNext, quiet: false };
    return p.id === 'fajr' && sunrise ? [row, { id: 'sunrise', name: s.sunrise.name, time: s.sunrise.time, isNext: false, quiet: true }] : [row];
  });
}

/**
 * The prayers as chips filling `width` × `height`, in one row or two (a grid of three when tall), the
 * next one gold. The names and times are as big as a chip allows.
 */
function Chips({ s, sunrise, width, height, rows = 1 }: { s: Snapshot; sunrise: boolean; width: number; height: number; rows?: 1 | 2 }) {
  const all = rowsOf(s, sunrise);
  const per = Math.ceil(all.length / rows);
  const gap = 3;
  const colW = (width - gap * (per - 1)) / per;
  const chipH = (height - gap * (rows - 1)) / rows;
  const f = s.font ?? 1;
  const room = (chipH - 4) / LINE_EM;
  const nameFs = Math.max(9, Math.min(...all.map((r) => fitSize(r.name, colW - 4, 99)), Math.floor(room * 0.45), Math.round(17 * f)));
  const timeFs = Math.max(9, Math.min(...all.map((r) => fitSize(r.time, colW - 4, 99)), Math.floor(room * 0.55), Math.round(20 * f)));
  const radius = clamp(Math.round(chipH * 0.22), 8, 14);
  const chip = (r: Row, i: number) => (
    <FlexWidget
      key={r.id}
      style={{ flex: 1, height: 'match_parent', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginLeft: i ? gap / 2 : 0, marginRight: i < per - 1 ? gap / 2 : 0, borderRadius: radius, backgroundColor: r.isNext ? PW_GOLD : CHIP }}
    >
      <TextWidget allowFontScaling={false} text={r.name} maxLines={1} style={{ fontSize: nameFs, color: r.isNext ? NAVY : SOFT, fontFamily: r.quiet ? REGULAR : BOLD, fontWeight: r.quiet ? 'normal' : 'bold' }} />
      <TextWidget allowFontScaling={false} text={r.time} maxLines={1} style={{ fontSize: timeFs, color: r.isNext ? NAVY : WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />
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
  const top = 4;
  // Too short for six readable rows (a widget squeezed to 2×2 or 4×2 on a small launcher): sunrise goes.
  const sunrise = Math.floor((height - Math.max(30, Math.round(height * 0.24)) - top) / 6 / 1.45) >= 10;
  const n = sunrise ? 6 : 5;
  const want = Math.min(timesFs(s, width, 30), Math.round(f * clamp(height / 16, 12, 22)));
  const skyMin = sunrise ? Math.max(30, Math.round(height * 0.24)) : Math.max(26, Math.round(height * 0.22));
  const skyMax = Math.max(skyMin, Math.round(width * 0.62));
  const rowsFor = (sky: number) => Math.floor((height - sky - top) / n / 1.45);
  const skyH = clamp(height - top - n * Math.ceil(Math.min(want, rowsFor(skyMin)) * 1.8), skyMin, skyMax);
  return { skyH, rowFs: Math.max(9, Math.min(want, rowsFor(skyH))), top, sunrise };
}

/** The six times (with sunrise, when it fits) as a list filling the rest of its column, the next one on gold. */
function TimesList({ s, width, rowFs, top, sunrise }: { s: Snapshot; width: number; rowFs: number; top: number; sunrise: boolean }) {
  const radius = clamp(Math.round(rowFs * 0.6), 6, 12);
  return (
    <FlexWidget style={{ flex: 1, flexDirection: 'column', width, marginTop: top }}>
      {rowsOf(s, sunrise).map((r) => (
        <FlexWidget key={r.id} style={{ flex: 1, flexDirection: 'row', width, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: ROW_PAD, borderRadius: radius, backgroundColor: r.isNext ? PW_GOLD : CLEAR }}>
          {ordered(s, [
            <TextWidget key="n" allowFontScaling={false} text={r.name} maxLines={1} style={{ fontSize: rowFs, color: r.isNext ? NAVY : r.quiet ? SOFT : WHITE, fontFamily: r.quiet ? REGULAR : BOLD, fontWeight: r.quiet ? 'normal' : 'bold' }} />,
            <TextWidget key="t" allowFontScaling={false} text={r.time} maxLines={1} style={{ fontSize: rowFs, color: r.isNext ? NAVY : WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />,
          ])}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** «حدِّد موقعك» in place of the prayers until a place is chosen, filling their space. */
function SetPlace({ s, width, fs }: { s: Snapshot; width: number; fs: number }) {
  const text = PRAYER_WIDGET_TEXT[s.lang].setPlace;
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ flex: 1, width, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: CHIP, marginTop: 4 }}>
      <TextWidget allowFontScaling={false} text={text} maxLines={1} style={{ fontSize: fitSize(text, width - 12, fs), color: PW_GOLD, fontFamily: BOLD, fontWeight: 'bold' }} />
    </FlexWidget>
  );
}

function card(pad: number) {
  return { width: 'match_parent' as const, height: 'match_parent' as const, backgroundColor: NAVY as ColorProp, borderRadius: 24, padding: pad };
}

/**
 * أ, 4×2: like the home card. The next prayer, its live countdown and the next azkar beside the arc;
 * the five prayers as chips right under them, to the bottom.
 */
export function PrayerWide({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const { iw, ih, pad } = boxOf(size, 368, 183);
  const f = s.font ?? 1;
  const gapV = clamp(Math.round(ih * 0.04), 4, 8);
  const chipsH = clamp(Math.round(ih * 0.42), 34, 130);
  const topH = ih - chipsH - gapV;
  const skyW = clamp(Math.round(topH * 2.1), Math.round(iw * 0.3), Math.round(iw * 0.46));
  const skyH = Math.min(topH, Math.round(skyW * 0.72));
  const headW = iw - skyW - 8;
  const az = azkarFs(s, headW, Math.round(topH * 0.3), Math.round(clamp(topH * 0.15, 10, 15) * f), true);
  const fit = headFit(s, headW, topH - shieldH(az, true) - 2, Math.round(34 * f), true);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(pad), flexDirection: 'column' }}>
      <FlexWidget style={{ flexDirection: 'row', width: iw, height: topH, alignItems: 'center', justifyContent: 'space-between' }}>
        {ordered(s, [
          <FlexWidget key="h" style={{ flexDirection: 'column', width: headW, height: topH, justifyContent: 'space-between', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
            <Head s={s} width={headW} fit={fit} live />
            <Azkar s={s} fs={az} compact />
          </FlexWidget>,
          <Sky key="sky" s={s} width={skyW} height={skyH} />,
        ])}
      </FlexWidget>
      <FlexWidget style={{ width: iw, height: gapV }} />
      {s.locationSet ? <Chips s={s} sunrise={false} width={iw} height={chipsH} /> : <SetPlace s={s} width={iw} fs={Math.round(16 * f)} />}
    </FlexWidget>
  );
}

/**
 * ب, 4×3: the next prayer, the azkar, its time and countdown, sized to fill their column; the arc
 * over the six times, the list to the bottom.
 */
export function PrayerList({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const { iw, ih, pad } = boxOf(size, 368, 262);
  const f = s.font ?? 1;
  const gapC = clamp(Math.round(iw * 0.04), 8, 14);
  const leftW = Math.round((iw - gapC) * 0.5);
  const rightW = iw - gapC - leftW;
  const { skyH, rowFs, top, sunrise } = arcOverTimes(s, leftW, ih);
  // The right column: the azkar about a quarter, the time and countdown a fifth, the name the rest.
  const az = azkarFs(s, rightW, clamp(Math.round(ih * 0.26), shieldH(10, false), shieldH(18, false)), Math.round(17 * f), false);
  const ems = textEms(s.next.time, 0.5) + 0.5 + countEms(s);
  const tm = clamp(Math.min(Math.floor((ih * 0.2) / LINE_EM), Math.floor(rightW / ems), Math.round(28 * f)), 10, 40);
  const fit = headFit(s, rightW, ih - shieldH(az, false) - line(tm) - 8, Math.round(44 * f));
  const align = rtlOf(s) ? 'flex-end' : 'flex-start';
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(pad), flexDirection: 'row', justifyContent: 'space-between' }}>
      {ordered(s, [
        <FlexWidget key="r" style={{ width: rightW, height: 'match_parent', flexDirection: 'column', justifyContent: 'space-between', alignItems: align }}>
          <Head s={s} width={rightW} fit={fit} />
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {ordered(s, [
              <TextWidget key="t" allowFontScaling={false} text={s.next.time} maxLines={1} style={{ fontSize: tm, color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />,
              <FlexWidget key="g" style={{ width: Math.round(tm * 0.5) }} />,
              <Countdown key="c" s={s} width={Math.round(tm * countEms(s))} size={tm} color={PW_GOLD} />,
            ])}
          </FlexWidget>
          <Azkar s={s} fs={az} />
        </FlexWidget>,
        <FlexWidget key="l" style={{ width: leftW, height: 'match_parent', flexDirection: 'column' }}>
          <Sky s={s} width={leftW} height={skyH} />
          {s.locationSet ? <TimesList s={s} width={leftW} rowFs={rowFs} top={top} sunrise={sunrise} /> : <SetPlace s={s} width={leftW} fs={Math.round(15 * f)} />}
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
}

/**
 * ج, 4×3: the arc the full width on top; the next prayer, the azkar, its time and countdown in one
 * row; the six prayers as chips to the bottom (in two rows of three when the widget is tall).
 */
export function PrayerArc({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const { iw, ih, pad } = boxOf(size, 368, 262);
  const f = s.font ?? 1;
  const gapV = clamp(Math.round(ih * 0.03), 4, 8);
  const twoRows = ih >= 240 && iw / 6 < 72;
  const skyH = clamp(Math.round(ih * 0.34), 32, Math.round(iw * 0.4));
  const chipsH = Math.round(ih * (twoRows ? 0.4 : 0.3));
  const midH = ih - skyH - chipsH - 2 * gapV;
  // The time and the countdown, one over the other when they fit, else the countdown alone.
  const cd = clamp(Math.min(Math.floor(midH / (LINE_EM + 1.3)), Math.floor((iw * 0.26) / countEms(s)), Math.round(22 * f)), 10, 40);
  const showTime = line(cd) + Math.round(cd * 1.3) <= midH;
  const timeW = Math.round(cd * Math.max(countEms(s), textEms(s.next.time, 0.5))) + 2;
  const rest = iw - timeW - 16;
  const headW = Math.round(rest * 0.44);
  const compactAz = midH < shieldH(10, false);
  const az = azkarFs(s, rest - headW, midH, Math.round(15 * f), compactAz);
  const fit = headFit(s, headW, midH, Math.round(34 * f));
  const end = rtlOf(s) ? 'flex-start' : 'flex-end';
  const time: ReactElement[] = showTime ? [<TextWidget key="t" allowFontScaling={false} text={s.next.time} maxLines={1} style={{ fontSize: cd, color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />] : [];
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(pad), flexDirection: 'column' }}>
      <Sky s={s} width={iw} height={skyH} />
      <FlexWidget style={{ flexDirection: 'row', width: iw, height: midH, marginTop: gapV, alignItems: 'center', justifyContent: 'space-between' }}>
        {ordered(s, [
          <Head key="h" s={s} width={headW} fit={fit} />,
          <Azkar key="a" s={s} fs={az} compact={compactAz} />,
          <FlexWidget key="t" style={{ width: timeW, flexDirection: 'column', alignItems: end }}>
            {[...time, <Countdown key="c" s={s} width={timeW} size={cd} color={PW_GOLD} />]}
          </FlexWidget>,
        ])}
      </FlexWidget>
      <FlexWidget style={{ width: iw, height: gapV }} />
      {s.locationSet ? <Chips s={s} sunrise width={iw} height={chipsH} rows={twoRows ? 2 : 1} /> : <SetPlace s={s} width={iw} fs={Math.round(16 * f)} />}
    </FlexWidget>
  );
}

/**
 * «المواقيت والقوس», 2×3 (Mohamed, 20 Dec 18:54: option ب's left column alone, «وكمان ده»): the arc over
 * its ground with the temperature in its middle, then the six times to the bottom with the next one on
 * gold. A small shield sits in the top corner (the end of the reading direction), over the sky's empty
 * corner: half per session, full when both are read; a tap on it opens the session's azkar.
 */
export function PrayerTimes({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const { iw, ih, pad } = boxOf(size, 176, 262);
  const { skyH, rowFs, top, sunrise } = arcOverTimes(s, iw, ih);
  const d = s.azkarDay;
  const sw = clamp(Math.round(skyH * 0.3), 16, 30);
  const sh = Math.round((sw * 134) / 120);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(pad), flexDirection: 'column' }}>
      <OverlapWidget style={{ width: iw, height: skyH }}>
        <Sky s={s} width={iw} height={skyH} />
        <FlexWidget style={{ width: iw, flexDirection: 'row', justifyContent: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
          <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(d.show.kind) }} accessibilityLabel={PRAYER_WIDGET_TEXT[s.lang].openAzkar(PRAYER_WIDGET_TEXT[s.lang].session[d.show.kind], azkarValue(s, d.show))}>
            <SvgWidget svg={shieldSvg(d.percent, sw, 'dark', '')} style={{ width: sw, height: sh }} />
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
      {s.locationSet ? <TimesList s={s} width={iw} rowFs={rowFs} top={top} sunrise={sunrise} /> : <SetPlace s={s} width={iw} fs={Math.round(15 * (s.font ?? 1))} />}
    </FlexWidget>
  );
}
