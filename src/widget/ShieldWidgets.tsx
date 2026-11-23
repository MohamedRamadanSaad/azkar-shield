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
 */
import type { ReactElement } from 'react';
import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import type { Snapshot } from '../domain/snapshot';
import type { WidgetTheme } from '../domain/types';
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
    muted: '#5F6672',
    accent: '#9A6A10',
    pill: '#0B6E4F',
    pillText: '#FFFFFF',
    countdown: '#1B1F27',
  },
};

const paletteOf = (s: Snapshot): WidgetPalette => PALETTES[s.theme] ?? PALETTES.dark;
const FONT = 'IBMPlexSansArabic';
const CLEAR: ColorProp = '#00000000';

/** Children in reading order: Arabic rows run right to left. */
function ordered(s: Snapshot, items: ReactElement[]): ReactElement[] {
  return s.lang === 'ar' ? [...items].reverse() : items;
}

/**
 * Reserved slot for the live countdown. The native Chronometer is drawn over
 * this area; tapping it opens the app like the rest of the widget.
 */
export function CountdownSlot({ snapshot, width, height, size }: { snapshot: Snapshot; width: number; height: number; size: number }) {
  const C = paletteOf(snapshot);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      clickActionData={{ countdownTo: snapshot.next.atMs, color: C.countdown, size }}
      accessibilityLabel={snapshot.next.countdown}
      style={{ width, height }}
    />
  );
}

/**
 * One rounded panel: prayer names above their times, the next prayer's time in
 * a light pill — no box per prayer. Fajr sits on the reading start side.
 */
export function PrayerPanel({ snapshot, marginTop = 0, nameSize = 15, timeSize = 16 }: { snapshot: Snapshot; marginTop?: number; nameSize?: number; timeSize?: number }) {
  const C = paletteOf(snapshot);
  const prayers = snapshot.lang === 'ar' ? [...snapshot.prayers].reverse() : snapshot.prayers;
  return (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop, backgroundColor: C.panel, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 4 }}>
      {prayers.map((p) => (
        <FlexWidget key={p.id} style={{ flex: 1, flexDirection: 'column', alignItems: 'center' }}>
          <TextWidget text={p.name} style={{ fontSize: nameSize, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <FlexWidget style={{ marginTop: 2, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 14, backgroundColor: p.isNext ? C.pill : CLEAR }}>
            <TextWidget text={p.time} style={{ fontSize: timeSize, fontWeight: 'bold', color: p.isNext ? C.pillText : C.text, fontFamily: FONT }} />
          </FlexWidget>
        </FlexWidget>
      ))}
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
    <FlexWidget clickAction="OPEN_APP" style={{ ...card(C, snapshot.theme), flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
      <SvgWidget svg={shieldSvg(snapshot.summary.percent, 86, snapshot.theme, snapshot.percentLabel)} style={{ height: 96, width: 86 }} />
      <TextWidget text={snapshot.title} style={{ fontSize: 15, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
      <TextWidget text={snapshot.count} style={{ fontSize: 13, color: C.accent, fontFamily: FONT }} />
    </FlexWidget>
  );
}

/** Wide 4x2 (reference style). */
export function TimesWidget({ snapshot }: { snapshot: Snapshot }) {
  const C = paletteOf(snapshot);
  const rtl = snapshot.lang === 'ar';
  const align = rtl ? 'flex-end' : 'flex-start';
  const opposite = rtl ? 'flex-start' : 'flex-end';
  const datesAndShield = (
    <FlexWidget key="dates" style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(snapshot, [
        <SvgWidget key="shield" svg={shieldSvg(snapshot.summary.percent, 44, snapshot.theme, snapshot.percentLabel)} style={{ height: 49, width: 44 }} />,
        <FlexWidget key="d" style={{ flexDirection: 'column', alignItems: align, marginLeft: rtl ? 0 : 8, marginRight: rtl ? 8 : 0 }}>
          <TextWidget text={snapshot.dates.gregorian} style={{ fontSize: 16, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <TextWidget text={snapshot.dates.hijri} style={{ fontSize: 14, color: C.muted, fontFamily: FONT, fontWeight: 'bold' }} />
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
  const nextBlock = (
    <FlexWidget key="next" style={{ flexDirection: 'column', alignItems: opposite }}>
      <TextWidget text={snapshot.place} style={{ fontSize: 13, color: C.muted, fontFamily: FONT }} />
      <TextWidget text={`${snapshot.next.name} ${snapshot.next.time}`} style={{ fontSize: 17, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ ...card(C, snapshot.theme), paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center', justifyContent: 'space-between' }}>
        {rtl
          ? [nextBlock, <CountdownSlot key="cd" snapshot={snapshot} width={96} height={30} size={21} />, datesAndShield]
          : [datesAndShield, <CountdownSlot key="cd" snapshot={snapshot} width={96} height={30} size={21} />, nextBlock]}
      </FlexWidget>
      <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginTop: 4 }}>
        <SvgWidget svg={boardSvg(snapshot.cells, snapshot.session.kind, 16, 17, 3, snapshot.theme, rtl)} style={{ width: 16 * 17 + 15 * 3, height: 6 + 2 * 17 + 3 }} />
      </FlexWidget>
      <PrayerPanel snapshot={snapshot} marginTop={4} nameSize={14} timeSize={15} />
    </FlexWidget>
  );
}

/** Large 4x4: next prayer + countdown, shield, times panel, large medallions. Fills the whole widget. */
export function BoardWidget({ snapshot }: { snapshot: Snapshot }) {
  const C = paletteOf(snapshot);
  const rtl = snapshot.lang === 'ar';
  const align = rtl ? 'flex-end' : 'flex-start';
  const nextBlock = (
    <FlexWidget key="next" style={{ flexDirection: 'column', alignItems: align }}>
      <TextWidget text={snapshot.place} style={{ fontSize: 13, color: C.muted, fontFamily: FONT }} />
      <TextWidget text={`${snapshot.next.name} ${snapshot.next.time}`} style={{ fontSize: 19, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
      <CountdownSlot snapshot={snapshot} width={120} height={32} size={24} />
    </FlexWidget>
  );
  const shieldBlock = (
    <FlexWidget key="shield" style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ordered(snapshot, [
        <FlexWidget key="t" style={{ flexDirection: 'column', alignItems: rtl ? 'flex-start' : 'flex-end', marginRight: rtl ? 0 : 8, marginLeft: rtl ? 8 : 0 }}>
          <TextWidget text={snapshot.title} style={{ fontSize: 15, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <TextWidget text={snapshot.count} style={{ fontSize: 13, color: C.accent, fontFamily: FONT }} />
        </FlexWidget>,
        <SvgWidget key="s" svg={shieldSvg(snapshot.summary.percent, 62, snapshot.theme, snapshot.percentLabel)} style={{ height: 69, width: 62 }} />,
      ])}
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ ...card(C, snapshot.theme), padding: 14, flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center', justifyContent: 'space-between' }}>
        {rtl ? [shieldBlock, nextBlock] : [nextBlock, shieldBlock]}
      </FlexWidget>
      <PrayerPanel snapshot={snapshot} marginTop={8} nameSize={16} timeSize={17} />
      <FlexWidget style={{ flex: 1, width: 'match_parent', alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
        <SvgWidget svg={boardSvg(snapshot.cells, snapshot.session.kind, 8, 36, 5, snapshot.theme, rtl)} style={{ width: 8 * 36 + 7 * 5, height: 6 + 4 * 36 + 3 * 5 }} />
      </FlexWidget>
    </FlexWidget>
  );
}
