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
import { type Snapshot } from '../domain/snapshot';
import { isRtl, type WidgetTheme } from '../domain/types';
import { pinSvg } from '../art/pin';
import { weatherSvg } from '../art/weather';
import { arcSvg, domeHolds, domeSvg, planDome } from '../art/sky';
import { DISC, discFor, sunReach } from '../art/discPlace';
import { wxOf, wxToneOf, type Rect } from '../art/weatherOver';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import { boardSvg, shieldSvg } from './svg';

export const WIDGET_NAMES = { shield: 'AzkarShield', times: 'AzkarTimes', board: 'AzkarBoard', wird: 'AzkarWird', all: 'AzkarAll', hadith: 'AzkarHadith', alerts: 'AzkarAlerts' } as const;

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
  return { backgroundGradient: { from: L.from as ColorProp, to: L.to as ColorProp, orientation: L.vertical ? 'TOP_BOTTOM' : isRtl(s.lang) ? 'TR_BL' : 'TL_BR' } };
}
export const AMBER = '#F2994A';
/** Root click data: open the app, and redraw at the next change. */
const rootData = (s: Snapshot) => ({ refreshAt: s.refreshAtMs + 1500 });
/** The sky picture in the times widget, the app's 150×62 drawing scaled down. */
/** Width of the next-prayer block (place, prayer and time, countdown) before scaling. */
const NEXT_W = 124;
/**
 * The sky in the big widget, centred under the header: drawn at its own size (it was drawn at 150 × 62
 * and shrunk to 68 × 28, its sun a speck; board «weathericons», 21 Dec), the sun as on every widget.
 */
export const SKY_BOARD = { w: 96, h: 34 } as const;
/** The dashboard card's padding at its top and bottom, and how much of it its arc may rise into: 2 dp stay. */
const TIMES_EDGE = 10;
export const DOME_PAD = 8;
const DOME_AIR = TIMES_EDGE - DOME_PAD;

/** A placed widget's size in dp, as Android reports it. */
export interface WidgetSize {
  width: number;
  height: number;
}

const BOARD_GAP = 5;
/**
 * How the azkar's medallions may stand: eight across, as designed; nine, whose three full rows give them
 * more room on a low board; and on a wide one (a tablet, an open foldable) fourteen in two rows, so the
 * width is used (Mohamed, 25 Dec: the widgets land at the full width of the screen).
 */
const BOARD_GRIDS = [8, 9, 14] as const;
const BOARD_WIDE = 480;
/** Medallions to make room for when their number is not given: four full rows of eight. */
const BOARD_CELLS = 32;
export const BOARD_CELL_MAX = 30;
/** The smallest the medallions are drawn: lower than that, they give way. */
export const BOARD_CELL_MIN = 16;
/** At this the eight across stand as designed, whatever nine would give. */
const BOARD_CELL_GOOD = 26;
/** Cell size when the widget size is unknown (a typical 4x4 on a phone). */
export const BOARD_CELL_DEFAULT = 28;

/** The big widget's scale: `widgetScale`, and above the reference phone it grows with the width and the height. */
export function boardScale(size?: WidgetSize): number {
  const k = widgetScale(size);
  if (!size || !(size.width > REF_W)) return k;
  // The heights the whole takes at scale 1, its medallions at their full size.
  return Math.max(1, Math.min(1.7, size.width / REF_W, size.height / (size.width >= BOARD_WIDE ? 300 : 370)));
}
const boardSky = (kb: number) => ({ w: Math.round(SKY_BOARD.w * Math.max(1, kb)), h: Math.round(SKY_BOARD.h * Math.max(1, kb)) });

/** Height of the big widget's header row (shield and title, next prayer and countdown) at widget text size f. */
function boardHeaderH(kb: number, f: number, dateLines = 1, strip = false): number {
  // A date too long for the next prayer's column runs the whole width over the header instead.
  if (strip) return dateLines * line(sc(13, kb * f)) + boardHeaderH(kb, f, 0);
  return Math.max(sc(56, kb), line(sc(17, kb * f)) + line(sc(15, kb * f)), dateLines * line(sc(13, kb * f)) + Math.max(sc(26, kb), line(sc(18, kb * f))) + Math.max(sc(26, kb), Math.round(sc(20, kb * f) * 1.3)));
}

/** The medallions' grid: how many across, and how large; `cell` 0 when there is no room for them. */
export interface BoardGrid {
  readonly cols: number;
  readonly cell: number;
}

/**
 * The big widget's medallions: as large as fits the room left under the header, sky and times, so
 * neither they nor the times under them are ever pushed past the card.
 */
export function boardGrid(size?: WidgetSize, font = 1, dateLines = 1, strip = false, count = BOARD_CELLS): BoardGrid {
  if (!size || !(size.width > 0) || !(size.height > 0)) return { cols: BOARD_GRIDS[0], cell: BOARD_CELL_DEFAULT };
  const kb = boardScale(size);
  // The card's padding, the header, the sky, the times, the medallions' own top margin and room for their gems.
  const taken = 24 + Math.max(sc(62, kb), boardHeaderH(kb, font, dateLines, strip)) + boardSky(kb).h + 4 + 8 + panelHeight(sc(18, kb * font), sc(19, kb * font)) + 4 + 6;
  const at = (cols: number): BoardGrid => {
    const rows = Math.ceil(count / cols);
    const byHeight = (size.height - taken - (rows - 1) * BOARD_GAP) / rows;
    const byWidth = (size.width - 28 - (cols - 1) * BOARD_GAP) / cols;
    const cell = Math.floor(Math.min(byHeight, byWidth, BOARD_CELL_MAX * Math.max(1, kb)));
    return { cols, cell: cell < BOARD_CELL_MIN ? 0 : cell };
  };
  const [eight, nine, wide] = BOARD_GRIDS.map(at);
  if (size.width >= BOARD_WIDE && wide.cell >= Math.max(eight.cell, BOARD_CELL_MIN)) return wide;
  return eight.cell >= BOARD_CELL_GOOD || eight.cell * 1.15 >= nine.cell ? eight : nine;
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
  return isRtl(s.lang) ? [...items].reverse() : items;
}

/** While the azkar time is running out, the countdown, the closing time's name and the shield flash. */
const urgentOf = (s: Snapshot) => s.azkarAlert.level === 'urgent' && s.azkarAlert.endsAtMs !== null;

/**
 * The shield flashes red in its own outline while the azkar time runs out: a native flash drawn by the
 * launcher over the slot (a ViewFlipper crossfade, so it costs no wake-ups).
 */
