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
import { AMBER, countEms, fitSize, LINE_EM, type WidgetSize } from './ShieldWidgets';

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

/** Scale for a widget placed at `size`, against its designed size (never below 0.72 or above 1.2). */
function scaleOf(size: WidgetSize | undefined, refW: number, refH: number): number {
  if (!size || !(size.width > 0) || !(size.height > 0)) return 1;
  return Math.max(0.72, Math.min(1.2, size.width / refW, size.height / refH));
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

/** The next prayer: its label, its name, and how long is left. */
function Head({ s, k, big, width }: { s: Snapshot; k: number; big: number; width: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const align = rtlOf(s) ? 'flex-end' : 'flex-start';
  const nameSize = fitSize(s.next.name, width, Math.round(big * k));
  return (
    <FlexWidget style={{ flexDirection: 'column', alignItems: align, width }}>
      <TextWidget allowFontScaling={false} text={T.next} maxLines={1} style={{ fontSize: Math.round(12 * k), color: SOFT, fontFamily: REGULAR }} />
      <TextWidget allowFontScaling={false} text={s.next.name} maxLines={1} style={{ fontSize: nameSize, color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />
      <TextWidget allowFontScaling={false} text={s.next.countdown} maxLines={1} style={{ fontSize: Math.round(12.5 * k), color: SOFT, fontFamily: REGULAR }} />
    </FlexWidget>
  );
}

/** «قُرئت», the reminder's time, «حان وقتها» or «لم تُقرأ». */
export function azkarValue(s: Snapshot, l: AzkarDayLine): string {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  if (l.state === 'read') return T.read;
  if (l.state === 'now') return T.now;
  if (l.state === 'missed') return T.missed;
  return l.atMs === null ? '' : fmt(s.lang).clock(new Date(l.atMs));
}

function AzkarLine({ s, l, k }: { s: Snapshot; l: AzkarDayLine; k: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const fs = Math.round(11 * k);
  const dot = l.state === 'read' ? READ : l.state === 'missed' ? MISSED : PW_GOLD;
  const value = azkarValue(s, l);
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: azkarUri(l.kind) }}
      accessibilityLabel={T.openAzkar(T.session[l.kind], value)}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 1 }}
    >
      {ordered(s, [
        <FlexWidget key="d" style={{ width: Math.round(6 * k), height: Math.round(6 * k), borderRadius: 6, backgroundColor: dot }} />,
        <FlexWidget key="g" style={{ width: 4 }} />,
        <TextWidget key="n" allowFontScaling={false} text={T.session[l.kind]} maxLines={1} style={{ fontSize: fs, color: SOFT, fontFamily: REGULAR }} />,
        <FlexWidget key="g2" style={{ width: 4 }} />,
        <TextWidget key="v" allowFontScaling={false} text={value} maxLines={1} style={{ fontSize: fs, color: l.state === 'read' ? WHITE : PW_GOLD, fontFamily: BOLD, fontWeight: 'bold' }} />,
      ])}
    </FlexWidget>
  );
}

