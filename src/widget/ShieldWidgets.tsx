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
import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import type { Snapshot } from '../domain/snapshot';
import type { WidgetTheme } from '../domain/types';
import { pinSvg } from '../art/pin';
import { skySvg } from '../art/sky';
import { boardSvg, shieldSvg } from './svg';

export const WIDGET_NAMES = { shield: 'AzkarShield', times: 'AzkarTimes', board: 'AzkarBoard' } as const;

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

export const paletteOf = (s: Snapshot): WidgetPalette => PALETTES[s.theme] ?? PALETTES.dark;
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

/**
 * Medallion size for the big widget: as large as fits the room left under the
 * header, sky and times, so adding the sky never pushes the medallions out.
 */
export function boardCell(size?: WidgetSize): number {
  if (!size || !(size.width > 0) || !(size.height > 0)) return BOARD_CELL_DEFAULT;
  const byHeight = (size.height - BOARD_FIXED_H - 6 - (BOARD_ROWS - 1) * BOARD_GAP) / BOARD_ROWS;
  const byWidth = (size.width - 28 - (BOARD_COLS - 1) * BOARD_GAP) / BOARD_COLS;
  return Math.max(BOARD_CELL_MIN, Math.min(BOARD_CELL_MAX, Math.floor(Math.min(byHeight, byWidth))));
}
const FONT = 'IBMPlexSansArabic';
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
export function Flash({ snapshot, kind, on = true, padding = 0, children }: { snapshot: Snapshot; kind: FlashStyle; on?: boolean; padding?: number; children: ReactElement }) {
  if (!on || !urgentOf(snapshot)) return children;
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ pulse: kind }} accessibilityLabel={snapshot.azkarAlert.endsLabel} style={{ padding }}>
      {children}
    </FlexWidget>
  );
}

/**
 * Reserved slot for the live countdown. The native Chronometer is drawn over
 * this area; tapping it opens the app like the rest of the widget.
 */
