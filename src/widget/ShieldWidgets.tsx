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
import type { Snapshot } from '../domain/snapshot';
import type { WidgetTheme } from '../domain/types';
import { pinSvg } from '../art/pin';
import { arcSvg, skySvg } from '../art/sky';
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

/**
 * Wide 4x2, design ج (Mohamed, 29 Nov): three columns over the times. The
 * shield, large, at the start (right in Arabic); the Hijri date, the Gregorian
 * date and the place stacked tight in the middle; at the end the sun/moon arc,
 * large, with the next prayer and its countdown inside it. Spare height goes
 * above and below the whole, never between the lines.
 */
export function TimesWidget({ snapshot, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const C = paletteOf(snapshot);
  const k = widgetScale(size, REF_MEDIUM_H);
  const rtl = snapshot.lang === 'ar';
  const inner = (size && size.width > 0 ? size.width : REF_W) - 24;
  const iconW = sc(56, k);
  const alert = snapshot.azkarAlert.level !== 'none';
  const alertW = alert ? sc(22, k) : 0;
  const gap = 8;
  const hijriText = `${snapshot.dates.hijri} ${snapshot.dates.hijriYear}`;
  // The arc gives up width (down to 76 dp) before the Hijri date drops below 10 sp,
  // so long month names (German) never run into it.
  const skyW0 = sc(110, k);
  const room0 = inner - iconW - alertW - skyW0 - gap * 2 - (alert ? 4 : 0);
  const short = Math.max(0, Math.ceil(textEms(hijriText) * 10 + 10 - room0));
  const skyW = skyW0 - Math.min(short, Math.max(0, skyW0 - sc(76, k)));
  const sky = { w: skyW, h: sc(68, k) };
  const colW = inner - iconW - alertW - sky.w - gap * 2 - (alert ? 4 : 0);
  const dateSize = Math.max(9, Math.min(sc(15, k), Math.floor((colW - 10) / textEms(hijriText))));
  const gregSize = Math.max(9, Math.min(dateSize, Math.floor(colW / textEms(snapshot.dates.gregorian))));
  const placeText = snapshot.area ? `${snapshot.place}${rtl ? '، ' : ', '}${snapshot.area}` : snapshot.place;
  const pin = { w: sc(10, k), h: sc(13, k) };
  const placeW = colW - pin.w - 5;
  const countW = sc(96, k);
  const align = rtl ? 'flex-end' : 'flex-start';

  const top = (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
      {ordered(snapshot, [
        <FlexWidget key="shield" style={{ width: iconW, alignItems: 'center' }}>
          <Flash snapshot={snapshot} kind="halo" padding={1}>
            <SvgWidget svg={shieldSvg(snapshot.summary.percent, iconW, snapshot.theme, snapshot.percentLabel)} style={{ height: Math.round(iconW * 1.1), width: iconW }} />
          </Flash>
        </FlexWidget>,
        // The azkar alert sits right by the shield.
        ...(alert ? [<FlexWidget key="alert" style={{ width: alertW, alignItems: 'center', marginLeft: rtl ? 0 : 4, marginRight: rtl ? 4 : 0 }}><AlertMark snapshot={snapshot} size={sc(20, k)} /></FlexWidget>] : []),
        <FlexWidget key="dates" style={{ width: colW, marginLeft: gap, marginRight: gap, flexDirection: 'column', alignItems: align }}>
          <HijriLine snapshot={snapshot} width={colW} size={dateSize} color={C.text} />
          <TextWidget text={snapshot.dates.gregorian} maxLines={1} truncate="END" style={{ fontSize: gregSize, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
            {ordered(snapshot, [
              <SvgWidget key="pin" svg={pinSvg(C.muted)} style={{ width: pin.w, height: pin.h }} />,
              <FlexWidget key="gap" style={{ width: 5 }} />,
              <TextWidget
                key="place"
                text={placeText}
                maxLines={1}
                truncate="END"
                style={{ width: placeW, fontSize: fitSize(placeText, placeW, sc(13, k)), color: C.muted, fontFamily: FONT, fontWeight: 'bold', textAlign: rtl ? 'right' : 'left' }}
              />,
            ])}
          </FlexWidget>
        </FlexWidget>,
        <OverlapWidget key="sky" style={{ width: sky.w, height: sky.h }}>
          <SvgWidget svg={arcSvg(snapshot.sky, C.text, sky.w, sky.h, snapshot.theme === 'light' ? '#7C869A' : undefined)} style={{ width: sky.w, height: sky.h }} />
          {/* The next prayer and its countdown sit under the arch, on the horizon. */}
          <FlexWidget style={{ width: sky.w, height: sky.h, flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 3 }}>
            <Flash snapshot={snapshot} kind="glow" on={snapshot.next.id === snapshot.azkarAlert.endsAt} padding={1}>
              <TextWidget text={snapshot.next.name} maxLines={1} style={{ fontSize: fitSize(snapshot.next.name, Math.round(sky.w * 0.5), sc(13, k)), color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />
            </Flash>
            <CountdownSlot snapshot={snapshot} width={countW} height={sc(24, k)} size={sc(19, k)} />
          </FlexWidget>
        </OverlapWidget>,
      ])}
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={rootData(snapshot)} style={{ ...card(C, snapshot.theme), paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'column', justifyContent: 'center' }}>
      {top}
      <PrayerPanel snapshot={snapshot} marginTop={k < 1 ? 6 : 8} nameSize={sc(15, k)} timeSize={sc(16, k)} width={size?.width} />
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

/**
 * «ورد الختمة» widget: today's portion (from – to, pages), or that it is read
 * with tomorrow's pages, and the khatma's progress. A tap opens the wird.
 */
export function WirdWidget({ snapshot, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const C = paletteOf(snapshot);
  const w = snapshot.wird;
  const k = widgetScale(size, 150);
  const align = snapshot.lang === 'ar' ? ('flex-end' as const) : ('flex-start' as const);
  const fill = Math.round(Math.max(0, Math.min(1, w.progress)) * 1000);
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIRD_URI }}
      accessibilityLabel={`${w.title} ${w.line}`}
      style={{ ...card(C, snapshot.theme), flexDirection: 'column', justifyContent: 'center', alignItems: align, paddingHorizontal: Math.round(16 * k), paddingVertical: Math.round(12 * k) }}
    >
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'space-between', alignItems: 'center' }}>
        {ordered(snapshot, [
          <TextWidget key="t" text={w.title} maxLines={1} style={{ fontSize: Math.round(15 * k), color: C.accent, fontFamily: FONT, fontWeight: 'bold' }} />,
          <TextWidget key="p" text={w.percentLabel} maxLines={1} style={{ fontSize: Math.round(13 * k), color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />,
        ])}
      </FlexWidget>
      <TextWidget text={w.line} maxLines={2} style={{ marginTop: Math.round(6 * k), fontSize: Math.round(18 * k), color: C.text, fontFamily: FONT, fontWeight: 'bold', textAlign: snapshot.lang === 'ar' ? 'right' : 'left' }} />
      {w.sub ? <TextWidget text={w.sub} maxLines={1} style={{ marginTop: 2, fontSize: Math.round(13 * k), color: C.muted, fontFamily: FONT }} /> : <FlexWidget style={{ height: 1 }} />}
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
