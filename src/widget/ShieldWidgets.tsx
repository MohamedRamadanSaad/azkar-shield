/**
 * Android home-screen widgets (react-native-android-widget), in the style of
 * the reference widget: a soft glass card, large bold prayer names and times,
 * and the next prayer's time in a light pill.
 *   - AzkarShield: 2x2 — the shield and the count.
 *   - AzkarTimes:  4x2 — dates, place + next prayer, a live countdown in the
 *                  middle, the shield, the 32 medallions and the times panel.
 *   - AzkarBoard:  4x4 — next prayer + countdown, the shield, the times panel
 *                  and large medallions.
 * Widgets are drawn as an image; the countdown is a native Chronometer laid
 * over a reserved slot (see patches/react-native-android-widget), so it ticks
 * every second without waking the app. Arabic rows are mirrored (the image is
 * always drawn left to right).
 *
 * Azkar alert (domain/azkarTime): "due" puts an amber "!" by the shield;
 * "urgent" puts a softly breathing amber lamp there (a native two-frame
 * crossfade, no app wake-ups) and turns the countdown amber, counting to the
 * end of the azkar time. Every widget asks to be redrawn at the snapshot's
 * next change (refreshAt), so these states appear and go on time.
 */
import type { ReactElement } from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import { asDashboard, type Snapshot } from '../domain/snapshot';
import type { WidgetTheme } from '../domain/types';
import { pinSvg } from '../art/pin';
import { weatherSvg } from '../art/weather';
import { arcSvg, skySvg } from '../art/sky';
import { wxOf, wxToneOf, type Rect } from '../art/weatherOver';
import { boardSvg, shieldSvg } from './svg';

export const WIDGET_NAMES = { shield: 'AzkarShield', times: 'AzkarTimes', board: 'AzkarBoard', wird: 'AzkarWird' } as const;

/** Opens the app on the wird (handled by AppShell through Linking). */
export const WIRD_URI = 'muslimshield://wird';

export interface WidgetPalette {
  readonly bg: ColorProp;
  readonly border: ColorProp;
  readonly panel: ColorProp;
  readonly text: ColorProp;
  readonly muted: ColorProp;
  readonly accent: ColorProp;
  readonly pill: ColorProp;
  readonly pillText: ColorProp;
  /** Hex for the native countdown text. */
  readonly countdown: string;
}

/** Two looks, chosen in Settings: glass dark (like the reference) and light paper. */
export const PALETTES: Record<WidgetTheme, WidgetPalette> = {
  dark: {
    bg: 'rgba(38, 42, 50, 0.94)',
    border: 'rgba(255, 255, 255, 0.08)',
    panel: 'rgba(74, 79, 90, 0.75)',
    text: '#FFFFFF',
    muted: '#C9CED8',
    accent: '#F6DC8C',
    pill: '#E3E8F7',
    pillText: '#14161C',
    countdown: '#FFFFFF',
  },
  light: {
    bg: 'rgba(250, 248, 242, 0.97)',
    border: '#E4DECF',
    panel: '#ECE8DD',
    text: '#1B1F27',
    muted: '#555C68',
    accent: '#8A5E0C',
    pill: '#0B6E4F',
    pillText: '#FFFFFF',
    countdown: '#1B1F27',
  },
};

/** The colours of the snapshot's look (Settings → الودجتات); «الأساسي» is PALETTES as before. */
export function paletteOf(s: Snapshot): WidgetPalette {
  const L = s.look;
  if (!L) return PALETTES[s.theme] ?? PALETTES.dark;
  return { bg: L.from as ColorProp, border: (L.border ?? CLEAR) as ColorProp, panel: L.panel as ColorProp, text: L.text as ColorProp, muted: L.muted as ColorProp, accent: L.accent as ColorProp, pill: L.pill as ColorProp, pillText: L.pillText as ColorProp, countdown: L.countdown };
}

/** The card's background: one colour, or the look's gradient (drawn natively, no picture). */
export function cardBackground(s: Snapshot): { backgroundColor: ColorProp } | { backgroundGradient: { from: ColorProp; to: ColorProp; orientation: 'TOP_BOTTOM' | 'TL_BR' | 'TR_BL' } } {
  const L = s.look;
  if (!L) return { backgroundColor: paletteOf(s).bg };
  if (L.from === L.to) return { backgroundColor: L.from as ColorProp };
  // The darker end at the top corner where the reading starts.
  return { backgroundGradient: { from: L.from as ColorProp, to: L.to as ColorProp, orientation: L.vertical ? 'TOP_BOTTOM' : s.lang === 'ar' ? 'TR_BL' : 'TL_BR' } };
}
export const AMBER = '#F2994A';
/** Root click data: open the app, and redraw at the next change. */
const rootData = (s: Snapshot) => ({ refreshAt: s.refreshAtMs + 1500 });
/** The sky picture in the times widget, the app's 150×62 drawing scaled down. */
/** Width of the next-prayer block (place, prayer and time, countdown) before scaling. */
const NEXT_W = 124;
/** The sky in the big widget: small, centred in the header between the shield and the next prayer. */
export const SKY_BOARD = { w: 68, h: 28 } as const;

/** A placed widget's size in dp, as Android reports it. */
export interface WidgetSize {
  width: number;
  height: number;
}

/** Height (dp) the big widget spends on everything but the medallions: padding, header, times. */
const BOARD_FIXED_H = 24 + 68 + (SKY_BOARD.h + 4) + (72 + 8) + 4;
const BOARD_COLS = 8;
const BOARD_ROWS = 4;
const BOARD_GAP = 5;
export const BOARD_CELL_MAX = 30;
export const BOARD_CELL_MIN = 22;
/** Cell size when the widget size is unknown (a typical 4x4 on a phone). */
export const BOARD_CELL_DEFAULT = 28;