export function CountdownSlot({ snapshot, width, height, size }: { snapshot: Snapshot; width: number; height: number; size: number }) {
  const C = paletteOf(snapshot);
  // While the azkar time is running out, count to its end in amber, flashing.
  const urgent = urgentOf(snapshot);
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
      <TextWidget text="!" style={{ fontSize: size * 0.72, color: '#FFFFFF', fontFamily: FONT, fontWeight: 'bold' }} />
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
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(snapshot, [
        <TextWidget key="d" text={hijri} maxLines={1} style={{ fontSize: fs, color: color ?? C.muted, fontFamily: FONT, fontWeight: 'bold' }} />,
        <FlexWidget key="gap" style={{ width: Math.round(fs * 0.3) }} />,
        <TextWidget key="y" text={hijriYear} maxLines={1} style={{ fontSize: fs, color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />,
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
function textEms(text: string, arabic = 0.42): number {
  return Math.max(1, text.length) * (/[\u0600-\u06FF]/.test(text) ? arabic : 0.6);
}

export function PrayerPanel({ snapshot, marginTop = 0, nameSize = 17, timeSize = 18, width = 340 }: { snapshot: Snapshot; marginTop?: number; nameSize?: number; timeSize?: number; width?: number }) {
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
  return (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop, backgroundColor: C.panel, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 4 }}>
      {cols.map((p) => {
        const quiet = p.id === 'sunrise';
        const flashing = urgentOf(snapshot) && p.id === snapshot.azkarAlert.endsAt;
        return (
          <FlexWidget
            key={p.id}
            {...(flashing ? { clickAction: 'OPEN_APP', clickActionData: { pulse: 'glow' }, accessibilityLabel: snapshot.azkarAlert.endsLabel } : {})}
            style={{ flex: 1, flexDirection: 'column', alignItems: 'center' }}
          >
            <TextWidget text={p.name} maxLines={1} style={{ fontSize: fitSize(p.name, colW - 2, nameSize - shrink), color: quiet ? C.muted : C.text, fontFamily: FONT, fontWeight: 'bold' }} />
            <FlexWidget style={{ marginTop: 2, paddingHorizontal: Math.max(2, (timeSize >= 16 ? 6 : 4) - shrink * 2), paddingVertical: 1, borderRadius: 14, backgroundColor: p.isNext ? C.pill : CLEAR }}>
              <TextWidget text={p.time} maxLines={1} style={{ fontSize: fitSize(p.time, colW - 2 * Math.max(2, (timeSize >= 16 ? 6 : 4) - shrink * 2) - 2, timeSize - shrink), fontWeight: 'bold', color: p.isNext ? C.pillText : quiet ? C.muted : C.text, fontFamily: FONT }} />
            </FlexWidget>
          </FlexWidget>
        );
      })}
    </FlexWidget>
  );
}

function card(C: WidgetPalette, theme: WidgetTheme) {
  return {
    height: 'match_parent' as const,
    width: 'match_parent' as const,
    backgroundColor: C.bg,
    borderRadius: 26,
    borderWidth: theme === 'light' ? 1 : 0,
    borderColor: C.border,
  };
}

/** Small 2x2: the shield and the count. */
export function ShieldWidget({ snapshot }: { snapshot: Snapshot }) {
  const C = paletteOf(snapshot);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(C, snapshot.theme), flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
      <Flash snapshot={snapshot} kind="halo" padding={3}>
        <SvgWidget svg={shieldSvg(snapshot.summary.percent, 86, snapshot.theme, snapshot.percentLabel)} style={{ height: 96, width: 86 }} />
      </Flash>
      <TextWidget text={snapshot.title} style={{ fontSize: 17, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        {ordered(snapshot, [
          <TextWidget key="n" text={snapshot.count} style={{ fontSize: 15, color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />,
          ...(snapshot.azkarAlert.level === 'none' ? [] : [<FlexWidget key="gap" style={{ width: 6 }} />, <AlertMark key="a" snapshot={snapshot} size={16} />]),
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

/** Wide 4x2 (reference style); sized to the cell it is given. */
export function TimesWidget({ snapshot, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const C = paletteOf(snapshot);
  const k = widgetScale(size, REF_MEDIUM_H);
  const rtl = snapshot.lang === 'ar';
  const inner = (size && size.width > 0 ? size.width : REF_W) - 24;
  // Two lines of text over the times, like a classic prayer-times widget. The
  // start column (right in Arabic) holds the shield over the location pin; the
  // sun/moon arc sits in the middle of the first line.
  const iconW = sc(32, k);
  const sky = { w: sc(52, k), h: sc(22, k) };
  const alert = snapshot.azkarAlert.level !== 'none';
  const alertW = alert ? sc(24, k) : 0;
  const lineSize = sc(16, k);
  // The two dates share the first line by their length (one size for both), the arc
  // between them; on narrow widgets with long month names (German) the arc gives way.
  const hijriText = `${snapshot.dates.hijri} ${snapshot.dates.hijriYear}`;
  const ems = textEms(hijriText) + textEms(snapshot.dates.gregorian);
  const fitBoth = (room: number) => Math.min(lineSize, Math.floor((room - 16) / ems));
  const showSky = fitBoth(inner - iconW - alertW - sky.w - 12) >= 11;
  const room = inner - iconW - alertW - (showSky ? sky.w : 0) - 12;
  const dateSize = Math.max(9, fitBoth(room));
  const hijriW = Math.ceil(textEms(hijriText) * dateSize) + 10;
  const nextW = sc(132, k);
  const countW = sc(80, k);
  const placeW = inner - iconW - nextW - 14;
  const placeText = snapshot.area ? `${snapshot.place}${snapshot.lang === 'ar' ? '، ' : ', '}${snapshot.area}` : snapshot.place;
  const hijriColor = C.text;

  const row = (items: ReactElement[]) => (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>{ordered(snapshot, items)}</FlexWidget>
  );
  const line1 = row([
    <FlexWidget key="shield" style={{ width: iconW, alignItems: 'center' }}>
      <Flash snapshot={snapshot} kind="halo" padding={1}>
        <SvgWidget svg={shieldSvg(snapshot.summary.percent, iconW, snapshot.theme, snapshot.percentLabel)} style={{ height: Math.round(iconW * 1.1), width: iconW }} />
      </Flash>
    </FlexWidget>,
    // The azkar alert sits right by the shield, larger than before.
    ...(alert ? [<FlexWidget key="alert" style={{ width: alertW, alignItems: 'center' }}><AlertMark snapshot={snapshot} size={sc(22, k)} /></FlexWidget>] : []),
    <FlexWidget key="hijri" style={{ width: hijriW, marginLeft: rtl ? 0 : 6, marginRight: rtl ? 6 : 0, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
      <HijriLine snapshot={snapshot} width={hijriW} size={dateSize} color={hijriColor} />
    </FlexWidget>,
    <FlexWidget key="sky" style={{ flex: 1, alignItems: 'center' }}>
      {showSky ? <SvgWidget svg={skySvg(snapshot.sky, C.text)} style={{ width: sky.w, height: sky.h }} /> : null}
    </FlexWidget>,
    <TextWidget
      key="greg"
      text={snapshot.dates.gregorian}
      maxLines={1}
      truncate="END"
      // No set width: sized to fit, it hugs the far edge with its own natural alignment.
      style={{ fontSize: dateSize, color: C.text, fontFamily: FONT, fontWeight: 'bold' }}
    />,
  ]);
  const line2 = row([
    <FlexWidget key="pin" style={{ width: iconW, alignItems: 'center' }}>
      <SvgWidget svg={pinSvg(C.muted)} style={{ width: sc(16, k), height: sc(20, k) }} />
    </FlexWidget>,
    <TextWidget
      key="place"
      text={placeText}
      maxLines={1}
      truncate="END"
      style={{ width: placeW, marginLeft: rtl ? 0 : 6, marginRight: rtl ? 6 : 0, fontSize: fitSize(placeText, placeW, sc(15, k)), color: C.text, fontFamily: FONT, fontWeight: 'bold', textAlign: rtl ? 'right' : 'left' }}
    />,
    // The next prayer's name and the countdown to it; its clock time is in the panel below.
    <FlexWidget key="next" style={{ width: nextW, flexDirection: 'row', alignItems: 'center', justifyContent: rtl ? 'flex-start' : 'flex-end' }}>
      {ordered(snapshot, [
        <Flash key="name" snapshot={snapshot} kind="glow" on={snapshot.next.id === snapshot.azkarAlert.endsAt} padding={1}>
          <TextWidget text={snapshot.next.name} maxLines={1} style={{ fontSize: fitSize(snapshot.next.name, nextW - countW - 8, sc(15, k)), color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />
        </Flash>,
        <FlexWidget key="gap" style={{ width: 6 }} />,
        <CountdownSlot key="count" snapshot={snapshot} width={countW} height={sc(24, k)} size={sc(18, k)} />,
      ])}
    </FlexWidget>,
  ]);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(C, snapshot.theme), paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'column', justifyContent: 'space-between' }}>
      {line1}
      <FlexWidget style={{ height: k < 1 ? 4 : 8 }} />
      {line2}
      <PrayerPanel snapshot={snapshot} marginTop={k < 1 ? 6 : 10} nameSize={sc(16, k)} timeSize={sc(18, k)} width={size?.width} />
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
  const cell = boardCell(size);
  const kb = widgetScale(size);
  const rtl = snapshot.lang === 'ar';
  const align = rtl ? 'flex-end' : 'flex-start';
  const nextW = sc(NEXT_W, kb);
  const nextBlock = (
    <FlexWidget key="next" style={{ width: nextW, flexDirection: 'column', alignItems: 'flex-end' }}>
      <TextWidget text={snapshot.place} maxLines={1} truncate="END" style={{ width: nextW, fontSize: sc(13, kb), color: C.muted, fontFamily: FONT, fontWeight: 'bold', textAlign: 'right' }} />
      <Flash snapshot={snapshot} kind="glow" on={snapshot.next.id === snapshot.azkarAlert.endsAt} padding={2}>
        <TextWidget text={`${snapshot.next.name} ${snapshot.next.time}`} maxLines={1} style={{ adjustsFontSizeToFit: true, width: nextW - 4, height: sc(26, kb), fontSize: fitSize(`${snapshot.next.name} ${snapshot.next.time}`, nextW - 6, sc(18, kb)), color: C.text, fontFamily: FONT, fontWeight: 'bold', textAlign: 'right' }} />
      </Flash>
      <CountdownSlot snapshot={snapshot} width={sc(104, kb)} height={sc(26, kb)} size={sc(20, kb)} />
    </FlexWidget>
  );
  // What is left for the title beside the shield, the sky and the next-prayer block.
  const titleW = (size?.width ?? 340) - 24 - sc(NEXT_W, kb) - sc(50, kb) - 20;
  const shieldBlock = (
    <FlexWidget key="shield" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
      {ordered(snapshot, [
        <Flash key="s" snapshot={snapshot} kind="halo" padding={2}>
          <SvgWidget svg={shieldSvg(snapshot.summary.percent, sc(50, kb), snapshot.theme, snapshot.percentLabel)} style={{ height: sc(56, kb), width: sc(50, kb) }} />
        </Flash>,
        ...(snapshot.azkarAlert.level === 'none' ? [] : [<AlertMark key="alert" snapshot={snapshot} size={16} />]),
        <FlexWidget key="t" style={{ width: titleW, flexDirection: 'column', alignItems: align, marginLeft: rtl ? 0 : 8, marginRight: rtl ? 8 : 0 }}>
          <TextWidget text={snapshot.title} maxLines={1} truncate="END" style={{ fontSize: fitSize(snapshot.title, titleW, sc(17, kb)), color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <TextWidget text={snapshot.count} maxLines={1} style={{ fontSize: sc(15, kb), color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
  // The sun or moon arc gets its own small row under the header, leaving the
  // header's width to the large, bold text.
  const sky = (
    <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginTop: 4 }}>
      <SvgWidget svg={skySvg(snapshot.sky, C.text)} style={{ width: SKY_BOARD.w, height: SKY_BOARD.h }} />
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(C, snapshot.theme), padding: 12, flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
        {rtl ? [nextBlock, shieldBlock] : [shieldBlock, nextBlock]}
      </FlexWidget>
      {sky}
      <FlexWidget style={{ flex: 1, width: 'match_parent', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
        <SvgWidget
          svg={boardSvg(snapshot.cells, snapshot.session.kind, BOARD_COLS, cell, BOARD_GAP, snapshot.theme, rtl)}
          style={{ width: BOARD_COLS * cell + (BOARD_COLS - 1) * BOARD_GAP, height: 6 + BOARD_ROWS * cell + (BOARD_ROWS - 1) * BOARD_GAP }}
        />
      </FlexWidget>
      <PrayerPanel snapshot={snapshot} marginTop={8} nameSize={sc(18, kb)} timeSize={sc(19, kb)} width={size?.width} />
    </FlexWidget>
  );
}
