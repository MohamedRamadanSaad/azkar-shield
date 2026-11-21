/**
 * Android home-screen widgets (react-native-android-widget).
 *   - AzkarShield: small 2x2 — the golden shield and the count.
 *   - AzkarTimes:  wide 4x2 — dates, next prayer, shield and a prayer-times panel.
 *   - AzkarBoard:  large 4x4 — shield, prayer times and the 32 medallions.
 * Widgets are drawn as an image, so the next prayer shows its exact time
 * (white, bold) instead of a ticking countdown.
 * Tapping either widget opens the app.
 */
import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import { toArabicDigits } from '../domain/arabic';
import type { Snapshot } from '../domain/snapshot';
import type { WidgetTheme } from '../domain/types';
import { boardSvg, shieldSvg } from './svg';

export const WIDGET_NAMES = { shield: 'AzkarShield', times: 'AzkarTimes', board: 'AzkarBoard' } as const;

export interface WidgetPalette {
  readonly bg: ColorProp;
  readonly card: ColorProp;
  readonly border: ColorProp;
  readonly panel: ColorProp;
  readonly text: ColorProp;
  readonly muted: ColorProp;
  readonly accent: ColorProp;
  readonly pill: ColorProp;
  readonly pillText: ColorProp;
}

/** Two looks, chosen in Settings: the dark glass one and a light paper one. */
export const PALETTES: Record<WidgetTheme, WidgetPalette> = {
  dark: {
    bg: '#14161C',
    card: '#1E2638',
    border: '#3A445A',
    panel: '#2A2D35',
    text: '#FFFFFF',
    muted: '#C5CBD6',
    accent: '#F6DC8C',
    pill: '#E9EAEE',
    pillText: '#14161C',
  },
  light: {
    bg: '#FAF8F2',
    card: '#FAF8F2',
    border: '#E4DECF',
    panel: '#EEEAE0',
    text: '#1B1F27',
    muted: '#5F6672',
    accent: '#9A6A10',
    pill: '#0B6E4F',
    pillText: '#FFFFFF',
  },
};

const paletteOf = (s: Snapshot): WidgetPalette => PALETTES[s.theme] ?? PALETTES.dark;

const FONT = 'IBMPlexSansArabic';

/**
 * One rounded panel: prayer names above their times, the next prayer's time in
 * a light pill — no box per prayer.
 */
export function PrayerPanel({ snapshot, marginTop = 0 }: { snapshot: Snapshot; marginTop?: number }) {
  const C = paletteOf(snapshot);
  return (
    <FlexWidget
      style={{
        flexDirection: 'row',
        width: 'match_parent',
        marginTop,
        backgroundColor: C.panel,
        borderRadius: 18,
        paddingVertical: 8,
        paddingHorizontal: 6,
      }}
    >
      {/* Widgets are drawn left-to-right, so reverse: Fajr ends up on the right (Arabic reading order). */}
      {[...snapshot.prayers].reverse().map((p) => (
        <FlexWidget key={p.id} style={{ flex: 1, flexDirection: 'column', alignItems: 'center' }}>
          <TextWidget text={p.name} style={{ fontSize: 12, color: C.muted, fontFamily: FONT }} />
          <FlexWidget
            style={{
              marginTop: 3,
              paddingHorizontal: 7,
              paddingVertical: 1,
              borderRadius: 12,
              backgroundColor: p.isNext ? C.pill : '#00000000',
            }}
          >
            <TextWidget
              text={p.time}
              style={{
                fontSize: 13,
                fontWeight: p.isNext ? 'bold' : 'normal',
                color: p.isNext ? C.pillText : C.text,
                fontFamily: FONT,
              }}
            />
          </FlexWidget>
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

function countLabel(s: Snapshot): string {
  return `${toArabicDigits(s.summary.doneCount)} من ${toArabicDigits(s.summary.total)} ذكرًا`;
}

export function ShieldWidget({ snapshot }: { snapshot: Snapshot }) {
  const C = paletteOf(snapshot);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: C.card,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: C.border,
        padding: 10,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <SvgWidget svg={shieldSvg(snapshot.summary.percent, 84, snapshot.theme)} style={{ height: 94, width: 84 }} />
      <TextWidget text={snapshot.title} style={{ fontSize: 13, color: C.text, fontFamily: FONT }} />
      <TextWidget text={countLabel(snapshot)} style={{ fontSize: 11, color: C.muted, fontFamily: FONT }} />
    </FlexWidget>
  );
}

export function BoardWidget({ snapshot }: { snapshot: Snapshot }) {
  const C = paletteOf(snapshot);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: C.card,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: C.border,
        padding: 14,
        flexDirection: 'column',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
        <SvgWidget svg={shieldSvg(snapshot.summary.percent, 76, snapshot.theme)} style={{ height: 85, width: 76 }} />
        <FlexWidget style={{ flexDirection: 'column', marginLeft: 12, flex: 1 }}>
          <TextWidget text={snapshot.title} style={{ fontSize: 17, color: C.text, fontFamily: FONT }} />
          <TextWidget text={countLabel(snapshot)} style={{ fontSize: 13, color: C.muted, fontFamily: FONT }} />
          <TextWidget text={snapshot.cheer} style={{ fontSize: 13, color: C.accent, fontFamily: FONT }} />
          <TextWidget
            text={`${snapshot.next.name} ${snapshot.next.time} · ${snapshot.next.countdown}`}
            style={{ fontSize: 12, color: C.muted, fontFamily: FONT }}
          />
        </FlexWidget>
      </FlexWidget>
      <PrayerPanel snapshot={snapshot} marginTop={10} />
      <SvgWidget
        svg={boardSvg(snapshot.cells, snapshot.session.kind, 8, 40, 4, snapshot.theme)}
        style={{ marginTop: 12, width: 'match_parent', height: 150 }}
      />
    </FlexWidget>
  );
}

/**
 * Wide 4x2. Top row: the next prayer (white bold) and place on one side; the
 * dates sit right next to the shield on the other, so the widget stays short.
 * Below: one rounded times panel.
 */
export function TimesWidget({ snapshot }: { snapshot: Snapshot }) {
  const C = paletteOf(snapshot);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: C.bg,
        borderRadius: 26,
        borderWidth: snapshot.theme === 'light' ? 1 : 0,
        borderColor: C.border,
        paddingHorizontal: 12,
        paddingVertical: 10,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1, flexDirection: 'column', alignItems: 'flex-start' }}>
          <TextWidget text={snapshot.next.name} style={{ fontSize: 12, color: C.muted, fontFamily: FONT }} />
          <TextWidget text={snapshot.next.time} style={{ fontSize: 20, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <TextWidget text={snapshot.place} style={{ fontSize: 11, color: C.muted, fontFamily: FONT }} />
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end', marginRight: 8 }}>
          <TextWidget text={snapshot.dates.gregorian} style={{ fontSize: 13, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <TextWidget text={snapshot.dates.hijri} style={{ fontSize: 11, color: C.muted, fontFamily: FONT }} />
          <TextWidget
            text={`${toArabicDigits(snapshot.summary.doneCount)}/${toArabicDigits(snapshot.summary.total)}`}
            style={{ fontSize: 11, color: C.accent, fontFamily: FONT }}
          />
        </FlexWidget>
        <SvgWidget svg={shieldSvg(snapshot.summary.percent, 46, snapshot.theme)} style={{ height: 52, width: 46 }} />
      </FlexWidget>
      <PrayerPanel snapshot={snapshot} marginTop={6} />
    </FlexWidget>
  );
}
