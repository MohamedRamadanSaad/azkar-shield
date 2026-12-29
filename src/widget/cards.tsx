/**
 * Several cards in one widget, one at a time, with two small arrows and dots seen through over the top margin
 * (Mohamed, 28 and 29 Dec): each card has the whole widget, as it has alone.
 *
 * All the cards go to the launcher together and it turns them itself, so a tap is instant and the app is
 * not started for it (patches/react-native-android-widget, RNWidgetCards: "CARDS", "TURN_CARD").
 */
import React, { type ReactElement } from 'react';
import { FlexWidget, OverlapWidget, SvgWidget } from 'react-native-android-widget';
import type { MarkStyle } from '../art/weatherMark';
import type { Snapshot } from '../domain/snapshot';
import { isRtl } from '../domain/types';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import { card, paletteOf, type WidgetSize } from './ShieldWidgets';
import { rootOf, withWeatherMark } from './weatherMark';

const DESIGN = { width: 368, height: 183 };
/** The image provider names a card's picture with one digit. */
export const MAX_CARDS = 10;

export const sizeOf = (size?: WidgetSize) => ({ width: size && size.width > 0 ? size.width : DESIGN.width, height: size && size.height > 0 ? size.height : DESIGN.height });
const chevron = (left: boolean, color: string) =>
  `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${left ? 'M15 4l-7 8 7 8' : 'M9 4l7 8-7 8'}" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/></svg>`;

/**
 * The switch, seen through, over the card's top margin (Mohamed, 29 Dec: «مش عايز المساحة تتأثر بأي حال»): two small
 * arrows with the dots between them. What is pressed is larger than what is seen, half of the top's middle for each.
 */
function Switch({ s, at, count, width, height }: { s: Snapshot; at: number; count: number; width: number; height: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const C = paletteOf(s);
  const rtl = isRtl(s.lang);
  const low = height < 150;
  const [icon, dot, gap, top] = low ? [8, 3, 3, 1] : [11, 4, 4, 2];
  const dotsW = count * dot + (count - 1) * gap;
  const half = Math.min(Math.round(width * 0.3), 96);
  const inner = Math.round(dotsW / 2) + 8;
  const side = (left: boolean) => {
    const by = left === rtl ? 1 : -1;
    return (
      <FlexWidget
        key={left ? 'left' : 'right'}
        clickAction="TURN_CARD"
        clickActionData={{ by, count }}
        accessibilityLabel={by < 0 ? T.prevCard : T.nextCard}
        style={{ width: half, height: low ? 28 : 36, paddingTop: top, flexDirection: 'row', justifyContent: left ? 'flex-end' : 'flex-start', ...(left ? { paddingRight: inner } : { paddingLeft: inner }) }}
      >
        <SvgWidget svg={chevron(left, C.text)} style={{ width: icon, height: icon }} />
      </FlexWidget>
    );
  };
  const dots = Array.from({ length: count }, (_, i) => (
    <FlexWidget key={i} style={{ width: dot, height: dot, borderRadius: 3, backgroundColor: i === at ? C.accent : C.muted }} />
  ));
  // Laid from left to right, the reading's order kept.
  const spaced = (rtl ? dots.reverse() : dots).flatMap((d, i) => (i ? [<FlexWidget key={`g${i}`} style={{ width: gap, height: dot }} />, d] : [d]));
  return (
    <OverlapWidget style={{ width, height: low ? 28 : 36 }}>
      <FlexWidget style={{ width, height: top + icon, paddingTop: top, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>{spaced}</FlexWidget>
      <FlexWidget style={{ width, flexDirection: 'row', justifyContent: 'center' }}>
        {side(true)}
        {side(false)}
      </FlexWidget>
    </OverlapWidget>
  );
}

type Style = Record<string, unknown>;

/** One card as it is alone, and the switch over it. */
function Page({ s, at, count, size, children }: { s: Snapshot; at: number; count: number; size?: WidgetSize; children: ReactElement }) {
  const { width, height } = sizeOf(size);
  const root = rootOf(children) as ReactElement<{ style?: Style }>;
  // The card stands on the widget's own ground: its background and frame are not drawn twice.
  const { backgroundColor: _c, backgroundGradient: _g, borderColor: _b, borderWidth: _w, ...style } = root.props.style ?? {};
  return (
    <OverlapWidget style={card(s) as never}>
      {React.cloneElement(root, { key: 'card', style: { ...style, width, height } })}
      <Switch s={s} at={at} count={count} width={width} height={height} />
    </OverlapWidget>
  );
}

/** The cards, each drawn for the whole widget; a single one has no switch. */
export function CardStack({ snapshot: s, size, markStyle, cards }: { snapshot: Snapshot; size?: WidgetSize; markStyle?: MarkStyle; cards: readonly ReactElement[] }) {
  return (
    <FlexWidget clickAction="CARDS" style={{ width: 'match_parent', height: 'match_parent' }}>
      {cards.map((el, i) => {
        const page = cards.length > 1 ? <Page s={s} at={i} count={cards.length} size={size}>{el}</Page> : el;
        return React.cloneElement(withWeatherMark(rootOf(page), s, size, DESIGN, markStyle), { key: i });
      })}
    </FlexWidget>
  );
}