/** Height of the big widget's header row (shield and title, next prayer and countdown) at widget text size f. */
function boardHeaderH(kb: number, f: number): number {
  return Math.max(sc(56, kb), line(sc(17, kb * f)) + line(sc(15, kb * f)), line(sc(13, kb * f)) + Math.max(sc(26, kb), line(sc(18, kb * f))) + Math.max(sc(26, kb), Math.round(sc(20, kb * f) * 1.3)));
}

/**
 * Medallion size for the big widget: as large as fits the room left under the
 * header, sky and times, so adding the sky never pushes the medallions out.
 */
export function boardCell(size?: WidgetSize, font = 1): number {
  if (!size || !(size.width > 0) || !(size.height > 0)) return BOARD_CELL_DEFAULT;
  // Larger widget text (Settings → Widget) makes the times panel taller: the medallions give way.
  const kb = widgetScale(size);
  const header = (f: number) => boardHeaderH(kb, f);
  // The header was planned 68 dp tall (BOARD_FIXED_H); its text rows may need more.
  const grow = (font > 1 ? panelHeight(sc(18, kb * font), sc(19, kb * font)) - panelHeight(sc(18, kb), sc(19, kb)) : 0) + Math.max(0, header(font) - 68);
  const byHeight = (size.height - BOARD_FIXED_H - grow - 6 - (BOARD_ROWS - 1) * BOARD_GAP) / BOARD_ROWS;
  const byWidth = (size.width - 28 - (BOARD_COLS - 1) * BOARD_GAP) / BOARD_COLS;
  // With larger widget text the medallions may get smaller than usual, so the times always fit.
  const min = grow > 0 ? 14 : BOARD_CELL_MIN;
  // Too short for the medallions (a 4x2 board on a narrow launcher, 180 dp): they give way
  // to the times, which were cut at the bottom (17 Dec).
  if (byHeight < 14) return 0;
  return Math.max(min, Math.min(BOARD_CELL_MAX, Math.floor(Math.min(byHeight, byWidth))));
}
/**
 * The real Bold face (a separate file, assets/fonts/IBMPlexSansArabicBold.ttf): with only the
 * Regular file Android faked the bold, which looked thin (Mohamed, 2 Dec). Sizes are dp
 * (allowFontScaling off), so the phone's font size never changes the widget: its own
 * size is Settings → Widget (snapshot.font).
 */
const FONT = 'IBMPlexSansArabicBold';
const CLEAR: ColorProp = '#00000000';

/** Children in reading order: Arabic rows run right to left. */
function ordered(s: Snapshot, items: ReactElement[]): ReactElement[] {
  return s.lang === 'ar' ? [...items].reverse() : items;
}

/** While the azkar time is running out, the countdown, the closing time and the shield flash. */
const urgentOf = (s: Snapshot) => s.azkarAlert.level === 'urgent' && s.azkarAlert.endsAtMs !== null;

/**
 * Native flash drawn by the launcher over a slot (a ViewFlipper crossfade, so
 * it costs no wake-ups): 'glow' is a soft amber rounded frame for text, 'halo'
 * an amber ring around the shield.
 */
export type FlashStyle = 'glow' | 'halo';

/** Wraps a piece of the widget so it flashes while the azkar time runs out. */
export function Flash({
  snapshot,
  kind,
  on = true,
  padding = 0,
  size,
  children,
}: {
  snapshot: Snapshot;
  kind: FlashStyle;
  on?: boolean;
  padding?: number;
  /** The slot's exact size: the shield's glow is drawn in the shield's own outline, so it must sit on it exactly. */
  size?: { width: number; height: number };
  children: ReactElement;
}) {
  if (!on || !urgentOf(snapshot)) return children;
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ pulse: kind }} accessibilityLabel={snapshot.azkarAlert.endsLabel} style={{ padding, ...(size ?? {}) }}>
      {children}
    </FlexWidget>
  );
}

/**
 * Width of the live countdown in em at its text size, with room to spare. The native
 * Chronometer shows "MM:SS" under an hour but "H:MM:SS" above it (and "HH:MM:SS" from
 * ten hours, Isha to Fajr in winter): sized for "01:55" alone it was cut to «٥:٢…» on
 * a narrow launcher (Mohamed, 17 Dec). Sized for the time left when the widget is drawn;
 * the countdown only gets shorter until the next redraw.
 */
export function countEms(snapshot: Snapshot): number {
  const target = urgentOf(snapshot) ? snapshot.azkarAlert.endsAtMs! : snapshot.next.atMs;
  const left = snapshot.builtAtMs === undefined ? Infinity : target - snapshot.builtAtMs;
  if (left < 3600_000) return 3.2;
  if (left < 36_000_000) return 4.3;
  return 5;
}

/**
 * Reserved slot for the live countdown. The native Chronometer is drawn over
 * this area; tapping it opens the app like the rest of the widget.
 */
export function CountdownSlot({ snapshot, width, height, size }: { snapshot: Snapshot; width: number; height: number; size: number }) {
  const C = paletteOf(snapshot);
  // While the azkar time is running out, count to its end in amber, flashing.
  const urgent = urgentOf(snapshot);
  // The seconds switched off (Settings → الودجتات): the time left in hours and minutes, redrawn each minute.
  if (!urgent && snapshot.show && !snapshot.show.seconds) {
    return (
      <FlexWidget accessibilityLabel={snapshot.next.countdown} style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
        <TextWidget allowFontScaling={false} text={snapshot.next.left} maxLines={1} style={{ fontSize: fitSize(snapshot.next.left, width, size), color: C.countdown as ColorProp, fontFamily: FONT, fontWeight: 'bold' }} />
      </FlexWidget>
    );
  }
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      clickActionData={{
        countdownTo: urgent ? snapshot.azkarAlert.endsAtMs! : snapshot.next.atMs,
        color: urgent ? AMBER : C.countdown,
        size,
        ...(urgent ? { flash: true } : {}),
        refreshAt: snapshot.refreshAtMs + 1500,
      }}
      accessibilityLabel={urgent ? snapshot.azkarAlert.endsLabel : snapshot.next.countdown}
      style={{ width, height }}
    />
  );
}

