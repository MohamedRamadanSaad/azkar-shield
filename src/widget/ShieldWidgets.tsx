/**
 * Android home-screen widgets (react-native-android-widget).
 *   - AzkarShield: small 2x2 — the golden shield and the count.
 *   - AzkarTimes:  wide 4x2 — dates, next prayer, shield and a prayer-times panel.
 *   - AzkarBoard:  large 4x4 — shield, prayer times and the 32 medallions.
 * Widgets are drawn as an image, so the next prayer shows its exact time
 * (white, bold) instead of a ticking countdown.
 * Tapping either widget opens the app.
 */
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { toArabicDigits } from '../domain/arabic';
import type { Snapshot } from '../domain/snapshot';
import { boardSvg, shieldSvg } from './svg';

export const WIDGET_NAMES = { shield: 'AzkarShield', times: 'AzkarTimes', board: 'AzkarBoard' } as const;

const C = {
  glass: '#1E2638',
  border: '#3A445A',
  text: '#FFFFFF',
  muted: '#C5CBD6',
  gold: '#F6DC8C',
  goldSoft: '#3D3420',
  dark: '#14161C',
  panel: '#2A2D35',
  pill: '#E9EAEE',
  pillText: '#14161C',
} as const;

const FONT = 'IBMPlexSansArabic';

/**
 * One rounded panel: prayer names above their times, the next prayer's time in
 * a light pill — no box per prayer.
 */
export function PrayerPanel({ snapshot, marginTop = 0 }: { snapshot: Snapshot; marginTop?: number }) {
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
      {snapshot.prayers.map((p) => (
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
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: C.glass,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: C.border,
        padding: 10,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <SvgWidget svg={shieldSvg(snapshot.summary.percent, 84)} style={{ height: 94, width: 84 }} />
      <TextWidget text={snapshot.title} style={{ fontSize: 13, color: C.text, fontFamily: FONT }} />
      <TextWidget text={countLabel(snapshot)} style={{ fontSize: 11, color: C.muted, fontFamily: FONT }} />
    </FlexWidget>
  );
}

export function BoardWidget({ snapshot }: { snapshot: Snapshot }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: C.glass,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: C.border,
        padding: 14,
        flexDirection: 'column',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
        <SvgWidget svg={shieldSvg(snapshot.summary.percent, 76)} style={{ height: 85, width: 76 }} />
        <FlexWidget style={{ flexDirection: 'column', marginLeft: 12, flex: 1 }}>
          <TextWidget text={snapshot.title} style={{ fontSize: 17, color: C.text, fontFamily: FONT }} />
          <TextWidget text={countLabel(snapshot)} style={{ fontSize: 13, color: C.muted, fontFamily: FONT }} />
          <TextWidget text={snapshot.cheer} style={{ fontSize: 13, color: C.gold, fontFamily: FONT }} />
          <TextWidget
            text={`${snapshot.next.name} ${snapshot.next.time} · ${snapshot.next.countdown}`}
            style={{ fontSize: 12, color: C.muted, fontFamily: FONT }}
          />
        </FlexWidget>
      </FlexWidget>
      <PrayerPanel snapshot={snapshot} marginTop={10} />
      <SvgWidget
        svg={boardSvg(snapshot.cells, snapshot.session.kind)}
        style={{ marginTop: 12, width: 'match_parent', height: 150 }}
      />
    </FlexWidget>
  );
}

/** Wide 4x2: dates and place on top, next prayer in white bold, shield beside, times panel below. */
export function TimesWidget({ snapshot }: { snapshot: Snapshot }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: C.dark,
        borderRadius: 26,
        padding: 12,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
          <TextWidget text={snapshot.dates.gregorian} style={{ fontSize: 15, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          <TextWidget text={snapshot.dates.hijri} style={{ fontSize: 12, color: C.muted, fontFamily: FONT }} />
          <TextWidget
            text={`${snapshot.next.name} ${snapshot.next.time}`}
            style={{ fontSize: 18, color: C.text, fontFamily: FONT, fontWeight: 'bold', marginTop: 2 }}
          />
          <TextWidget text={snapshot.place} style={{ fontSize: 11, color: C.muted, fontFamily: FONT }} />
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'center' }}>
          <SvgWidget svg={shieldSvg(snapshot.summary.percent, 54)} style={{ height: 61, width: 54 }} />
          <TextWidget
            text={`${toArabicDigits(snapshot.summary.doneCount)}/${toArabicDigits(snapshot.summary.total)}`}
            style={{ fontSize: 11, color: C.gold, fontFamily: FONT }}
          />
        </FlexWidget>
      </FlexWidget>
      <PrayerPanel snapshot={snapshot} marginTop={8} />
    </FlexWidget>
  );
}
