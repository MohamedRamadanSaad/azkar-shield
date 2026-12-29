/**
 * «التنبيهات» (Mohamed, 29 Dec): what waits today first, marked, then the coming alerts with their times
 * (domain/alertsCard), as many rows as the height holds. Each row opens its own page.
 */
import type { ReactElement } from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { Snapshot } from '../domain/snapshot';
import { isRtl } from '../domain/types';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import { sizeOf } from './cards';
import { boldEms, card, LINE_EM, paletteOf, type WidgetSize } from './ShieldWidgets';

const BOLD = 'IBMPlexSansArabicBold';
const line = (size: number) => Math.ceil(size * LINE_EM);
const bell = (color: string) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.6 2H4.4L6 16z" stroke="${color}" stroke-width="2" stroke-linejoin="round"/><path d="M10 21h4" stroke="${color}" stroke-width="2" stroke-linecap="round"/></svg>`;

export function AlertsWidget({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const C = paletteOf(s);
  const rtl = isRtl(s.lang);
  const ordered = (items: ReactElement[]) => (rtl ? [...items].reverse() : items);
  const { width: W, height: H } = sizeOf(size);
  const font = s.font ?? 1;
  const padH = 14;
  const padV = H < 140 ? 6 : 11;
  const iw = W - 2 * padH;
  const grow = Math.max(1, Math.min(1.35, H / 190, W / 300));
  const titleFs = Math.round((H < 140 ? 12 : 14) * font * grow);
  const rowPad = 9;
  const gap = 4;
  const room = H - 2 * padV - line(titleFs);
  // Three rows at least, their letters giving way to the height before a row is left out.
  let fs = Math.round(14 * font * grow);
  const rowH = (x: number) => line(x) + (H < 140 ? 1 : 5);
  const holds = (x: number) => Math.floor(room / (rowH(x) + gap));
  while (fs > 10 && holds(fs) < Math.min(3, s.alerts.length)) fs -= 1;
  const rows = s.alerts.slice(0, Math.max(1, holds(fs)));
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      clickActionData={{ refreshAt: s.refreshAtMs + 1500 }}
      accessibilityLabel={`${T.names.alerts}: ${rows.length ? rows.map((r) => `${r.label} ${r.time}`.trim()).join(rtl ? '، ' : ', ') : T.noAlerts}`}
      style={{ ...card(s), flexDirection: 'column', justifyContent: 'center', alignItems: 'center', paddingHorizontal: padH, paddingVertical: padV }}
    >
      <FlexWidget style={{ width: iw, flexDirection: 'row', alignItems: 'center', justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
        {ordered([
          <SvgWidget key="b" svg={bell(C.countdown)} style={{ width: titleFs + 2, height: titleFs + 2 }} />,
          <FlexWidget key="g" style={{ width: 6 }} />,
          <TextWidget allowFontScaling={false} key="t" text={T.names.alerts} maxLines={1} style={{ fontSize: titleFs, color: C.accent, fontFamily: BOLD, fontWeight: 'bold' }} />,
        ])}
      </FlexWidget>
      {rows.length ? (
        rows.map((r) => {
          const waits = !r.time;
          // The label and its time share the row: a long label takes smaller letters, never a cut word.
          const labelW = iw - 2 * rowPad - (r.time ? Math.ceil(boldEms(r.time) * fs) + 8 : 0);
          const labelFs = Math.max(8, Math.min(fs, Math.floor(labelW / boldEms(r.label))));
          return (
            <FlexWidget
              key={r.id}
              {...(r.uri ? { clickAction: 'OPEN_URI' as const, clickActionData: { uri: r.uri } } : {})}
              accessibilityLabel={`${r.label} ${r.time}`.trim()}
              style={{ width: iw, height: rowH(fs), marginTop: gap, paddingHorizontal: rowPad, borderRadius: 10, backgroundColor: waits ? C.pill : C.panel, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              {ordered([
                <TextWidget allowFontScaling={false} key="l" text={r.label} maxLines={1} style={{ fontSize: labelFs, color: waits ? C.pillText : C.text, fontFamily: BOLD, fontWeight: 'bold' }} />,
                <TextWidget allowFontScaling={false} key="v" text={r.time || ' '} maxLines={1} style={{ fontSize: fs, color: C.accent, fontFamily: BOLD, fontWeight: 'bold' }} />,
              ])}
            </FlexWidget>
          );
        })
      ) : (
        <TextWidget allowFontScaling={false} text={T.noAlerts} maxLines={1} style={{ width: iw, marginTop: 6, fontSize: Math.min(Math.round(16 * font), Math.floor(iw / boldEms(T.noAlerts))), color: C.text, fontFamily: BOLD, fontWeight: 'bold', textAlign: 'center' }} />
      )}
    </FlexWidget>
  );
}