/** The shield (full when both sessions are read) and the azkar lines beside it; `compact` shows only the next session's. */
function Azkar({ s, k, compact = false }: { s: Snapshot; k: number; compact?: boolean }) {
  const d = s.azkarDay;
  const w = Math.round((compact ? 20 : 26) * k);
  const h = Math.round((w * 134) / 120);
  const lines = compact ? [d.show] : [d.m, d.e];
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: Math.round(3 * k) }}>
      {ordered(s, [
        <FlexWidget key="s" clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(d.show.kind) }} accessibilityLabel={PRAYER_WIDGET_TEXT[s.lang].openAzkar(PRAYER_WIDGET_TEXT[s.lang].session[d.show.kind], azkarValue(s, d.show))}>
          <SvgWidget svg={shieldSvg(d.percent, w, 'dark', '')} style={{ width: w, height: h }} />
        </FlexWidget>,
        <FlexWidget key="g" style={{ width: Math.round(6 * k) }} />,
        <FlexWidget key="l" style={{ flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
          {lines.map((l) => (
            <AzkarLine key={l.kind} s={s} l={l} k={k} />
          ))}
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
}

/** The arc over its ground, the temperature in its middle, «شروق» and «غروب» at the horizon's ends. */
function Sky({ s, width, height, k }: { s: Snapshot; width: number; height: number; k: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const g = arcGeometry(width, height);
  const labelSize = Math.max(8, Math.round(9 * k));
  const tempSize = Math.max(10, Math.round(Math.min(16 * k, height * 0.19)));
  const w = s.weather;
  return (
    <OverlapWidget style={{ width, height }}>
      <SvgWidget svg={prayerArcSvg(s.sky, width, height)} style={{ width, height }} />
      {/* The temperature in the middle of the arch, a little above the ground line. */}
      {w ? (
        <FlexWidget accessibilityLabel={w.a11y} style={{ width, height: g.base, flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: Math.round((g.base - g.top) * 0.2) }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {ordered(s, [
              <TextWidget key="d" allowFontScaling={false} text={w.deg} maxLines={1} style={{ fontSize: tempSize, color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />,
              <FlexWidget key="g" style={{ width: 4 }} />,
              <TextWidget key="c" allowFontScaling={false} text={w.cond} maxLines={1} style={{ fontSize: Math.round(tempSize * 0.78), color: SOFT, fontFamily: REGULAR }} />,
            ])}
          </FlexWidget>
        </FlexWidget>
      ) : (
        <FlexWidget style={{ width: 1, height: 1 }} />
      )}
      {/* The horizon's ends: it rises on the left and sets on the right, whatever the language. */}
      <FlexWidget style={{ width, height, flexDirection: 'column', justifyContent: 'flex-end' }}>
        <FlexWidget style={{ width, height: height - g.base, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
          <TextWidget allowFontScaling={false} text={T.sunrise} maxLines={1} style={{ fontSize: labelSize, color: HORIZON, fontFamily: REGULAR }} />
          <TextWidget allowFontScaling={false} text={T.sunset} maxLines={1} style={{ fontSize: labelSize, color: HORIZON, fontFamily: REGULAR }} />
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

/** The prayers as chips in a row (or two rows), the next one gold. */
function Chips({ s, k, sunrise, width }: { s: Snapshot; k: number; sunrise: boolean; width: number }) {
  const rows = rowsOf(s, sunrise);
  const colW = width / rows.length - 4;
  const nameFs = Math.min(...rows.map((r) => fitSize(r.name, colW - 4, Math.round(10.5 * k))));
  const timeFs = Math.min(...rows.map((r) => fitSize(r.time, colW - 4, Math.round(12 * k))));
  return (
    <FlexWidget style={{ flexDirection: 'row', width }}>
      {ordered(
        s,
        rows.map((r, i) => (
          <FlexWidget
            key={r.id}
            style={{ flex: 1, flexDirection: 'column', alignItems: 'center', paddingVertical: Math.round(3 * k), marginLeft: i ? 2 : 0, marginRight: i < rows.length - 1 ? 2 : 0, borderRadius: 10, backgroundColor: r.isNext ? PW_GOLD : CHIP }}
          >
            <TextWidget allowFontScaling={false} text={r.name} maxLines={1} style={{ fontSize: nameFs, color: r.isNext ? NAVY : r.quiet ? SOFT : WHITE, fontFamily: REGULAR }} />
            <TextWidget allowFontScaling={false} text={r.time} maxLines={1} style={{ fontSize: timeFs, color: r.isNext ? NAVY : WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />
          </FlexWidget>
        )),
      )}
    </FlexWidget>
  );
}

/** The six times (with sunrise) as a list, the next one on gold. */
function TimesList({ s, width, rowFs, gap, top }: { s: Snapshot; width: number; rowFs: number; gap: number; top: number }) {
  return (
    <FlexWidget style={{ flexDirection: 'column', width, marginTop: top }}>
      {rowsOf(s, true).map((r) => (
        <FlexWidget key={r.id} style={{ flexDirection: 'row', width, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, height: line(rowFs) + gap, borderRadius: 8, backgroundColor: r.isNext ? PW_GOLD : CLEAR }}>
          {ordered(s, [
            <TextWidget key="n" allowFontScaling={false} text={r.name} maxLines={1} style={{ fontSize: rowFs, color: r.isNext ? NAVY : r.quiet ? SOFT : WHITE, fontFamily: r.isNext ? BOLD : REGULAR, fontWeight: r.isNext ? 'bold' : 'normal' }} />,
            <TextWidget key="t" allowFontScaling={false} text={r.time} maxLines={1} style={{ fontSize: rowFs, color: r.isNext ? NAVY : WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />,
          ])}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** «حدِّد موقعك» in place of the prayers until a place is chosen. */
function SetPlace({ s, k, width }: { s: Snapshot; k: number; width: number }) {
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ width, alignItems: 'center', paddingVertical: Math.round(8 * k), borderRadius: 12, backgroundColor: CHIP }}>
      <TextWidget allowFontScaling={false} text={PRAYER_WIDGET_TEXT[s.lang].setPlace} maxLines={1} style={{ fontSize: Math.round(14 * k), color: PW_GOLD, fontFamily: BOLD, fontWeight: 'bold' }} />
    </FlexWidget>
  );
}

function card(pad: number) {
  return { width: 'match_parent' as const, height: 'match_parent' as const, backgroundColor: NAVY as ColorProp, borderRadius: 24, padding: pad };
}

/** أ, 4×2: laid out like the home card; the five prayers in a row with the time and countdown at its end. */
export function PrayerWide({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const k = scaleOf(size, 368, 183) * (s.font ?? 1);
  const W = size && size.width > 0 ? size.width : 368;
  const pad = Math.round(12 * Math.min(1, k));
  const inner = W - 2 * pad;
  const skyW = Math.round(Math.min(160 * k, inner * 0.44));
  const skyH = Math.round(skyW * 0.48);
  const headW = inner - skyW - 8;
  const timeW = Math.round(Math.max(62 * k, Math.round(15 * k) * countEms(s)));
  const cdSize = Math.round(15 * k);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(pad), flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'space-between' }}>
        {ordered(s, [
          <FlexWidget key="h" style={{ flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start', width: headW }}>
            <Head s={s} k={k} big={28} width={headW} />
            <Azkar s={s} k={k} compact />
          </FlexWidget>,
          <Sky key="sky" s={s} width={skyW} height={skyH} k={k} />,
        ])}
      </FlexWidget>
      {s.locationSet ? (
        <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
          {ordered(s, [
            <Chips key="c" s={s} k={k} sunrise={false} width={inner - timeW - 6} />,
            <FlexWidget key="g" style={{ width: 6 }} />,
            <FlexWidget key="t" style={{ width: timeW, flexDirection: 'column', alignItems: 'center' }}>
              <TextWidget allowFontScaling={false} text={s.next.time} maxLines={1} style={{ fontSize: Math.round(13 * k), color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />
              <Countdown s={s} width={timeW} size={cdSize} color={PW_GOLD} />
            </FlexWidget>,
          ])}
        </FlexWidget>
      ) : (
        <SetPlace s={s} k={k} width={inner} />
      )}
    </FlexWidget>
  );
}

/** ب, 4×3: the next prayer, the azkar, its time and countdown; the arc over the six times as a list. */
export function PrayerList({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const k = scaleOf(size, 368, 262) * (s.font ?? 1);
  const W = size && size.width > 0 ? size.width : 368;
  const pad = Math.round(12 * Math.min(1, k));
  const inner = W - 2 * pad;
  const leftW = Math.round(Math.min(168 * k, inner * 0.48));
  const rightW = inner - leftW - 10;
  const skyH = Math.round(leftW * 0.48);
  const cdSize = Math.round(20 * k);
  const list = <TimesList s={s} width={leftW} rowFs={Math.round(12 * k)} gap={2} top={Math.round(4 * k)} />;
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(pad), flexDirection: 'row', justifyContent: 'space-between' }}>
      {ordered(s, [
        <FlexWidget key="r" style={{ width: rightW, height: 'match_parent', flexDirection: 'column', justifyContent: 'space-between', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
          <FlexWidget style={{ flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
            <Head s={s} k={k} big={30} width={rightW} />
            <Azkar s={s} k={k} />
          </FlexWidget>
          <FlexWidget style={{ flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
            <TextWidget allowFontScaling={false} text={s.next.time} maxLines={1} style={{ fontSize: Math.round(20 * k), color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />
            <Countdown s={s} width={Math.min(rightW, Math.round(cdSize * countEms(s)))} size={cdSize} />
          </FlexWidget>
        </FlexWidget>,
        <FlexWidget key="l" style={{ width: leftW, flexDirection: 'column' }}>
          <Sky s={s} width={leftW} height={skyH} k={k} />
          {s.locationSet ? list : <SetPlace s={s} k={k} width={leftW} />}
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
}

/** ج, 4×3: the arc the full width on top, the next prayer with the azkar and the countdown, a grid of six. */
export function PrayerArc({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const k = scaleOf(size, 368, 262) * (s.font ?? 1);
  const W = size && size.width > 0 ? size.width : 368;
  const pad = Math.round(12 * Math.min(1, k));
  const inner = W - 2 * pad;
  const skyH = Math.round(Math.min(96 * k, inner * 0.3));
  const cdSize = Math.round(17 * k);
  const timeW = Math.round(Math.max(70 * k, cdSize * countEms(s)));
  const headW = Math.round((inner - timeW) * 0.46);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(pad), flexDirection: 'column', justifyContent: 'space-between' }}>
      <Sky s={s} width={inner} height={skyH} k={k} />
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center', justifyContent: 'space-between' }}>
        {ordered(s, [
          <Head key="h" s={s} k={k} big={24} width={headW} />,
          <Azkar key="a" s={s} k={k} />,
          <FlexWidget key="t" style={{ width: timeW, flexDirection: 'column', alignItems: rtlOf(s) ? 'flex-start' : 'flex-end' }}>
            <TextWidget allowFontScaling={false} text={s.next.time} maxLines={1} style={{ fontSize: cdSize, color: WHITE, fontFamily: BOLD, fontWeight: 'bold' }} />
            <Countdown s={s} width={timeW} size={cdSize} />
          </FlexWidget>,
        ])}
      </FlexWidget>
      {s.locationSet ? <Chips s={s} k={k} sunrise width={inner} /> : <SetPlace s={s} k={k} width={inner} />}
    </FlexWidget>
  );
}

/**
 * «المواقيت والقوس», 2×3 (Mohamed, 20 Dec 18:54: option ب's left column alone, «وكمان ده»): the arc over
 * its ground with the temperature in its middle, then the six times with the next one on gold. A small
 * shield sits in the top corner (the end of the reading direction), over the sky's empty corner: half
 * per session, full when both are read; a tap on it opens the session's azkar.
 */
export function PrayerTimes({ snapshot: s, size }: { snapshot: Snapshot; size?: WidgetSize }) {
  const W = size && size.width > 0 ? size.width : 176;
  const H = size && size.height > 0 ? size.height : 262;
  const k = Math.max(0.72, Math.min(1.3, W / 176, H / 262)) * (s.font ?? 1);
  const pad = Math.round(10 * Math.min(1, k));
  const inner = W - 2 * pad;
  const skyH = Math.round(Math.min(inner * 0.5, H * 0.36));
  const rowFs = Math.round(Math.min(13 * k, (H - 2 * pad - skyH - 6) / 6 / LINE_EM - 1));
  const d = s.azkarDay;
  const sw = Math.round(18 * Math.min(1.2, k));
  const sh = Math.round((sw * 134) / 120);
  return (
    <FlexWidget clickAction="OPEN_APP" clickActionData={{ refreshAt: prayerRefreshAt(s) }} style={{ ...card(pad), flexDirection: 'column', justifyContent: 'space-between' }}>
      <OverlapWidget style={{ width: inner, height: skyH }}>
        <Sky s={s} width={inner} height={skyH} k={Math.min(k, 1)} />
        <FlexWidget style={{ width: inner, flexDirection: 'row', justifyContent: rtlOf(s) ? 'flex-end' : 'flex-start' }}>
          <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: azkarUri(d.show.kind) }} accessibilityLabel={PRAYER_WIDGET_TEXT[s.lang].openAzkar(PRAYER_WIDGET_TEXT[s.lang].session[d.show.kind], azkarValue(s, d.show))}>
            <SvgWidget svg={shieldSvg(d.percent, sw, 'dark', '')} style={{ width: sw, height: sh }} />
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
      {s.locationSet ? <TimesList s={s} width={inner} rowFs={Math.max(9, rowFs)} gap={3} top={4} /> : <SetPlace s={s} k={Math.min(k, 1)} width={inner} />}
    </FlexWidget>
  );
}