/**
 * The azkar alert by the shield: an amber "!" when due, a breathing lamp
 * (native crossfade drawn over this slot) when the time is running out.
 */
export function AlertMark({ snapshot, size = 18 }: { snapshot: Snapshot; size?: number }) {
  const level = snapshot.azkarAlert.level;
  if (level === 'none') return null;
  if (level === 'urgent') {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        clickActionData={{ pulse: true, refreshAt: snapshot.refreshAtMs + 1500 }}
        accessibilityLabel={snapshot.azkarAlert.endsLabel}
        style={{ width: size + 6, height: size + 6 }}
      />
    );
  }
  return (
    <FlexWidget style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: AMBER, alignItems: 'center', justifyContent: 'center' }}>
      <TextWidget allowFontScaling={false} text="!" style={{ fontSize: size * 0.72, color: '#FFFFFF', fontFamily: FONT, fontWeight: 'bold' }} />
    </FlexWidget>
  );
}

/**
 * One rounded panel: prayer names above their times, the next prayer's time in
 * a light pill — no box per prayer. Fajr sits on the reading start side.
 */
/**
 * The Hijri date line: day and month in the muted colour, then the year in the
 * accent colour (the app shows the Hijri year that way everywhere). Both parts
 * share one size, fitted to the width.
 */
function HijriLine({ snapshot, width, size, color }: { snapshot: Snapshot; width: number; size: number; color?: ColorProp }) {
  const C = paletteOf(snapshot);
  const { hijri, hijriYear } = snapshot.dates;
  // Less the gap between the two parts, so the pair never runs past its width.
  const fs = fitSize(`${hijri} ${hijriYear}`, width - 10, size);
  // At the smallest size a long month name is cut short, so the year never runs into the arc.
  const yearW = Math.ceil(textEms(hijriYear, 0.5) * fs) + 2;
  const dayW = Math.max(20, width - yearW - Math.round(fs * 0.3) - 2);
  const dayFits = textEms(hijri, 0.5) * fs <= dayW;
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(snapshot, [
        <TextWidget allowFontScaling={false} key="d" text={hijri} maxLines={1} truncate="END" style={{ ...(dayFits ? {} : { width: dayW }), fontSize: fs, color: color ?? C.muted, fontFamily: FONT, fontWeight: 'bold' }} />,
        <FlexWidget key="gap" style={{ width: Math.round(fs * 0.3) }} />,
        <TextWidget allowFontScaling={false} key="y" text={hijriYear} maxLines={1} style={{ fontSize: fs, color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />,
      ])}
    </FlexWidget>
  );
}

/**
 * A font size at which `text` fits `width` dp on one line: about 0.6 em a
 * character in bold (generous for Arabic, right for "11:41 AM"), never below 9.
 * The panel's columns are equal, so long 12-hour times and long names shrink.
 */
export function fitSize(text: string, width: number, base: number): number {
  return Math.max(9, Math.min(base, Math.floor(width / Math.max(0.5, textEms(text, 0.5)))));
}

/**
 * A text's width in em, estimated: Arabic letters join and run narrower than
 * Latin capitals and digits. `arabic` is the em per Arabic character: 0.5 is
 * safe for short lines with digits (the panel); plain prose runs nearer 0.42.
 */
export function textEms(text: string, arabic = 0.42): number {
  return Math.max(1, text.length) * (/[\u0600-\u06FF]/.test(text) ? arabic : 0.6);
}

/**
 * The letters written under the dashboard's arch (the next prayer, and its countdown on the
 * horizon), as boxes in the arch's drawing: the weather drawn on the sun or the moon keeps clear of them.
 */
export function dashSkyWords(snapshot: Snapshot, L: { skyW: number; skyH: number; nextSize: number; countSize: number }, showNext: boolean): Rect[] {
  const countH = showNext ? Math.round(L.countSize * 1.3) : 1;
  const ink = (size: number, mid: number, wd: number): Rect => ({ x: (L.skyW - wd) / 2 - 2, y: mid - 0.6 * size - 1, w: wd + 4, h: 1.2 * size + 2 });
  const out: Rect[] = [];
  if (showNext) out.push(ink(L.countSize, L.skyH - 3 - countH / 2, Math.min(L.skyW, countEms(snapshot) * L.countSize)));
  // The name sits on the countdown, inside a one-dp flash frame.
  out.push(ink(L.nextSize, L.skyH - 3 - countH - 1 - line(L.nextSize) / 2, Math.min(L.skyW, textEms(snapshot.next.name, 0.5) * L.nextSize)));
  return out;
}

/** Soft red for the prayers of a session whose azkar are still pending (snapshot.missed). */
export const MISSED = {
  dark: { bg: 'rgba(232, 96, 88, 0.20)', border: 'rgba(240, 128, 120, 0.70)' },
  light: { bg: 'rgba(214, 69, 60, 0.10)', border: 'rgba(200, 70, 62, 0.55)' },
} as const;

/** Line height (em) of a widget text: Android keeps the font padding, the face's full height. */
export const LINE_EM = 1.64;
const line = (size: number) => Math.ceil(size * LINE_EM);

/** Height (dp) the times panel takes for these sizes, as PrayerPanel draws it. */
export function panelHeight(nameSize: number, timeSize: number, padV = 7): number {
  return 2 * padV + line(nameSize) + 2 + 2 + line(timeSize) + 2;
}