export function Flash({
  snapshot,
  size,
  children,
}: {
  snapshot: Snapshot;
  /** The shield's exact size: the light is drawn in its own outline, so it must sit on it exactly. */
  size: { width: number; height: number };
  children: ReactElement;
}) {
  if (!urgentOf(snapshot)) return children;
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ pulse: 'halo' }} accessibilityLabel={snapshot.azkarAlert.endsLabel} style={size}>
      {children}
    </FlexWidget>
  );
}

/** The red a word flashes in, readable on the dark looks and on the light ones. */
export const FLASH_RED = { dark: '#FF5247', light: '#D3261B' } as const;

/**
 * The closing time's name (Maghrib, or sunrise) lights up in red and goes out with the shield while the
 * azkar time runs out: its own letters, with no ring round them (Mohamed, 24 Dec).
 */
export function FlashName({ snapshot, on, children }: { snapshot: Snapshot; on: boolean; children: ReactElement }) {
  if (!on || !urgentOf(snapshot)) return children;
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ pulse: 'ink', color: FLASH_RED[snapshot.theme] ?? FLASH_RED.dark }} accessibilityLabel={snapshot.azkarAlert.endsLabel}>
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
  // The year beside the day and month when both fit at 9 dp or more; else the day and month alone,
  // whole: a month name is never cut (Mohamed, 21 Dec 07:31).
  const pairEms = boldEms(`${hijri} ${hijriYear}`);
  const withYear = Math.floor((width - 10) / pairEms) >= 9;
  if (!withYear) {
    const lines = splitFit(hijri, width);
    const fs = Math.min(...lines.map((t) => fitSize(t, width, size)));
    return <DatesLines d={{ lines, fs }} color={color ?? C.muted} align={isRtl(snapshot.lang) ? 'flex-end' : 'flex-start'} />;
  }
  // Less the gap between the two parts, so the pair never runs past its width.
  const fs = Math.max(9, Math.min(size, Math.floor((width - 10) / pairEms)));
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(snapshot, [
        <TextWidget allowFontScaling={false} key="d" text={hijri} maxLines={1} style={{ fontSize: fs, color: color ?? C.muted, fontFamily: FONT, fontWeight: 'bold' }} />,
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

/** A short name ending in a letter that spreads («ریاض», «دبئی») runs past its average (Urdu's Riyadh was cut, 27 Dec). */
const tailEms = (text: string) => (text.length < 8 && /[صضسشبتثفکكیىيقن]$/.test(text) ? 0.6 : 0);

/**
 * A prayer time's width in em, from the bold face's own advances (measured; 21 Dec: «٧:٥٨ ص» ran
 * 3.53 em, where textEms counts 3): Arabic-Indic digits differ (١ 0.28, ٣ 0.64), and «ص» standing
 * alone after the space is wide (1.31). A little to spare for the launcher's rounding.
 */
const TIME_EM: Record<string, number> = {
  '٠': 0.3, '١': 0.28, '٢': 0.51, '٣': 0.64, '٤': 0.52, '٥': 0.57, '٦': 0.51, '٧': 0.55, '٨': 0.55, '٩': 0.55,
  ':': 0.33, ' ': 0.24, 'ص': 1.31, 'م': 0.62, A: 0.75, P: 0.74, M: 0.75,
};
export function timeEms(time: string): number {
  return 1.02 * [...time].reduce((sum, ch) => sum + (TIME_EM[ch] ?? (/[0-9]/.test(ch) ? 0.6 : /[\u0600-\u06FF]/.test(ch) ? 0.5 : 0.62)), 0);
}

/** The bold face's own advances for Latin letters, in hundredths of an em (measured; accents stripped). */
const LATIN_EM = new Map(
  ([[24, ' '], [30, "'ijl’‘,."], [34, '!:;()[]'], [37, 'ft'], [40, '-r|'], [43, 'I'], [47, '/°'], [50, '?scz'], [54, 'Lyvg'], [57, 'Jeoxa'], [58, 'FTk'], [61, 'EZbdpqhnu0123456789+'], [65, 'CVYSP'], [70, 'BRXAUDKOQGHN&'], [84, 'Mw'], [89, 'm'], [97, 'W%@']] as const).flatMap(([w, chars]) => [...chars].map((ch) => [ch, w / 100] as const)),
);
/**
 * A text's width in em on the bold face. Latin letters by their own advances: `textEms` counts them a
 * tenth too wide, which kept the English widgets a size too small (Mohamed, 24 Dec). Arabic as `textEms`.
 */
export function boldEms(text: string, arabic = 0.5): number {
  if (/[\u0600-\u06FF]/.test(text)) return textEms(text, arabic);
  return Math.max(0.5, 1.02 * [...text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce((sum, ch) => sum + (LATIN_EM.get(ch) ?? 0.7), 0));
}

/** «ص»/«م», AM/PM off a time. */
export const bareTime = (t: string) => t.replace(/\s(ص|م|AM|PM)$/, '');

/** The dates as a widget draws them: their lines and one size for all. */
export interface DatesFit {
  readonly lines: readonly string[];
  readonly fs: number;
}

/**
 * The Hijri and the Gregorian date fitted to `width` (Mohamed, 21 Dec 07:31: the dates shown in every
 * widget, never cut and never left out): the long line when allowed and it fits at `cap`, else the
 * short one at `cap` or as near it as stays readable; else the Hijri day and month over the Gregorian
 * day and month, two lines. Never below 9 dp.
 */
/**
 * A date's width in em: Arabic as `textEms` counts it; Latin letters at 0.55 em, measured on the Bold
 * face (0.52 for «18 Jumada al-Akhirah, 28 November»), so a long month name is not broken needlessly.
 */
export const dateEms = (t: string) => (/[\u0600-\u06FF]/.test(t) ? textEms(t, 0.5) : Math.max(1, t.length) * 0.55);

export function datesFit(s: Snapshot, width: number, cap: number, long = false): DatesFit {
  const top = Math.max(9, Math.round(cap));
  const at = (t: string) => Math.min(top, Math.floor(width / dateEms(t)));
  if (long && at(s.dates.line) >= top) return { lines: [s.dates.line], fs: top };
  const least = Math.max(9, Math.round(top * 0.7));
  if (at(s.dates.short) >= least) return { lines: [s.dates.short], fs: at(s.dates.short) };
  const two = [s.dates.hijri, s.dates.dayMonth].flatMap((t) => splitFit(t, width));
  return { lines: two, fs: Math.max(9, Math.min(...two.map(at))) };
}

/**
 * `text` as one line when it fits `width` at 9 dp or more; else broken at the space nearest its middle
 * into two (a long month name in Latin letters, «15. Dschumada al-Achira», on a narrow widget).
 */
export function splitFit(text: string, width: number): string[] {
  if (Math.floor(width / dateEms(text)) >= 9) return [text];
  const spaces = [...text].flatMap((ch, i) => (ch === ' ' ? [i] : []));
  if (!spaces.length) return [text];
  const cut = spaces.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return [text.slice(0, cut), text.slice(cut + 1)];
}

/** Height (dp) the dates take as `datesFit` lays them out. */
export const datesH = (d: DatesFit) => d.lines.length * line(d.fs);

/** The dates, one TextWidget a line, in the accent colour unless `color` says otherwise. */
export function DatesLines({ d, color, align }: { d: DatesFit; color: ColorProp; align: 'flex-start' | 'flex-end' | 'center' }) {
  return (
    <FlexWidget style={{ flexDirection: 'column', alignItems: align }}>
      {d.lines.map((t, i) => (
        <TextWidget key={i} allowFontScaling={false} text={t} maxLines={1} style={{ fontSize: d.fs, color, fontFamily: FONT, fontWeight: 'bold' }} />
      ))}
    </FlexWidget>
  );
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
  // The name sits on the countdown, with a dp of air.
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

/** Sunrise's name in `room` dp: the arc's shorter word («Aufgang») where the full one is wider at 9 dp. */
export function sunriseName(s: Snapshot, room: number): string {
  const { name } = s.sunrise;
  return boldEms(name) * 9 <= room ? name : PRAYER_WIDGET_TEXT[s.lang].sunrise;
}

type PanelRow = { id: string; name: string; time: string; isNext: boolean };
/**
 * The panel's columns and their sizes in a widget `width` wide: one size for all the names and one for
 * all the times. Where «ص»/«م» make the times clearly smaller than asked (six English columns on a
 * phone: 9 dp of 16), they are left out and the times grow into their room (Mohamed, 24 Dec: «Font is
 * small»): each time stands under its prayer's name.
 */
export function panelFit(snapshot: Snapshot, width: number, nameSize: number, timeSize: number) {
  // Sunrise (optional, off by default) sits after Fajr, in the muted colour: it is not a prayer.
  const colOf = (n: number) => (width - 32) / n;
  const rows: PanelRow[] = snapshot.prayers.flatMap((p) =>
    p.id === 'fajr' && snapshot.sunrise.showInWidget
      ? [p, { id: 'sunrise', name: sunriseName(snapshot, colOf(6) * 0.92), time: snapshot.sunrise.time, isNext: false }]
      : [p],
  );
  const full = isRtl(snapshot.lang) ? [...rows].reverse() : rows;
  // The card's padding (12 each side) and the panel's (4 each side), split into equal columns.
  const colW = colOf(full.length);
  const timesAt = (list: PanelRow[], pad: number) => Math.min(timeSize, ...list.map((p) => Math.floor((colW - 2 * pad - 2) / timeEms(p.time))));
  const roomy = full.length > 5 ? 2 : 4;
  // The times whole at 9 dp or more: on a narrow widget the pill's margin gives way first, then «ص»/«م».
  const pillPad = timesAt(full, roomy) >= 9 ? roomy : 2;
  const bare = full.map((p) => ({ ...p, time: bareTime(p.time) }));
  const whole = timesAt(full, pillPad);
  const drop = whole < 9 || timesAt(bare, pillPad) >= whole * 1.25;
  const cols = drop ? bare : full;
  const timeFs = Math.max(9, timesAt(cols, pillPad));
  const nameOf = (list: PanelRow[]) => Math.max(9, Math.min(nameSize, ...list.map((p) => Math.floor((colW * 0.92) / boldEms(p.name)))));
  // A long word for sunrise («Sonnenaufgang») is written smaller by itself: it never shrinks the prayers' names.
  const nameFs = nameOf(cols.filter((p) => p.id !== 'sunrise'));
  const quietFs = Math.min(nameFs, nameOf(cols.filter((p) => p.id === 'sunrise')));
  return { cols, pillPad, nameFs, quietFs, timeFs };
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
  const missed = new Set<string>(snapshot.missed ?? []);
  const red = MISSED[snapshot.theme] ?? MISSED.dark;
  const { cols, pillPad, nameFs, quietFs, timeFs } = panelFit(snapshot, width, nameSize, timeSize);
  const cell = (p: PanelRow) => {
    const quiet = p.id === 'sunrise';
    const name = (
      <FlashName snapshot={snapshot} on={p.id === snapshot.azkarAlert.endsAt}>
        <TextWidget allowFontScaling={false} text={p.name} maxLines={1} style={{ fontSize: quiet ? quietFs : nameFs, color: quiet ? C.muted : C.text, fontFamily: FONT, fontWeight: 'bold' }} />
      </FlashName>
    );
    return (
      <FlexWidget
        key={p.id}
        style={{ flex: 1, flexDirection: 'column', alignItems: 'center' }}
      >
        {quiet && quietFs < nameFs ? <FlexWidget style={{ height: line(nameFs), justifyContent: 'center' }}>{name}</FlexWidget> : name}
        <FlexWidget style={{ marginTop: 2, paddingHorizontal: pillPad, paddingVertical: 1, borderRadius: 14, backgroundColor: p.isNext ? C.pill : CLEAR }}>
          <TextWidget allowFontScaling={false} text={p.time} maxLines={1} style={{ fontSize: timeFs, fontWeight: 'bold', color: p.isNext ? C.pillText : quiet ? C.muted : C.text, fontFamily: FONT }} />
        </FlexWidget>
      </FlexWidget>
    );
  };
  // Neighbouring prayers of a pending session share one soft red, outlined box.
  const groups: { red: boolean; items: PanelRow[] }[] = [];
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

export function card(s: Snapshot) {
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
  const datesAt = (f: number) => datesFit(snapshot, W - 20, Math.round(12 * f));
  // The title over the count, or (a small square with the dates on two lines) side by side in one row.
  const textOf = (f: number, row: boolean) =>
    (date ? datesH(datesAt(f)) : 0) + (row ? Math.max(line(Math.round(17 * f)), line(Math.round(15 * f)), alert ? 22 : 0) : line(Math.round(17 * f)) + Math.max(line(Math.round(15 * f)), alert ? 22 : 0));
  const need = (f: number, row: boolean, least: number) => 16 + 6 + Math.round((least * 96) / 86) + textOf(f, row);
  // A small square (2x2 on a narrow launcher) with large widget text: the text steps down so the
  // smallest shield and every line still fit (17 Dec); then the title and the count share a row,
  // and the shield may be smaller still, so the dates are never left out (21 Dec 07:31).
  const font = snapshot.font ?? 1;
  const step = (row: boolean, least: number) => {
    let f = font;
    while (f > 0.8 && need(f, row, least) > H) f -= 0.05;
    return { f, row, least, ok: need(f, row, least) <= H };
  };
  const tries = [step(false, 40), step(true, 40), step(true, 28)];
  const { f, row, least } = tries.find((t) => t.ok) ?? tries[2];
  const titleSize = Math.round(17 * f);
  const countSize = Math.round(15 * f);
  const textH = textOf(f, row);
  const shieldW = Math.max(least, Math.min(140, Math.floor((H - 16 - 6 - textH) / (96 / 86)), W - 16));
  const countW = Math.ceil(textEms(snapshot.count, 0.5) * countSize) + (alert ? 22 : 0) + 6;
  const title = (w: number) => <TextWidget key="t" allowFontScaling={false} text={snapshot.title} maxLines={1} style={{ fontSize: fitSize(snapshot.title, w, titleSize), color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />;
  const count = (
    <FlexWidget key="c" style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(snapshot, [
        <TextWidget allowFontScaling={false} key="n" text={snapshot.count} style={{ fontSize: countSize, color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />,
        ...(alert ? [<FlexWidget key="gap" style={{ width: 6 }} />, <AlertMark key="a" snapshot={snapshot} size={16} />] : []),
      ])}
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(snapshot), flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
      {date ? <DatesLines d={datesAt(f)} color={C.accent} align="center" /> : <FlexWidget style={{ height: 1 }} />}
      <Flash snapshot={snapshot} size={{ width: shieldW, height: Math.round((shieldW * 96) / 86) }}>
        <SvgWidget svg={shieldSvg(snapshot.summary.percent, shieldW, snapshot.theme, snapshot.percentLabel)} style={{ height: Math.round((shieldW * 96) / 86), width: shieldW }} />
      </Flash>
      {row ? (
        // The title beside the count when it fits there at 9 dp; else the count alone (the dates and the shield stay).
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          {ordered(snapshot, Math.floor((W - 20 - countW - 6) / textEms(snapshot.title, 0.5)) >= 9 ? [title(W - 20 - countW - 6), <FlexWidget key="g" style={{ width: 6 }} />, count] : [count])}
        </FlexWidget>
      ) : (
        title(W - 20)
      )}
      {row ? <FlexWidget style={{ height: 1 }} /> : count}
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
export function TimesWidget({ snapshot, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const C = paletteOf(snapshot);
  const rtl = isRtl(snapshot.lang);
  const f = snapshot.font ?? 1;
  const W = size && size.width > 0 ? size.width : REF_W;
  const H = size && size.height > 0 ? size.height : REF_MEDIUM_H;
  // Widths follow the widget's width; heights (and the text) grow or shrink until the
  // whole fills the widget's height, so no band is left empty above or below (Mohamed, 2 Dec).
  const kW = Math.max(0.72, Math.min(1.25, W / REF_W));
  const inner = W - 24;
  // What the widgets show (Settings → الودجتات): the layout stays, a part switched off is left out.
  const show = snapshot.show ?? { temp: true, seconds: true, azkar: true, date: true, next: true, mark: true };
  const alert = show.azkar && snapshot.azkarAlert.level !== 'none';
  const gap = 8;
  const hijriText = `${snapshot.dates.hijri} ${snapshot.dates.hijriYear}`;
  const placeText = snapshot.area ? `${snapshot.place}${rtl ? '، ' : ', '}${snapshot.area}` : snapshot.place;

  // Its dates must still read: the long month names of some languages keep the narrower arc.
  const tallShape = H / W > 0.56 && boldEms(hijriText, 0.42) * 10 * f <= inner - (alert ? 26 + 53 : 60) * kW - sc(102, kW) - 2 * gap - 14;
  // g scales the drawings (shield, arc, spacing), t the text.
  // `lean`: a widget too short for every line drops the place (the temperature stays) before the dates.
  // `tight`: the card's own margins give way too, on a widget one row high.
  const plan = (g: number, t: number, lean: 0 | 1 | 2 = 0, tight = false) => {
    const k = g;
    const edge = tight ? 5 : TIMES_EDGE;
    const alertW = alert ? Math.round(Math.min(22 * k, 26 * kW)) : 0;
    const iconMax = Math.min(56 * k, ((tallShape ? (alert ? 53 : 60) : 72) * kW) / Math.sqrt(Math.max(1, f)));
    // The shield keeps its large size only while the whole Gregorian date reads at 13 dp beside it (24 Dec); it gives way down to 50.
    const spareForIcon = inner - alertW - sc(88, kW) - gap * 2 - (alert ? 4 : 0) - Math.ceil(boldEms(snapshot.dates.gregorian, 0.42) * 13 * f);
    const iconW = show.azkar ? Math.round(Math.max(Math.min(iconMax, 50 * kW), Math.min(iconMax, spareForIcon))) : 0;
    // The arc gives up width (down to 76 dp) before the Hijri date drops below 10, so long month names (German) never run into it.
    // The dates come first: the arc gives up width (down to 76 dp) so the Hijri date can reach its
    // designed size; it never takes more than 110 dp.
    const skyW0 = sc(110, kW);
    // …and no further: on a tall widget the arc keeps its width instead of larger dates (Mohamed, 29 Dec: «عايزها زي الأول واسعة»).
    const wantDate = Math.round(15 * Math.min(t, Math.max(1, f)));
    const room0 = inner - iconW - alertW - skyW0 - gap * 2 - (alert ? 4 : 0);
    const short = Math.max(0, Math.ceil(Math.max(boldEms(hijriText, 0.42), boldEms(snapshot.dates.gregorian, 0.42)) * wantDate + 10 - room0));
    // Larger widget text takes more of the arc's width.
    // On a tall widget (his own phone's) an arc that narrow stands like a jar: there it keeps at least 102, and the shield gives way too.
    const skyW = skyW0 - Math.min(short, Math.max(0, skyW0 - sc(f > 1 ? 72 : tallShape ? 102 : 88, kW)));
    const skyH = Math.round(Math.min(68 * k, skyW * 0.8));
    const colW = inner - iconW - alertW - skyW - gap * 2 - (alert ? 4 : 0);
    const dateSize = Math.max(9, Math.min(Math.round(15 * t), Math.floor((colW - 10) / boldEms(hijriText, 0.42))));
    // The weekday gives way before the Gregorian date is cut, then the day and month take two lines (21 Dec 07:31).
    const gregText = Math.floor(colW / boldEms(snapshot.dates.gregorian)) >= 9 ? snapshot.dates.gregorian : snapshot.dates.dayMonth;
    const greg = splitFit(gregText, colW);
    const gregSize = Math.max(9, Math.min(dateSize, Math.floor(colW / boldEms(snapshot.dates.gregorian, 0.42)), ...greg.map((g) => Math.floor(colW / boldEms(g)))));
    const pin = { w: Math.round(10 * Math.min(k, 1.3)), h: Math.round(13 * Math.min(k, 1.3)) };
    // The temperature ends the place line (Mohamed, 17 Dec): picture and degrees, as big as
    // the Gregorian date but never bigger than 14 at the designed size; the place gives way first.
    const tempSize = snapshot.weather && lean < 2 ? Math.min(gregSize, Math.round(14 * t)) : 0;
    const tempIcon = tempSize ? Math.round(tempSize * 1.35) : 0;
    // Digits and the degree sign, Arabic-Indic too, run about 0.62 em each in bold (textEms counts Arabic digits as letters).
    const tempW = tempSize && snapshot.weather ? tempIcon + 3 + Math.ceil(snapshot.weather.deg.length * 0.62 * tempSize) + 2 : 0;
    // The place beside the temperature when it fits there at 9 dp; else on its own line, over the temperature (21 Dec).
    const beside = Math.floor((colW - pin.w - 5 - (tempW ? tempW + 6 : 0)) / textEms(placeText)) >= 9;
    const placeMode: 'inline' | 'split' | 'none' = lean > 0 ? 'none' : beside || !tempW ? 'inline' : 'split';
    const placeW = colW - pin.w - 5 - (tempW && placeMode === 'inline' ? tempW + 6 : 0);
    // The place never outgrows the dates above it.
    const placeSize = Math.min(fitSize(placeText, placeW, Math.round(13 * t)), gregSize);
    // With the temperature the place takes only its own width, so the degrees sit right after it
    // rather than at the far end of the column.
    const placeBox = snapshot.weather && placeMode === 'inline' ? Math.min(placeW, Math.ceil((textEms(placeText) + tailEms(placeText)) * placeSize * 1.12) + 4) : placeW;
    // The next prayer and the countdown stay inside the arch: "01:55" is about 3 em wide in bold.
    const nextSize = Math.max(9, Math.min(Math.round(Math.min(13 * t, skyW / 6)), Math.floor((skyW * 0.5) / boldEms(snapshot.next.name))));
    // The sun keeps its size over the next prayer (board «weathericons», 21 Dec): the countdown is a
    // size or two smaller where the arch has no room above the prayer's name for the whole disc.
    const skyRoom = (cs: number) => Math.round(Math.min(68 * k, skyW * 0.8)) - 3 - Math.round(cs * 1.3) - 1 - line(nextSize) - 1;
    let countSize = Math.round(Math.min(19 * t, 24 * kW, (skyW - 24) / countEms(snapshot)));
    while (countSize > 13 && skyRoom(countSize) < 2 * sunReach(discFor(H))) countSize -= 1;
    // The names and times as the panel will draw them: what the columns' width holds back is no height
    // to keep, so the whole widget grows into it (it stood as empty bands over and under, 24 Dec).
    const { nameFs: nameSize, timeFs: timeSize } = panelFit(snapshot, W, Math.round(15 * t), Math.round(16 * t));
    const padV = tight ? 3 : Math.max(5, Math.round(7 * k));
    // The Hijri date on two lines where its month name is too long for the column at 9 dp.
    const hijriLines = Math.floor((colW - 10) / boldEms(hijriText)) >= 9 ? 1 : splitFit(snapshot.dates.hijri, colW).length;
    const colH = hijriLines * line(dateSize) + greg.length * line(gregSize) + 2 + (placeMode === 'split' ? Math.max(line(placeSize), pin.h) + Math.max(line(tempSize), tempIcon) : placeMode === 'none' ? (tempSize ? Math.max(line(tempSize), tempIcon) : 0) : Math.max(line(placeSize), pin.h, tempSize ? line(tempSize) : 0));
    // The arc holds the next prayer and the countdown on its horizon.
    const skyNeed = Math.ceil((line(nextSize) + Math.round(countSize * 1.3) + 3) / 0.8);
    const topH = Math.max(Math.round(iconW * 1.1), skyH, colH, skyNeed);
    const marginTop = tight ? 3 : Math.round(8 * Math.min(k, 1.4));
    const total = 2 * edge + topH + marginTop + panelHeight(nameSize, timeSize, padV);
    // The column's rows: the design has three (the Hijri date, the Gregorian, the place with the temperature).
    const colRows = hijriLines + greg.length + (placeMode === 'split' ? 2 : placeMode === 'inline' ? 1 : tempSize ? 1 : 0);
    return { edge, colRows, iconW, alertW, skyW, skyH: Math.max(skyH, skyNeed), colW, dateSize, gregSize, greg, placeMode, pin, placeW, placeBox, placeSize, tempSize, tempIcon, tempW, nextSize, countSize, nameSize, timeSize, padV, marginTop, total };
  };
  // First the largest scale at which everything fits the height at the designed text size;
  // then the widget's own text size (Settings → Widget) scales the text from there, and the
  // drawings give way for larger text, or grow into the room smaller text leaves.
  const fit = (t: (g: number) => number, lean: 0 | 1 | 2 = 0) => {
    for (let g = 1.8; g > 0.72; g -= 0.02) {
      const p = plan(g, t(g), lean);
      if (p.total <= H) return { ...p, g };
    }
    return null;
  };
  // Nothing fits the height (a 4×2 on a small launcher): the drawings at their smallest, and the place
  // (then the temperature) left out only when the dates take more than their usual rows.
  const least = (t: number) => {
    // First whole with tighter margins, the temperature or the place left out if they must be (25 Dec: on a
    // widget one row high the place's line ran under the times).
    for (const g of [0.72, 0.64, 0.56])
      for (const l of [0, 1, 2] as const) {
        const p = plan(g, t, l, true);
        if (p.total <= H) return { ...p, g };
      }
    return { ...plan(0.56, t, 2, true), g: 0.56 };
  };
  const base = fit((g) => g) ?? fit((g) => g, 1) ?? fit((g) => g, 2) ?? least(0.72);
  let L = f === 1 ? base : fit(() => base.g * f);
  // Text too large even with the smallest drawings: shrink the text until it fits.
  for (let t = base.g * f; !L && t > 0.6; t -= 0.03) L = fit(() => t);
  for (let t = base.g * f; !L && t > 0.6; t -= 0.03) L = fit(() => t, 1);
  for (let t = base.g * f; !L && t > 0.6; t -= 0.03) L = fit(() => t, 2);
  // Height still left (the text is held back by the width): between the rows and inside the
  // times panel, never as empty bands at the top and bottom edges.
  // The arc (board «azkartimesarc», design ج): half an ellipse over the next prayer and its countdown.
  // Where its box is too low for the whole disc to pass over them, the dome rises into the empty room
  // above it: first the row's own spare height, then up to 8 dp of the card's top padding (the card's
  // padding gives what the row then takes back above itself, so nothing else moves).
  // With larger widget text chosen, the words come first and the sun may be the short widgets' size, as on the board.
  const disc = f > 1 ? Math.min(DISC.small, discFor(H)) : discFor(H);
  const arrange = (p: NonNullable<typeof L>) => {
    const extra = Math.max(0, H - p.total - 2);
    const padV = p.padV + Math.floor(extra / 4);
    const rowGap = p.marginTop + Math.floor(extra / 4);
    const topH = Math.max(0, H - 2 * p.edge - rowGap - panelHeight(p.nameSize, p.timeSize, padV) - 2);
    const spare = Math.floor((topH - p.skyH) / 2);
    const room = Math.max(0, spare + p.edge - DOME_AIR);
    const wordsAt = (nextSize: number, countSize: number) => dashSkyWords(snapshot, { skyW: p.skyW, skyH: p.skyH, nextSize, countSize }, show.next);
    // Where that is all the sun needs, the countdown gives up a size or two over 13 dp, then the name one: the
    // words never pay more than that for it (24 Dec: «Font is small»).
    const lower = Math.max(Math.min(p.countSize, 13), p.countSize - 2);
    const steps = [[p.nextSize, p.countSize], [p.nextSize, p.countSize - 1], [p.nextSize, lower], [Math.max(Math.min(p.nextSize, 11), p.nextSize - 1), lower]].filter(([, c]) => c >= lower);
    const holding = (r: number) => steps.find(([n, c]) => domeHolds(p.skyW, p.skyH, wordsAt(n, c), r, room));
    return { p, padV, rowGap, topH, spare, room, wordsAt, holding };
  };
  const first = arrange(L ?? least(0.6));
  let laid = { a: first, words: first.holding(disc) };
  // A whole a step or two smaller (the dates and the times by one size at most) often leaves the sun its room.
  for (let g = first.p.g - 0.02; !laid.words && f === 1 && g > first.p.g - 0.11; g -= 0.02) {
    const p = plan(g, g);
    if (p.total > H || p.timeSize < first.p.timeSize - 1 || p.dateSize < first.p.dateSize - 1 || p.gregSize < first.p.gregSize - 1) break;
    const a = arrange({ ...p, g });
    const words = a.holding(disc);
    if (words) laid = { a, words };
  }
  // Else a sun one dp smaller across, or two; else the smaller one `planDome` finds over the words as they are.
  const [nextSize, countSize] = laid.words ?? first.holding(disc - 0.5) ?? first.holding(disc - 1) ?? [first.p.nextSize, first.p.countSize];
  const { padV, rowGap, topH, spare, room } = laid.a;
  L = { ...laid.a.p, nextSize, countSize };
  const skyWords = laid.a.wordsAt(nextSize, countSize);
  const dome = planDome(L.skyW, L.skyH, skyWords, discFor(H), room);
  const countW = Math.round(Math.max(96 * kW, L.countSize * 5));
  const align = rtl ? 'flex-end' : 'flex-start';
  const lift = dome.rise ? Math.max(0, Math.min(L.edge - DOME_AIR, dome.rise - spare)) : 0;
  const domeArt = domeSvg(snapshot.sky, C.text, L.skyW, L.skyH, dome, snapshot.theme === 'light', wxOf(snapshot.weather?.kind, snapshot.weather?.dim), skyWords, wxToneOf(snapshot.look?.id, snapshot.theme));

  const temp = snapshot.weather ? (
    <FlexWidget key="temp" accessibilityLabel={snapshot.weather.a11y} style={{ width: L.tempW, flexDirection: 'row', alignItems: 'center' }}>
      {ordered(snapshot, [
        <SvgWidget key="sky" svg={weatherSvg(snapshot.weather.kind, snapshot.theme === 'light', snapshot.weather.night, snapshot.weather.dim, snapshot.sky.moonPhase)} style={{ width: L.tempIcon, height: L.tempIcon }} />,
        <FlexWidget key="g" style={{ width: 3 }} />,
        <TextWidget key="deg" allowFontScaling={false} text={snapshot.weather.deg} maxLines={1} style={{ fontSize: L.tempSize, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />,
      ])}
    </FlexWidget>
  ) : (
    <FlexWidget key="temp" style={{ width: 1, height: 1 }} />
  );
  const top = (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: topH, alignItems: 'center' }}>
      {ordered(snapshot, [
        ...(show.azkar
          ? [
              <FlexWidget key="shield" style={{ width: L.iconW, alignItems: 'center' }}>
                <Flash snapshot={snapshot} size={{ width: L.iconW, height: Math.round(L.iconW * 1.1) }}>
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
          {show.date ? <DatesLines d={{ lines: L.greg, fs: L.gregSize }} color={C.text} align={align} /> : <FlexWidget style={{ height: 1 }} />}
          {L.placeMode === 'none' ? <FlexWidget style={{ height: 1 }} /> : (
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
                ...(snapshot.weather && L.placeMode === 'inline' ? [<FlexWidget key="tgap" style={{ width: 6 }} />, temp] : []),
              ])}
            </FlexWidget>
          )}
          {snapshot.weather && L.tempSize && L.placeMode !== 'inline' ? <FlexWidget style={{ flexDirection: 'row', marginTop: 2 }}>{temp}</FlexWidget> : <FlexWidget style={{ height: 1 }} />}
        </FlexWidget>,
        <OverlapWidget key="sky" style={{ width: L.skyW, height: L.skyH }}>
          {dome.rise ? <FlexWidget style={{ width: L.skyW, height: L.skyH }} /> : <SvgWidget svg={domeArt} style={{ width: L.skyW, height: L.skyH }} />}
          {/* The next prayer and its countdown sit under the arch, on the horizon. */}
          <FlexWidget style={{ width: L.skyW, height: L.skyH, flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 3 }}>
            <FlashName snapshot={snapshot} on={snapshot.next.id === snapshot.azkarAlert.endsAt}>
              <TextWidget allowFontScaling={false} text={snapshot.next.name} maxLines={1} style={{ fontSize: L.nextSize, color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />
            </FlashName>
            {show.next ? <CountdownSlot snapshot={snapshot} width={Math.min(countW, L.skyW)} height={Math.round(L.countSize * 1.3)} size={L.countSize} /> : <FlexWidget style={{ height: 1 }} />}
          </FlexWidget>
        </OverlapWidget>,
      ])}
    </FlexWidget>
  );
  // A raised dome is drawn over the row, from its own top: the row is laid out as before under it.
  const skyX = rtl ? 0 : inner - L.skyW;
  const head = dome.rise ? (
    <OverlapWidget style={{ width: 'match_parent', height: topH + lift }}>
      <FlexWidget style={{ width: 'match_parent', height: topH + lift, paddingTop: lift }}>{top}</FlexWidget>
      <FlexWidget style={{ width: 'match_parent', height: topH + lift, paddingTop: lift + spare - dome.rise, paddingLeft: skyX }}>
        <SvgWidget svg={domeArt} style={{ width: L.skyW, height: L.skyH + dome.rise }} />
      </FlexWidget>
    </OverlapWidget>
  ) : (
    top
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(snapshot), paddingHorizontal: 12, paddingTop: L.edge - lift, paddingBottom: L.edge, flexDirection: 'column', justifyContent: 'center' }}>
      {head}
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
  const kb = boardScale(size);
  const dateOn = snapshot.show?.date !== false;
  // The dates over the next prayer; when they would take two lines there, one line the whole width
  // over the header (21 Dec 07:31), so the medallions keep their room.
  const inCol = (f: number) => datesFit(snapshot, sc(NEXT_W, kb) - 4, sc(13, kb * f));
  // …and when they would be written under 11 dp there (25 Dec: tiny on the full width of a large phone).
  const strip = dateOn && ((d) => d.lines.length > 1 || d.fs < 11)(inCol(snapshot.font ?? 1));
  const datesAt = (f: number) => (strip ? datesFit(snapshot, (size?.width ?? 340) - 24, sc(13, kb * f)) : inCol(f));
  const dateLines = (f: number) => (dateOn ? datesAt(f).lines.length : 1);
  const { cols, cell } = boardGrid(size, snapshot.font ?? 1, dateLines(snapshot.font ?? 1), strip, snapshot.cells.length);
  const rows = Math.ceil(snapshot.cells.length / cols);
  const skyBox = boardSky(kb);
  // Too short for the chosen widget text even without the medallions (a 4x2 board on a narrow
  // launcher with large text): the text steps down until the header and the times fit (17 Dec).
  let font = snapshot.font ?? 1;
  if (cell === 0 && size && size.height > 0)
    while (font > 0.8 && 24 + boardHeaderH(kb, font, dateLines(font), strip) + 8 + panelHeight(sc(18, kb * font), sc(19, kb * font)) > size.height) font -= 0.05;
  const fb = kb * font;
  const rtl = isRtl(snapshot.lang);
  const align = rtl ? 'flex-end' : 'flex-start';
  const nextW = sc(NEXT_W, kb);
  const showNext = snapshot.show?.next !== false;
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
      {strip ? (
        <FlexWidget style={{ height: 1 }} />
      ) : dateOn ? (
        <DatesLines d={datesAt(font)} color={C.accent} align="flex-end" />
      ) : (
        <TextWidget allowFontScaling={false} text={snapshot.place} maxLines={1} style={{ fontSize: fitSize(snapshot.place, nextW - 4, sc(13, fb)), color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />
      )}
      <FlashName snapshot={snapshot} on={snapshot.next.id === snapshot.azkarAlert.endsAt}>
        <TextWidget allowFontScaling={false} text={nextText} maxLines={1} style={{ adjustsFontSizeToFit: true, width: nextW - 4, height: nextH, fontSize: nextSize, color: C.text, fontFamily: FONT, fontWeight: 'bold', textAlign: 'right' }} />
      </FlashName>
      {showNext ? <CountdownSlot snapshot={snapshot} width={Math.min(nextW, Math.max(sc(104, kb), Math.round(countSize * countEms(snapshot))))} height={countH} size={countSize} /> : <FlexWidget style={{ height: countH }} />}
    </FlexWidget>
  );
  // What is left for the title beside the shield, the sky and the next-prayer block.
  const titleW = (size?.width ?? 340) - 24 - sc(NEXT_W, kb) - sc(50, kb) - 20;
  const shieldBlock = (
    <FlexWidget key="shield" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
      {ordered(snapshot, [
        <Flash key="s" snapshot={snapshot} size={{ width: sc(50, kb), height: sc(56, kb) }}>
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
  const showSky = cell > 0 || !size || size.height >= 24 + boardHeaderH(kb, font, dateLines(font), strip) + skyBox.h + 4 + 8 + panelHeight(sc(18, fb), sc(19, fb));
  // The sun or moon arc gets its own small row under the header, leaving the
  // header's width to the large, bold text.
  const sky = (
    <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginTop: 4 }}>
      <SvgWidget svg={arcSvg(snapshot.sky, C.text, skyBox.w, skyBox.h, snapshot.theme === 'light', wxOf(snapshot.weather?.kind, snapshot.weather?.dim), [], wxToneOf(snapshot.look?.id, snapshot.theme), discFor(size?.height ?? 330))} style={{ width: skyBox.w, height: skyBox.h }} />
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(snapshot), padding: 12, flexDirection: 'column', justifyContent: 'space-between' }}>
      {strip ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', alignItems: align }}>
          <DatesLines d={datesAt(font)} color={C.accent} align={align} />
        </FlexWidget>
      ) : null}
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
        {rtl ? [nextBlock, shieldBlock] : [shieldBlock, nextBlock]}
      </FlexWidget>
      {showSky ? sky : null}
      {cell > 0 ? (
        <FlexWidget style={{ flex: 1, width: 'match_parent', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
          <SvgWidget
            svg={boardSvg(snapshot.cells, snapshot.session.kind, cols, cell, BOARD_GAP, snapshot.theme, rtl)}
            style={{ width: cols * cell + (cols - 1) * BOARD_GAP, height: 6 + rows * cell + (rows - 1) * BOARD_GAP }}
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
  // Everything fits the height (21 Dec: on a 4×2 of 250 × 110 the pages line ran 3 dp past its room):
  // the portion on one line when it fits the width, else two; then tighter spacing; then the pages
  // line gives way (the portion keeps its from–to); then the dates.
  const H = size && size.height > 0 ? size.height : 150;
  const W = size && size.width > 0 ? size.width : 340;
  const showDate = snapshot.show?.date !== false;
  // The portion's width: Latin letters by their own advances (24 Dec), Arabic as it always was.
  const lineEms = /[\u0600-\u06FF]/.test(w.line) ? textEms(w.line) : boldEms(w.line);
  const layout = (k: number, grown?: { readonly kf: number }) => {
    const kf = k * (snapshot.font ?? 1);
    const padH = Math.round(16 * Math.min(k, 1.2));
    const innerW = W - 2 * padH;
    // The long date stays the long one as the whole grows: as large as the width lets it be.
    const longFs = Math.floor(innerW / dateEms(snapshot.dates.line));
    const dates = datesFit(snapshot, innerW, grown && longFs >= Math.round(12 * grown.kf) ? Math.min(longFs, Math.round(12 * kf)) : Math.round(12 * kf), true);
    // The small shield by the title, never under 27 dp so its percentage reads (21 Dec 07:31).
    const wirdShield = Math.max(27, Math.round(16 * k), k > 1 ? Math.round(27 * k) : 0);
    const barH = Math.round(6 * Math.max(1, k));
    const plan = (level: number) => {
      const tight = level >= 1;
      const date = showDate && level < 3;
      const sub = !!w.sub && level < 2;
      const padV = tight ? Math.min(6, Math.round(12 * k)) : Math.round(12 * k);
      const lineGap = tight ? 3 : Math.round(6 * k);
      const barGap = tight ? 5 : Math.round(10 * k);
      const fixedH = (date ? datesH(dates) + 2 : 0) + 2 * padV + Math.max(line(Math.round(15 * kf)), Math.round((wirdShield * 134) / 120)) + lineGap + (sub ? 2 + line(Math.round(13 * kf)) : 1) + (w.state === 'none' ? 1 : barGap + barH);
      const room = H - fixedH - 2;
      const want = Math.round(18 * kf);
      // One line when the portion fits the width at the size the height allows; else two lines.
      const one = Math.min(want, Math.floor(room / LINE_EM), Math.floor(innerW / Math.max(1, lineEms)));
      const two = Math.min(want, Math.floor(room / (2 * LINE_EM)));
      const oneFits = one >= 10 && lineEms * one <= innerW;
      const lineSize = oneFits ? one : two;
      const lines = oneFits ? 1 : 2;
      return { date, sub, padV, lineGap, barGap, lineSize, lines, total: fixedH + lines * line(lineSize), fits: lineSize >= 10 && fixedH + lines * line(lineSize) <= H };
    };
    return { k, kf, padH, innerW, dates, wirdShield, barH, plan };
  };
  // On a cell taller than the design the whole grows into it, as far as the width allows (25 Dec: at the
  // screen's full width it stood small between two empty bands).
  const designed = layout(widgetScale(size, 150));
  const least = designed.plan(0);
  let laid = designed;
  if (size && least.fits)
    for (let k = laid.k + 0.03; k <= 2; k += 0.03) {
      const t = layout(k, designed);
      const q = t.plan(0);
      const headW = t.wirdShield + 12 + boldEms(w.title) * 15 * t.kf + boldEms(w.percentLabel) * 13 * t.kf;
      if (!q.fits || q.lines > least.lines || q.lineSize < Math.round(18 * t.kf) || (q.lines === 1 && boldEms(w.line) * q.lineSize > t.innerW) || headW > t.innerW || (w.sub && boldEms(w.sub) * 13 * t.kf > t.innerW)) break;
      laid = t;
    }
  const { kf, padH, dates, wirdShield, barH, plan } = laid;
  const p = [0, 1, 2, 3].map(plan).find((x) => x.fits) ?? { ...plan(3), lineSize: 10 };
  const date = p.date;
  const lineSize = p.lineSize;
  const align = isRtl(snapshot.lang) ? ('flex-end' as const) : ('flex-start' as const);
  const fill = Math.round(Math.max(0, Math.min(1, w.progress)) * 1000);
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIRD_URI }}
      accessibilityLabel={`${w.title} ${w.line}`}
      style={{ ...card(snapshot), flexDirection: 'column', justifyContent: 'center', alignItems: align, paddingHorizontal: padH, paddingVertical: p.padV }}
    >
      {date ? (
        <FlexWidget style={{ marginBottom: 2 }}>
          <DatesLines d={dates} color={C.accent} align={align} />
        </FlexWidget>
      ) : (
        <FlexWidget style={{ height: 1 }} />
      )}
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'space-between', alignItems: 'center' }}>
        {ordered(snapshot, [
          // The shield in every widget (Mohamed, 20 Dec): small, beside the title; a tap opens the session's azkar.
          <FlexWidget key="t" style={{ flexDirection: 'row', alignItems: 'center' }}>
            {ordered(snapshot, [
              ...(snapshot.show?.azkar === false
                ? []
                : [
                    <FlexWidget key="s" clickAction="OPEN_URI" clickActionData={{ uri: `muslimshield://azkar/${snapshot.session.kind}` }} accessibilityLabel={`${snapshot.title} ${snapshot.percentLabel}`}>
                      <SvgWidget svg={shieldSvg(snapshot.summary.percent, wirdShield, snapshot.theme, snapshot.percentLabel)} style={{ width: wirdShield, height: Math.round((wirdShield * 134) / 120) }} />
                    </FlexWidget>,
                    <FlexWidget key="g" style={{ width: 6 }} />,
                  ]),
              <TextWidget allowFontScaling={false} key="tt" text={w.title} maxLines={1} style={{ fontSize: Math.round(15 * kf), color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />,
            ])}
          </FlexWidget>,
          <TextWidget allowFontScaling={false} key="p" text={w.percentLabel} maxLines={1} style={{ fontSize: Math.round(13 * kf), color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />,
        ])}
      </FlexWidget>
      <TextWidget allowFontScaling={false} text={w.line} maxLines={p.lines} style={{ marginTop: p.lineGap, fontSize: lineSize, color: C.text, fontFamily: FONT, fontWeight: 'bold', textAlign: isRtl(snapshot.lang) ? 'right' : 'left' }} />
      {w.sub && p.sub ? <TextWidget allowFontScaling={false} text={w.sub} maxLines={1} style={{ marginTop: 2, fontSize: Math.round(13 * kf), color: C.muted, fontFamily: FONT }} /> : <FlexWidget style={{ height: 1 }} />}
      {w.state === 'none' ? (
        <FlexWidget style={{ height: 1 }} />
      ) : (
        <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: barH, marginTop: p.barGap, borderRadius: Math.ceil(barH / 2), backgroundColor: C.panel }}>
          {ordered(snapshot, [
            <FlexWidget key="f" style={{ flex: Math.max(1, fill), height: barH, borderRadius: Math.ceil(barH / 2), backgroundColor: C.accent }} />,
            <FlexWidget key="r" style={{ flex: Math.max(1, 1000 - fill), height: barH }} />,
          ])}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
