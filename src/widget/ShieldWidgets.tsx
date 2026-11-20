/**
 * Android home-screen widgets (react-native-android-widget).
 *   - AzkarShield: small 2x2 — the golden shield and the count.
 *   - AzkarBoard:  large 4x4 — shield, prayer times and the 32 medallions.
 * Tapping either widget opens the app.
 */
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { toArabicDigits } from '../domain/arabic';
import type { Snapshot } from '../domain/snapshot';
import { boardSvg, shieldSvg } from './svg';

export const WIDGET_NAMES = { shield: 'AzkarShield', board: 'AzkarBoard' } as const;

const C = {
  glass: '#1E2638',
  border: '#3A445A',
  text: '#FFFFFF',
  muted: '#C5CBD6',
  gold: '#F6DC8C',
  goldSoft: '#3D3420',
} as const;

const FONT = 'IBMPlexSansArabic';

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
      <FlexWidget style={{ flexDirection: 'row', marginTop: 10, width: 'match_parent', justifyContent: 'space-between' }}>
        {snapshot.prayers.map((p) => (
          <FlexWidget
            key={p.id}
            style={{
              flexDirection: 'column',
              alignItems: 'center',
              paddingVertical: 4,
              paddingHorizontal: 6,
              borderRadius: 10,
              backgroundColor: p.isNext ? C.goldSoft : '#262F44',
            }}
          >
            <TextWidget text={p.name} style={{ fontSize: 11, color: p.isNext ? C.gold : C.text, fontFamily: FONT }} />
            <TextWidget text={p.time} style={{ fontSize: 10, color: p.isNext ? C.gold : C.muted, fontFamily: FONT }} />
          </FlexWidget>
        ))}
      </FlexWidget>
      <SvgWidget
        svg={boardSvg(snapshot.cells, snapshot.session.kind)}
        style={{ marginTop: 12, width: 'match_parent', height: 150 }}
      />
    </FlexWidget>
  );
}