export function PrayerPanel({
  snapshot,
  marginTop = 0,
  nameSize = 17,
  timeSize = 18,
  width = 340,
  padV = 7,
}: {
  snapshot: Snapshot;
  marginTop?: number;
  nameSize?: number;
  timeSize?: number;
  width?: number;
  padV?: number;
}) {
  const C = paletteOf(snapshot);
  // Sunrise (optional, off by default) sits after Fajr, in the muted colour: it is not a prayer.
  const rows = snapshot.prayers.flatMap((p) =>
    p.id === 'fajr' && snapshot.sunrise.showInWidget
      ? [p, { id: 'sunrise' as const, name: snapshot.sunrise.name, time: snapshot.sunrise.time, isNext: false }]
      : [p],
  );
  const shrink = rows.length > 5 ? 2 : 0;
  const cols = snapshot.lang === 'ar' ? [...rows].reverse() : rows;
  // The card's padding (12 each side) and the panel's (4 each side), split into equal columns.
  const colW = (width - 32) / cols.length;
  const missed = new Set<string>(snapshot.missed ?? []);
  const red = MISSED[snapshot.theme] ?? MISSED.dark;
  const pillPad = Math.max(2, 4 - shrink);
  // One size for all the names and one for all the times: the longest decides.
  const nameFs = Math.min(...cols.map((p) => fitSize(p.name, colW - 4, nameSize - shrink)));
  const timeFs = Math.min(...cols.map((p) => fitSize(p.time, colW - 2 * pillPad - 4, timeSize - shrink)));
  const cell = (p: (typeof rows)[number]) => {
    const quiet = p.id === 'sunrise';
    const flashing = urgentOf(snapshot) && p.id === snapshot.azkarAlert.endsAt;
    return (
      <FlexWidget
        key={p.id}
        {...(flashing ? { clickAction: 'OPEN_APP', clickActionData: { pulse: 'glow' }, accessibilityLabel: snapshot.azkarAlert.endsLabel } : {})}
        style={{ flex: 1, flexDirection: 'column', alignItems: 'center' }}
      >
        <TextWidget allowFontScaling={false} text={p.name} maxLines={1} style={{ fontSize: nameFs, color: quiet ? C.muted : C.text, fontFamily: FONT, fontWeight: 'bold' }} />
        <FlexWidget style={{ marginTop: 2, paddingHorizontal: pillPad, paddingVertical: 1, borderRadius: 14, backgroundColor: p.isNext ? C.pill : CLEAR }}>
          <TextWidget allowFontScaling={false} text={p.time} maxLines={1} style={{ fontSize: timeFs, fontWeight: 'bold', color: p.isNext ? C.pillText : quiet ? C.muted : C.text, fontFamily: FONT }} />
        </FlexWidget>
      </FlexWidget>
    );
  };
  // Neighbouring prayers of a pending session share one soft red, outlined box.
  const groups: { red: boolean; items: typeof rows }[] = [];
  for (const p of cols) {
    const r = missed.has(p.id);
    const last = groups[groups.length - 1];
    if (last && last.red === r) last.items.push(p);
    else groups.push({ red: r, items: [p] });
  }
  return (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop, backgroundColor: C.panel, borderRadius: 18, paddingVertical: padV, paddingHorizontal: 4 }}>
      {groups.map((g, i) =>
        g.red ? (
          <FlexWidget
            key={`g${i}`}
            style={{ flex: g.items.length, flexDirection: 'row', marginTop: -Math.min(4, padV - 1), marginBottom: -Math.min(4, padV - 1), paddingVertical: Math.min(4, padV - 1), backgroundColor: red.bg, borderRadius: 14, borderWidth: 1.5, borderColor: red.border }}
          >
            {g.items.map(cell)}
          </FlexWidget>
        ) : (
          g.items.map(cell)
        ),
      )}
    </FlexWidget>
  );
}

function card(s: Snapshot) {
  const C = paletteOf(s);
  const border = s.look ? s.look.border !== null : s.theme === 'light';
  return {
    height: 'match_parent' as const,
    width: 'match_parent' as const,
    ...cardBackground(s),
    borderRadius: 26,
    borderWidth: border ? 1 : 0,
    borderColor: C.border,
  };
}

