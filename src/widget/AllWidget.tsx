/**
 * «الكل في واحد» (Mohamed, 28 Dec, board «ويدجت واحد فيه أكثر من بطاقة», ب): the times, the wird and the
 * day's azkar in one widget of 4×2, one card at a time, with an arrow up, an arrow down and small dots
 * between them. The first two are the widgets that stand alone (they stay as they are), drawn into the
 * room beside the arrows; the third is drawn here.
 *
 * All the cards go to the launcher together and it turns them itself, so a tap is instant and the app is
 * not started for it (patches/react-native-android-widget, RNWidgetCards: "CARDS", "TURN_CARD").
 */
import React, { type ReactElement } from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { AzkarDayLine } from '../domain/azkarDay';
import type { Snapshot } from '../domain/snapshot';
import { isRtl } from '../domain/types';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import type { MarkStyle } from '../art/weatherMark';
import { azkarUri, azkarValue, PrayerWide } from './PrayerWidgets';
import { boldEms, card, DatesLines, datesFit, datesH, fitSize, LINE_EM, paletteOf, TimesWidget, WirdWidget, type WidgetSize } from './ShieldWidgets';
import { shieldSvg } from './svg';
import { rootOf, withWeatherMark } from './weatherMark';

const FONT = 'IBMPlexSansArabicBold';
const DESIGN = { width: 368, height: 183 };
/** The times widget needs this width; beside the arrows of a narrower one the «الصلاة القادمة» card stands in. */
const TIMES_MIN = 250;
const EDGE = 8;

const line = (size: number) => Math.ceil(size * LINE_EM);

/** The arrows' column, and the room it leaves the card. */
export function allRoom(size?: WidgetSize) {
  const W = size && size.width > 0 ? size.width : DESIGN.width;
  const H = size && size.height > 0 ? size.height : DESIGN.height;
  const rail = W < 300 ? 32 : Math.min(46, Math.round(36 * Math.max(1, W / DESIGN.width)));
  return { W, H, rail, inner: { width: W - rail - EDGE, height: H } };
}

