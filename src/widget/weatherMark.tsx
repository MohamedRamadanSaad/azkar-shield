/**
 * The weather behind a widget's content (art/weatherMark): the card's background moves to a frame
 * under the content, with the faint picture drawn on it; the content (its words, chips and taps) is
 * drawn over both, as it was.
 */
import React, { type ReactElement } from 'react';
import { OverlapWidget, SvgWidget } from 'react-native-android-widget';
import type { Snapshot } from '../domain/snapshot';
import { MARK_STYLE, markInk, weatherMarkSvg, type MarkStyle } from '../art/weatherMark';
import type { WidgetSize } from './ShieldWidgets';
import { isRtl } from '../domain/types';

type Style = Record<string, unknown>;
const BACKGROUND = ['backgroundColor', 'backgroundGradient'] as const;

/** The element a widget function draws (its root card), for an element of that function. */
export function rootOf(el: ReactElement): ReactElement {
  let e = el;
  // The widgets are plain functions of their props (no hooks): their root is what they return. The
  // library's own elements (FlexWidget…, each with a `__name__`) are the root.
  const ours = (x: ReactElement) => typeof x.type === 'function' && !(x.type as { __name__?: string }).__name__;
  for (let i = 0; i < 4 && ours(e); i += 1) e = (e.type as (p: unknown) => ReactElement)(e.props);
  return e;
}

/**
 * `el` with the weather behind it, when the snapshot has a picture for it (`wxMark`) and the card
 * has a background to draw it on; `design` is the size the widget draws without one from the launcher.
 */
export function withWeatherMark(el: ReactElement, s: Snapshot, size: WidgetSize | undefined, design: { width: number; height: number }, style: MarkStyle = MARK_STYLE): ReactElement {
  const kind = s.wxMark;
  if (!kind) return el;
  const root = rootOf(el);
  const props = root.props as { style?: Style; clickAction?: string; clickActionData?: Record<string, unknown> };
  const st = props.style ?? {};
  if (!BACKGROUND.some((k) => st[k] !== undefined)) return el;
  const W = Math.round(size && size.width > 0 ? size.width : design.width);
  const H = Math.round(size && size.height > 0 ? size.height : design.height);
  const radius = typeof st.borderRadius === 'number' ? st.borderRadius : 24;
  const light = s.look ? s.look.id === 'base-light' : s.theme === 'light';
  const text = s.look?.text ?? (light ? '#1B1F27' : '#FFFFFF');
  const svg = weatherMarkSvg(kind, W, H, radius, isRtl(s.lang), markInk(light, text, style), style, !!s.wxNight, !!s.wxDim, s.sky.moonPhase);
  const back: Style = { width: 'match_parent', height: 'match_parent', borderRadius: radius };
  for (const k of BACKGROUND) if (st[k] !== undefined) back[k] = st[k];
  const front: Style = { ...st };
  for (const k of BACKGROUND) delete front[k];
  return (
    <OverlapWidget clickAction={props.clickAction as 'OPEN_APP'} clickActionData={props.clickActionData} style={back as never}>
      <SvgWidget svg={svg} style={{ width: W, height: H }} />
      {React.cloneElement(root as ReactElement<{ style?: Style }>, { style: front })}
    </OverlapWidget>
  );
}