/** Small 2x2: the shield and the count; the shield takes the height the text leaves. */
export function ShieldWidget({ snapshot, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const C = paletteOf(snapshot);
  const alert = snapshot.azkarAlert.level !== 'none';
  const H = size && size.height > 0 ? size.height : 170;
  const W = size && size.width > 0 ? size.width : 170;
  const date = snapshot.show?.date !== false;
  const textOf = (f: number) => (date ? line(Math.round(12 * f)) : 0) + line(Math.round(17 * f)) + Math.max(line(Math.round(15 * f)), alert ? 22 : 0);
  // A small square (2x2 on a narrow launcher) with large widget text: the text steps down so
  // the smallest shield and both lines still fit (17 Dec).
  let f = snapshot.font ?? 1;
  while (f > 0.8 && 16 + 6 + Math.round((40 * 96) / 86) + textOf(f) > H) f -= 0.05;
  const titleSize = Math.round(17 * f);
  const countSize = Math.round(15 * f);
  const textH = textOf(f);
  const shieldW = Math.max(40, Math.min(140, Math.floor((H - 16 - 6 - textH) / (96 / 86)), W - 16));
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(snapshot), flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
      {date ? <TextWidget allowFontScaling={false} text={snapshot.dates.short} maxLines={1} style={{ fontSize: fitSize(snapshot.dates.short, W - 20, Math.round(12 * f)), color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} /> : <FlexWidget style={{ height: 1 }} />}
      <Flash snapshot={snapshot} kind="halo" size={{ width: shieldW, height: Math.round((shieldW * 96) / 86) }}>
        <SvgWidget svg={shieldSvg(snapshot.summary.percent, shieldW, snapshot.theme, snapshot.percentLabel)} style={{ height: Math.round((shieldW * 96) / 86), width: shieldW }} />
      </Flash>
      <TextWidget allowFontScaling={false} text={snapshot.title} maxLines={1} style={{ fontSize: fitSize(snapshot.title, W - 20, titleSize), color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        {ordered(snapshot, [
          <TextWidget allowFontScaling={false} key="n" text={snapshot.count} style={{ fontSize: countSize, color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />,
          ...(alert ? [<FlexWidget key="gap" style={{ width: 6 }} />, <AlertMark key="a" snapshot={snapshot} size={16} />] : []),
        ])}
      </FlexWidget>
    </FlexWidget>
  );
}

/** Reference size of the wide widgets (dp): everything is drawn for it and scaled down below it. */
const REF_W = 368;
const REF_MEDIUM_H = 183;

/**
 * Scale for a widget drawn at `size`: 1 on a large phone, smaller on narrow
 * or short cells (never below 0.72, never above 1). Unknown size → 1.
 */
export function widgetScale(size: WidgetSize | undefined, refH?: number): number {
  if (!size || !(size.width > 0) || !(size.height > 0)) return 1;
  const byW = size.width / REF_W;
  const byH = refH ? size.height / refH : 1;
  return Math.max(0.72, Math.min(1, byW, byH));
}
const sc = (n: number, s: number) => Math.round(n * s);

/**
 * Wide 4x2, design ج (Mohamed, 29 Nov): three columns over the times. The
 * shield, large, at the start (right in Arabic); the Hijri date, the Gregorian
 * date and the place stacked tight in the middle; at the end the sun/moon arc,
 * large, with the next prayer and its countdown inside it. Spare height goes
 * above and below the whole, never between the lines.
 */
export function TimesWidget({ snapshot: given, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  // The dashboard keeps «الأساسي» under «الافتراضي» (Mohamed, 20 Dec 23:24); only its colours ever change.
  const snapshot = asDashboard(given);
  const C = paletteOf(snapshot);
  const rtl = snapshot.lang === 'ar';
  const f = snapshot.font ?? 1;
  const W = size && size.width > 0 ? size.width : REF_W;
  const H = size && size.height > 0 ? size.height : REF_MEDIUM_H;
  // Widths follow the widget's width; heights (and the text) grow or shrink until the
  // whole fills the widget's height, so no band is left empty above or below (Mohamed, 2 Dec).
  const kW = Math.max(0.72, Math.min(1.25, W / REF_W));
  const inner = W - 24;
  // What the widgets show (Settings → الودجتات): the layout stays, a part switched off is left out.
  const show = snapshot.show ?? { temp: true, seconds: true, azkar: true, date: true, next: true };
  const alert = show.azkar && snapshot.azkarAlert.level !== 'none';
  const gap = 8;
  const hijriText = `${snapshot.dates.hijri} ${snapshot.dates.hijriYear}`;
  const placeText = snapshot.area ? `${snapshot.place}${rtl ? '، ' : ', '}${snapshot.area}` : snapshot.place;

  // g scales the drawings (shield, arc, spacing), t the text.
  const plan = (g: number, t: number) => {
    const k = g;
    const iconW = show.azkar ? Math.round(Math.min(56 * k, (72 * kW) / Math.sqrt(Math.max(1, f)))) : 0;
    const alertW = alert ? Math.round(Math.min(22 * k, 26 * kW)) : 0;
    // The arc gives up width (down to 76 dp) before the Hijri date drops below 10, so long month names (German) never run into it.
    // The dates come first: the arc gives up width (down to 76 dp) so the Hijri date can reach its
    // designed size; it never takes more than 110 dp.
    const skyW0 = sc(110, kW);
    const wantDate = Math.round(15 * t);
    const room0 = inner - iconW - alertW - skyW0 - gap * 2 - (alert ? 4 : 0);
    const short = Math.max(0, Math.ceil(Math.max(textEms(hijriText), textEms(snapshot.dates.gregorian)) * wantDate + 10 - room0));
    // Larger widget text takes more of the arc's width.
    const skyW = skyW0 - Math.min(short, Math.max(0, skyW0 - sc(f > 1 ? 72 : 88, kW)));
    const skyH = Math.round(Math.min(68 * k, skyW * 0.8));
    const colW = inner - iconW - alertW - skyW - gap * 2 - (alert ? 4 : 0);
    const dateSize = Math.max(9, Math.min(Math.round(15 * t), Math.floor((colW - 10) / textEms(hijriText))));
    const gregSize = Math.max(9, Math.min(dateSize, Math.floor(colW / textEms(snapshot.dates.gregorian))));
    const pin = { w: Math.round(10 * Math.min(k, 1.3)), h: Math.round(13 * Math.min(k, 1.3)) };
    // The temperature ends the place line (Mohamed, 17 Dec): picture and degrees, as big as
    // the Gregorian date but never bigger than 14 at the designed size; the place gives way first.
    const tempSize = snapshot.weather ? Math.min(gregSize, Math.round(14 * t)) : 0;
    const tempIcon = snapshot.weather ? Math.round(tempSize * 1.35) : 0;
    // Digits and the degree sign, Arabic-Indic too, run about 0.62 em each in bold (textEms counts Arabic digits as letters).
    const tempW = snapshot.weather ? tempIcon + 3 + Math.ceil(snapshot.weather.deg.length * 0.62 * tempSize) + 2 : 0;
    const placeW = colW - pin.w - 5 - (tempW ? tempW + 6 : 0);
    // The place never outgrows the dates above it.
    const placeSize = Math.min(fitSize(placeText, placeW, Math.round(13 * t)), gregSize);
    // With the temperature the place takes only its own width, so the degrees sit right after it
    // rather than at the far end of the column.
    const placeBox = snapshot.weather ? Math.min(placeW, Math.ceil(textEms(placeText) * placeSize * 1.12) + 4) : placeW;
    // The next prayer and the countdown stay inside the arch: "01:55" is about 3 em wide in bold.
    const nextSize = fitSize(snapshot.next.name, Math.round(skyW * 0.5), Math.round(Math.min(13 * t, skyW / 6)));
    const countSize = Math.round(Math.min(19 * t, 24 * kW, (skyW - 24) / countEms(snapshot)));
    const nameSize = Math.round(15 * t);
    const timeSize = Math.round(16 * t);
    const padV = Math.max(5, Math.round(7 * k));
    const datesH = line(dateSize) + line(gregSize) + 2 + Math.max(line(placeSize), pin.h, tempSize ? line(tempSize) : 0);
    // The arc holds the next prayer and the countdown on its horizon.
    const skyNeed = Math.ceil((line(nextSize) + Math.round(countSize * 1.3) + 3) / 0.8);
    const topH = Math.max(Math.round(iconW * 1.1), skyH, datesH, skyNeed);
    const marginTop = Math.round(8 * Math.min(k, 1.4));
    const total = 20 + topH + marginTop + panelHeight(nameSize, timeSize, padV);
    return { iconW, alertW, skyW, skyH: Math.max(skyH, skyNeed), colW, dateSize, gregSize, pin, placeW, placeBox, placeSize, tempSize, tempIcon, tempW, nextSize, countSize, nameSize, timeSize, padV, marginTop, total };
  };
  // First the largest scale at which everything fits the height at the designed text size;
  // then the widget's own text size (Settings → Widget) scales the text from there, and the
  // drawings give way for larger text, or grow into the room smaller text leaves.
  const fit = (t: (g: number) => number) => {
    for (let g = 1.8; g > 0.72; g -= 0.02) {
      const p = plan(g, t(g));
      if (p.total <= H) return { ...p, g };
    }
    return null;
  };
  const base = fit((g) => g) ?? { ...plan(0.72, 0.72), g: 0.72 };
  let L = f === 1 ? base : fit(() => base.g * f);
  // Text too large even with the smallest drawings: shrink the text until it fits.
  for (let t = base.g * f; !L && t > 0.6; t -= 0.03) L = fit(() => t);
  L = L ?? { ...plan(0.72, 0.6), g: 0.72 };
  // Height still left (the text is held back by the width): between the rows and inside the
  // times panel, never as empty bands at the top and bottom edges.
  const extra = Math.max(0, H - L.total - 2);
  const padV = L.padV + Math.floor(extra / 4);
  const rowGap = L.marginTop + Math.floor(extra / 4);
  const topH = Math.max(0, H - 20 - rowGap - panelHeight(L.nameSize, L.timeSize, padV) - 2);
  const countW = Math.round(Math.max(96 * kW, L.countSize * 5));
  const align = rtl ? 'flex-end' : 'flex-start';

  const top = (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: topH, alignItems: 'center' }}>
      {ordered(snapshot, [
        ...(show.azkar
          ? [
              <FlexWidget key="shield" style={{ width: L.iconW, alignItems: 'center' }}>
                <Flash snapshot={snapshot} kind="halo" size={{ width: L.iconW, height: Math.round(L.iconW * 1.1) }}>
                  <SvgWidget svg={shieldSvg(snapshot.summary.percent, L.iconW, snapshot.theme, snapshot.percentLabel)} style={{ height: Math.round(L.iconW * 1.1), width: L.iconW }} />
                </Flash>
              </FlexWidget>,
            ]
          : []),
        // The azkar alert sits right by the shield.
        ...(alert
          ? [
              <FlexWidget key="alert" style={{ width: L.alertW, alignItems: 'center', marginLeft: rtl ? 0 : 4, marginRight: rtl ? 4 : 0 }}>
                <AlertMark snapshot={snapshot} size={Math.round(L.alertW * 0.9)} />
              </FlexWidget>,
            ]
          : []),
        <FlexWidget key="dates" style={{ width: L.colW, marginLeft: gap, marginRight: gap, flexDirection: 'column', alignItems: align }}>
          {show.date ? <HijriLine snapshot={snapshot} width={L.colW} size={L.dateSize} color={C.text} /> : <FlexWidget style={{ height: 1 }} />}
          {show.date ? <TextWidget allowFontScaling={false} text={snapshot.dates.gregorian} maxLines={1} truncate="END" style={{ fontSize: L.gregSize, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} /> : <FlexWidget style={{ height: 1 }} />}
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
            {ordered(snapshot, [
              <SvgWidget key="pin" svg={pinSvg(C.muted)} style={{ width: L.pin.w, height: L.pin.h }} />,
              <FlexWidget key="gap" style={{ width: 5 }} />,
              <TextWidget
                allowFontScaling={false}
                key="place"
                text={placeText}
                maxLines={1}
                truncate="END"
                style={{ width: L.placeBox, fontSize: L.placeSize, color: C.muted, fontFamily: FONT, fontWeight: 'bold', textAlign: rtl ? 'right' : 'left' }}
              />,
              ...(snapshot.weather
                ? [
                    <FlexWidget key="tgap" style={{ width: 6 }} />,
                    <FlexWidget key="temp" accessibilityLabel={snapshot.weather.a11y} style={{ width: L.tempW, flexDirection: 'row', alignItems: 'center' }}>
                      {ordered(snapshot, [
                        <SvgWidget key="sky" svg={weatherSvg(snapshot.weather.kind, snapshot.theme === 'light')} style={{ width: L.tempIcon, height: L.tempIcon }} />,
                        <FlexWidget key="g" style={{ width: 3 }} />,
                        <TextWidget key="deg" allowFontScaling={false} text={snapshot.weather.deg} maxLines={1} style={{ fontSize: L.tempSize, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />,
                      ])}
                    </FlexWidget>,
                  ]
                : []),
            ])}
          </FlexWidget>
        </FlexWidget>,
        <OverlapWidget key="sky" style={{ width: L.skyW, height: L.skyH }}>
          <SvgWidget svg={arcSvg(snapshot.sky, C.text, L.skyW, L.skyH, snapshot.theme === 'light' ? '#7C869A' : undefined, wxOf(snapshot.weather?.kind), dashSkyWords(snapshot, L, show.next), wxToneOf(snapshot.look?.id, snapshot.theme))} style={{ width: L.skyW, height: L.skyH }} />
          {/* The next prayer and its countdown sit under the arch, on the horizon. */}
          <FlexWidget style={{ width: L.skyW, height: L.skyH, flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 3 }}>
            <Flash snapshot={snapshot} kind="glow" on={snapshot.next.id === snapshot.azkarAlert.endsAt} padding={1}>
              <TextWidget allowFontScaling={false} text={snapshot.next.name} maxLines={1} style={{ fontSize: L.nextSize, color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />
            </Flash>
            {show.next ? <CountdownSlot snapshot={snapshot} width={Math.min(countW, L.skyW)} height={Math.round(L.countSize * 1.3)} size={L.countSize} /> : <FlexWidget style={{ height: 1 }} />}
          </FlexWidget>
        </OverlapWidget>,
      ])}
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(snapshot), paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'column', justifyContent: 'center' }}>
      {top}
      <PrayerPanel snapshot={snapshot} marginTop={rowGap} nameSize={L.nameSize} timeSize={L.timeSize} width={W} padV={padV} />
    </FlexWidget>
  );
}

/**
 * Large 4x4, laid out like the medium one: the shield and its title at the
 * start (right in Arabic), the sky in the middle, the next prayer with its
 * countdown at the end; then the medallions, sized to fit; the times last.
 */
export function BoardWidget({ snapshot, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const C = paletteOf(snapshot);
  const cell = boardCell(size, snapshot.font ?? 1);
  const kb = widgetScale(size);
  // Too short for the chosen widget text even without the medallions (a 4x2 board on a narrow
  // launcher with large text): the text steps down until the header and the times fit (17 Dec).
  let font = snapshot.font ?? 1;
  if (cell === 0 && size && size.height > 0)
    while (font > 0.8 && 24 + boardHeaderH(kb, font) + 8 + panelHeight(sc(18, kb * font), sc(19, kb * font)) > size.height) font -= 0.05;
  const fb = kb * font;
  const rtl = snapshot.lang === 'ar';
  const align = rtl ? 'flex-end' : 'flex-start';
  const nextW = sc(NEXT_W, kb);
  const showNext = snapshot.show?.next !== false;
  const topLine = snapshot.show?.date === false ? snapshot.place : snapshot.dates.short;
  const nextText = showNext ? `${snapshot.next.name} ${snapshot.next.time}` : snapshot.next.name;
  const nextSize = fitSize(nextText, nextW - 6, sc(18, fb));
  // Rows as tall as their text (larger widget text makes them taller), so the countdown never sits on the prayer.
  const nextH = Math.max(sc(26, kb), line(nextSize));
  // The countdown stays inside its column whatever it shows ("H:MM:SS" is wider than "MM:SS").
  const countSize = Math.min(sc(20, fb), Math.floor((nextW - 4) / countEms(snapshot)));
  const countH = Math.max(sc(26, kb), Math.round(countSize * 1.3));
  const nextBlock = (
    <FlexWidget key="next" style={{ width: nextW, flexDirection: 'column', alignItems: 'flex-end' }}>
      {/* The short date at the top (Mohamed, 20 Dec 23:14), in the place line's room; the place when the date is off. */}
      <TextWidget allowFontScaling={false} text={topLine} maxLines={1} style={{ fontSize: fitSize(topLine, nextW - 4, sc(13, fb)), color: snapshot.show?.date === false ? C.muted : C.accent, fontFamily: FONT, fontWeight: 'bold' }} />
      <Flash snapshot={snapshot} kind="glow" on={snapshot.next.id === snapshot.azkarAlert.endsAt} padding={2}>
        <TextWidget allowFontScaling={false} text={nextText} maxLines={1} style={{ adjustsFontSizeToFit: true, width: nextW - 4, height: nextH, fontSize: nextSize, color: C.text, fontFamily: FONT, fontWeight: 'bold', textAlign: 'right' }} />
      </Flash>
      {showNext ? <CountdownSlot snapshot={snapshot} width={Math.min(nextW, Math.max(sc(104, kb), Math.round(countSize * countEms(snapshot))))} height={countH} size={countSize} /> : <FlexWidget style={{ height: countH }} />}
    </FlexWidget>
  );
  // What is left for the title beside the shield, the sky and the next-prayer block.
  const titleW = (size?.width ?? 340) - 24 - sc(NEXT_W, kb) - sc(50, kb) - 20;
  const shieldBlock = (
    <FlexWidget key="shield" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
      {ordered(snapshot, [
        <Flash key="s" snapshot={snapshot} kind="halo" size={{ width: sc(50, kb), height: sc(56, kb) }}>
          <SvgWidget svg={shieldSvg(snapshot.summary.percent, sc(50, kb), snapshot.theme, snapshot.percentLabel)} style={{ height: sc(56, kb), width: sc(50, kb) }} />
        </Flash>,
        ...(snapshot.azkarAlert.level === 'none' ? [] : [<AlertMark key="alert" snapshot={snapshot} size={16} />]),
        <FlexWidget key="t" style={{ width: titleW, flexDirection: 'column', alignItems: align, marginLeft: rtl ? 0 : 8, marginRight: rtl ? 8 : 0 }}>
          <TextWidget allowFontScaling={false} text={snapshot.title} maxLines={1} truncate="END" style={{ fontSize: fitSize(snapshot.title, titleW - 6, sc(17, fb)), color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <TextWidget allowFontScaling={false} text={snapshot.count} maxLines={1} style={{ fontSize: sc(15, fb), color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
  // Without the medallions the sky stays only where the height has room for it as well.
  const showSky = cell > 0 || !size || size.height >= 24 + 68 + SKY_BOARD.h + 8 + panelHeight(sc(18, fb), sc(19, fb));
  // The sun or moon arc gets its own small row under the header, leaving the
  // header's width to the large, bold text.
  const sky = (
    <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginTop: 4 }}>
      <SvgWidget svg={skySvg(snapshot.sky, C.text, undefined, undefined, wxOf(snapshot.weather?.kind), wxToneOf(snapshot.look?.id, snapshot.theme))} style={{ width: SKY_BOARD.w, height: SKY_BOARD.h }} />
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(snapshot), padding: 12, flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
        {rtl ? [nextBlock, shieldBlock] : [shieldBlock, nextBlock]}
      </FlexWidget>
      {showSky ? sky : null}
      {cell > 0 ? (
        <FlexWidget style={{ flex: 1, width: 'match_parent', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
          <SvgWidget
            svg={boardSvg(snapshot.cells, snapshot.session.kind, BOARD_COLS, cell, BOARD_GAP, snapshot.theme, rtl)}
            style={{ width: BOARD_COLS * cell + (BOARD_COLS - 1) * BOARD_GAP, height: 6 + BOARD_ROWS * cell + (BOARD_ROWS - 1) * BOARD_GAP }}
          />
        </FlexWidget>
      ) : null}
      <PrayerPanel snapshot={snapshot} marginTop={8} nameSize={sc(18, fb)} timeSize={sc(19, fb)} width={size?.width} />
    </FlexWidget>
  );
}

/**
 * «ورد الختمة» widget: today's portion (from – to, pages), or that it is read
 * with tomorrow's pages, and the khatma's progress. A tap opens the wird.
 */
export function WirdWidget({ snapshot, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const C = paletteOf(snapshot);
  const w = snapshot.wird;
  const k = widgetScale(size, 150);
  const kf = k * (snapshot.font ?? 1);
  // The portion line may wrap to two lines: shrink it until the whole card fits the height.
  const H = size && size.height > 0 ? size.height : 150;
  const date = snapshot.show?.date !== false;
  const fixedH = (date ? line(Math.round(12 * kf)) + 2 : 0) + 2 * Math.round(12 * k) + Math.max(line(Math.round(15 * kf)), Math.round((16 * k * 134) / 120)) + Math.round(6 * k) + (w.sub ? 2 + line(Math.round(13 * kf)) : 1) + (w.state === 'none' ? 1 : Math.round(10 * k) + 6);
  const lineSize = Math.max(10, Math.min(Math.round(18 * kf), Math.floor((H - fixedH - 2) / (2 * LINE_EM))));
  const align = snapshot.lang === 'ar' ? ('flex-end' as const) : ('flex-start' as const);
  const fill = Math.round(Math.max(0, Math.min(1, w.progress)) * 1000);
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIRD_URI }}
      accessibilityLabel={`${w.title} ${w.line}`}
      style={{ ...card(snapshot), flexDirection: 'column', justifyContent: 'center', alignItems: align, paddingHorizontal: Math.round(16 * k), paddingVertical: Math.round(12 * k) }}
    >
      {date ? <TextWidget allowFontScaling={false} text={snapshot.dates.line} maxLines={1} style={{ marginBottom: 2, fontSize: fitSize(snapshot.dates.line, (size?.width ?? 340) - 2 * Math.round(16 * k), Math.round(12 * kf)), color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} /> : <FlexWidget style={{ height: 1 }} />}
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'space-between', alignItems: 'center' }}>
        {ordered(snapshot, [
          // The shield in every widget (Mohamed, 20 Dec): small, beside the title; a tap opens the session's azkar.
          <FlexWidget key="t" style={{ flexDirection: 'row', alignItems: 'center' }}>
            {ordered(snapshot, [
              ...(snapshot.show?.azkar === false
                ? []
                : [
                    <FlexWidget key="s" clickAction="OPEN_URI" clickActionData={{ uri: `muslimshield://azkar/${snapshot.session.kind}` }} accessibilityLabel={`${snapshot.title} ${snapshot.percentLabel}`}>
                      <SvgWidget svg={shieldSvg(snapshot.summary.percent, Math.round(16 * k), snapshot.theme, '')} style={{ width: Math.round(16 * k), height: Math.round((16 * k * 134) / 120) }} />
                    </FlexWidget>,
                    <FlexWidget key="g" style={{ width: 6 }} />,
                  ]),
              <TextWidget allowFontScaling={false} key="tt" text={w.title} maxLines={1} style={{ fontSize: Math.round(15 * kf), color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />,
            ])}
          </FlexWidget>,
          <TextWidget allowFontScaling={false} key="p" text={w.percentLabel} maxLines={1} style={{ fontSize: Math.round(13 * kf), color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />,
        ])}
      </FlexWidget>
      <TextWidget allowFontScaling={false} text={w.line} maxLines={2} style={{ marginTop: Math.round(6 * k), fontSize: lineSize, color: C.text, fontFamily: FONT, fontWeight: 'bold', textAlign: snapshot.lang === 'ar' ? 'right' : 'left' }} />
      {w.sub ? <TextWidget allowFontScaling={false} text={w.sub} maxLines={1} style={{ marginTop: 2, fontSize: Math.round(13 * kf), color: C.muted, fontFamily: FONT }} /> : <FlexWidget style={{ height: 1 }} />}
      {w.state === 'none' ? (
        <FlexWidget style={{ height: 1 }} />
      ) : (
        <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 6, marginTop: Math.round(10 * k), borderRadius: 3, backgroundColor: C.panel }}>
          {ordered(snapshot, [
            <FlexWidget key="f" style={{ flex: Math.max(1, fill), height: 6, borderRadius: 3, backgroundColor: C.accent }} />,
            <FlexWidget key="r" style={{ flex: Math.max(1, 1000 - fill), height: 6 }} />,
          ])}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