const arrow = (up: boolean, color: string, px: number) =>
  `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** The two arrows, each the whole half of the column over or under the dots, and the dots between them. */
function Rail({ s, at, count, width, height }: { s: Snapshot; at: number; count: number; width: number; height: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const C = paletteOf(s);
  const button = (by: 1 | -1) => (
    <FlexWidget
      key={by}
      clickAction="TURN_CARD"
      clickActionData={{ by, count }}
      accessibilityLabel={by < 0 ? T.prevCard : T.nextCard}
      style={{ width, flex: 1, borderRadius: 12, backgroundColor: C.panel, alignItems: 'center', justifyContent: 'center' }}
    >
      <SvgWidget svg={arrow(by < 0, C.countdown, 18)} style={{ width: 18, height: 18 }} />
    </FlexWidget>
  );
  return (
    <FlexWidget style={{ width, height: height - 2 * EDGE, flexDirection: 'column', alignItems: 'center' }}>
      {button(-1)}
      <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', paddingVertical: 5 }}>
        {Array.from({ length: count }, (_, i) => (
          <FlexWidget key={i} style={{ width: 4, height: i === at ? 10 : 4, borderRadius: 2, marginTop: i ? 3 : 0, backgroundColor: i === at ? C.accent : C.muted }} />
        ))}
      </FlexWidget>
      {button(1)}
    </FlexWidget>
  );
}

/** The day's azkar: the open session's shield, and the morning and the evening, each opening its own. */
export function AzkarCard({ snapshot: s, size }: { snapshot: Snapshot; size: { width: number; height: number } }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const C = paletteOf(s);
  const rtl = isRtl(s.lang);
  const ordered = (items: ReactElement[]) => (rtl ? [...items].reverse() : items);
  const { width: W, height: H } = size;
  const font = s.font ?? 1;
  const padH = 14;
  const iw = W - 2 * padH;
  const chipW = Math.floor((iw - 8) / 2);
  const date = s.show?.date !== false;
  // How far the open session has got, in place of «حان وقتها» once it is begun.
  const valueOf = (l: AzkarDayLine) => (l.kind === s.session.kind && l.state !== 'read' && s.summary.percent > 0 ? s.count : azkarValue(s, l));
  const plan = (k: number, t: number) => {
    const shieldH = Math.round(56 * k);
    const shieldW = Math.round((shieldH * 120) / 134);
    const col = iw - shieldW - 12;
    const dates = datesFit(s, col, Math.round(13 * t));
    const titleFs = fitSize(T.azkarToday, col, Math.round(18 * t));
    const lines = [s.azkarDay.m, s.azkarDay.e];
    const fit = (texts: string[], cap: number) => Math.max(9, Math.min(cap, ...texts.map((x) => Math.floor((chipW - 12) / boldEms(x)))));
    const nameFs = fit(lines.map((l) => T.session[l.kind]), Math.round(14 * t));
    const valueFs = fit(lines.map(valueOf), Math.round(16 * t));
    const padV = Math.round(5 * k);
    const chipH = line(nameFs) + line(valueFs) + 2 * padV;
    const top = Math.max(shieldH, (date ? datesH(dates) : 0) + line(titleFs));
    return { shieldH, shieldW, dates, titleFs, lines, nameFs, valueFs, chipH, top, total: top + chipH + Math.round(22 * k) };
  };
  let k = 1.8;
  while (k > 0.6 && plan(k, k * font).total > H) k -= 0.02;
  let p = plan(k, k * font);
  // Larger widget text on a low widget: the letters give way until the whole fits.
  for (let t = k * font; p.total > H && t > 0.5; t -= 0.03) p = plan(k, t);
  const gap = Math.round(8 * k);
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: azkarUri(s.session.kind), refreshAt: s.refreshAtMs + 1500 }}
      accessibilityLabel={`${T.azkarToday} ${s.percentLabel}`}
      style={{ ...card(s), flexDirection: 'column', justifyContent: 'center', alignItems: 'center', paddingHorizontal: padH }}
    >
      <FlexWidget style={{ width: iw, height: p.top, flexDirection: 'row', alignItems: 'center', justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
        {ordered([
          <SvgWidget key="s" svg={shieldSvg(s.summary.percent, p.shieldW, s.theme, s.percentLabel)} style={{ width: p.shieldW, height: p.shieldH }} />,
          <FlexWidget key="g" style={{ width: 12 }} />,
          <FlexWidget key="c" style={{ flexDirection: 'column', alignItems: rtl ? 'flex-end' : 'flex-start' }}>
            {date ? <DatesLines d={p.dates} color={C.accent} align={rtl ? 'flex-end' : 'flex-start'} /> : <FlexWidget style={{ height: 1 }} />}
            <TextWidget allowFontScaling={false} text={T.azkarToday} maxLines={1} style={{ fontSize: p.titleFs, color: C.text, fontFamily: FONT, fontWeight: 'bold' }} />
          </FlexWidget>,
        ])}
      </FlexWidget>
      <FlexWidget style={{ width: iw, marginTop: gap, flexDirection: 'row', justifyContent: 'space-between' }}>
        {ordered(
          p.lines.map((l) => {
            const value = valueOf(l);
            const open = l.kind === s.session.kind && l.state !== 'read';
            return (
              <FlexWidget
                key={l.kind}
                clickAction="OPEN_URI"
                clickActionData={{ uri: azkarUri(l.kind) }}
                accessibilityLabel={T.openAzkar(T.session[l.kind], value)}
                style={{ width: chipW, height: p.chipH, borderRadius: 14, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: open ? C.pill : C.panel }}
              >
                <TextWidget allowFontScaling={false} text={T.session[l.kind]} maxLines={1} style={{ fontSize: p.nameFs, color: open ? C.pillText : C.muted, fontFamily: FONT, fontWeight: 'bold' }} />
                <TextWidget allowFontScaling={false} text={value} maxLines={1} style={{ fontSize: p.valueFs, color: open ? C.pillText : C.text, fontFamily: FONT, fontWeight: 'bold' }} />
              </FlexWidget>
            );
          }),
        )}
      </FlexWidget>
    </FlexWidget>
  );
}

type Style = Record<string, unknown>;

/** One card whole: the widget's ground, the card in its room, and the arrows at the end of the reading. */
function Page({ s, at, count, size, children }: { s: Snapshot; at: number; count: number; size?: WidgetSize; children: ReactElement }) {
  const { H, rail, inner } = allRoom(size);
  const root = rootOf(children) as ReactElement<{ style?: Style }>;
  // The card stands on the widget's own ground: its background and frame are not drawn twice.
  const { backgroundColor: _c, backgroundGradient: _g, borderColor: _b, borderWidth: _w, ...style } = root.props.style ?? {};
  const parts = [
    React.cloneElement(root, { key: 'card', style: { ...style, width: inner.width, height: 'match_parent' } }),
    <Rail key="rail" s={s} at={at} count={count} width={rail} height={H} />,
    <FlexWidget key="edge" style={{ width: EDGE, height: 1 }} />,
  ];
  return <FlexWidget style={{ ...card(s), flexDirection: 'row', alignItems: 'center' }}>{isRtl(s.lang) ? parts.reverse() : parts}</FlexWidget>;
}

export function AllWidget({ snapshot: s, size, markStyle }: { snapshot: Snapshot; size?: WidgetSize; markStyle?: MarkStyle }) {
  const { inner } = allRoom(size);
  const cards = [
    // Every card's shield says the same: how far the open session has got.
    inner.width >= TIMES_MIN ? <TimesWidget snapshot={s} size={inner} /> : <PrayerWide snapshot={{ ...s, azkarDay: { ...s.azkarDay, percent: s.summary.percent } }} size={inner} />,
    <WirdWidget snapshot={s} size={inner} />,
    // The azkar left out of the widgets in Settings are left out here too.
    ...(s.show?.azkar === false ? [] : [<AzkarCard snapshot={s} size={inner} />]),
  ];
  return (
    <FlexWidget clickAction="CARDS" style={{ width: 'match_parent', height: 'match_parent' }}>
      {cards.map((el, i) => {
        const page = <Page s={s} at={i} count={cards.length} size={size}>{el}</Page>;
        return React.cloneElement(withWeatherMark(page, s, size, DESIGN, markStyle), { key: i });
      })}
    </FlexWidget>
  );
}
