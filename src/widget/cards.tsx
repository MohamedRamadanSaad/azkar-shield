/**
 * Several cards in one widget, one at a time, with an arrow up, an arrow down and small dots between them
 * (Mohamed, 28 Dec; the arrows bare and slim since 29 Dec: «شيل السهم اللي في مربع كبير ده»).
 *
 * All the cards go to the launcher together and it turns them itself, so a tap is instant and the app is
 * not started for it (patches/react-native-android-widget, RNWidgetCards: "CARDS", "TURN_CARD").
 */
import React, { type ReactElement } from 'react';
import { FlexWidget, SvgWidget } from 'react-native-android-widget';
import type { MarkStyle } from '../art/weatherMark';
import type { Snapshot } from '../domain/snapshot';
import { isRtl } from '../domain/types';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import { card, paletteOf, type WidgetSize } from './ShieldWidgets';
import { rootOf, withWeatherMark } from './weatherMark';

const DESIGN = { width: 368, height: 183 };
/** The arrows' column: as wide as a finger needs beside the edge, and no wider. */
export const RAIL = 28;
/** The image provider names a card's picture with one digit. */
export const MAX_CARDS = 10;

export const sizeOf = (size?: WidgetSize) => ({ width: size && size.width > 0 ? size.width : DESIGN.width, height: size && size.height > 0 ? size.height : DESIGN.height });
/** The room beside the arrows. */
export const besideRail = (size?: WidgetSize) => ({ width: sizeOf(size).width - RAIL, height: sizeOf(size).height });

const arrow = (up: boolean, color: string) =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** The two arrows, each pressed on the whole half of the column over or under the dots. */
function Rail({ s, at, count, height }: { s: Snapshot; at: number; count: number; height: number }) {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const C = paletteOf(s);
  const button = (by: 1 | -1) => (
    <FlexWidget
      key={by}
      clickAction="TURN_CARD"
      clickActionData={{ by, count }}
      accessibilityLabel={by < 0 ? T.prevCard : T.nextCard}
      style={{ width: RAIL, flex: 1, alignItems: 'center', justifyContent: by < 0 ? 'flex-end' : 'flex-start' }}
    >
      <SvgWidget svg={arrow(by < 0, C.countdown)} style={{ width: 16, height: 16 }} />
    </FlexWidget>
  );
  return (
    <FlexWidget style={{ width: RAIL, height, flexDirection: 'column', alignItems: 'center' }}>
      {button(-1)}
      <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', paddingVertical: 5 }}>
        {Array.from({ length: count }, (_, i) => (
          <FlexWidget key={i} style={{ width: 5, height: 5, borderRadius: 3, marginTop: i ? 4 : 0, backgroundColor: i === at ? C.accent : C.panel }} />
        ))}
      </FlexWidget>
      {button(1)}
    </FlexWidget>
  );
}

type Style = Record<string, unknown>;

/** One card whole: the widget's ground, the card in its room, and the arrows at the end of the reading. */
function Page({ s, at, count, size, children }: { s: Snapshot; at: number; count: number; size?: WidgetSize; children: ReactElement }) {
  const inner = besideRail(size);
  const root = rootOf(children) as ReactElement<{ style?: Style }>;
  // The card stands on the widget's own ground: its background and frame are not drawn twice.
  const { backgroundColor: _c, backgroundGradient: _g, borderColor: _b, borderWidth: _w, ...style } = root.props.style ?? {};
  const parts = [React.cloneElement(root, { key: 'card', style: { ...style, width: inner.width, height: 'match_parent' } }), <Rail key="rail" s={s} at={at} count={count} height={inner.height} />];
  return <FlexWidget style={{ ...card(s), flexDirection: 'row', alignItems: 'center' }}>{isRtl(s.lang) ? parts.reverse() : parts}</FlexWidget>;
}

/** The cards, each drawn for `besideRail(size)`; a single one is drawn for the whole widget and has no arrows. */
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
