/**
 * react-native for the screens gallery: react-native-web, with Text marking
 * the texts that use adjustsFontSizeToFit (react-native-web ignores it):
 * data-fit-min holds minimumFontScale. The audit then shrinks each one the way
 * Android does, measuring once the page has settled, so previews and checks
 * see what the phone draws.
 */
import { createElement, forwardRef } from 'react';
import { Animated as WebAnimated, PixelRatio as WebPixelRatio, StyleSheet, Text as WebText, TextInput as WebTextInput, useWindowDimensions as webDimensions } from 'react-native-web';

export * from 'react-native-web';

/**
 * The phone's font-size setting, from an «fsNNN» flag in the hash (fs130 = 130%). Android scales
 * every Text's fontSize and lineHeight by it unless the Text sets allowFontScaling={false} (and
 * caps it at maxFontSizeMultiplier); react-native-web ignores it, so the shim does it here.
 */
const FONT_SCALE = (() => {
  const m = typeof window !== 'undefined' && window.location.hash.match(/(?:^|-)fs(\d+)(?:-|$)/);
  return m ? Number(m[1]) / 100 : 1;
})();

const scaled = (props) => {
  if (FONT_SCALE === 1 || props.allowFontScaling === false) return props;
  const flat = StyleSheet.flatten(props.style) || {};
  const cap = props.maxFontSizeMultiplier > 0 ? props.maxFontSizeMultiplier : Infinity;
  const k = Math.min(FONT_SCALE, cap);
  const extra = { fontSize: (flat.fontSize ?? 14) * k };
  if (typeof flat.lineHeight === 'number') extra.lineHeight = flat.lineHeight * k;
  return { ...props, style: [props.style, extra] };
};

export const Text = forwardRef(function Text(props, ref) {
  const { adjustsFontSizeToFit, minimumFontScale = 0.5, dataSet } = props;
  const p = scaled(props);
  return createElement(WebText, adjustsFontSizeToFit ? { ...p, ref, dataSet: { ...dataSet, fitMin: String(minimumFontScale) } } : { ...p, ref });
});

export const TextInput = forwardRef(function TextInput(props, ref) {
  return createElement(WebTextInput, { ...scaled(props), ref });
});

export function useWindowDimensions() {
  return { ...webDimensions(), fontScale: FONT_SCALE };
}

export const PixelRatio = Object.assign(Object.create(WebPixelRatio), { getFontScale: () => FONT_SCALE });

/** Animated.Text marked the same way. */
export const Animated = Object.assign(Object.create(WebAnimated), { Text: WebAnimated.createAnimatedComponent(Text) });

/** The phone's back button, which the web has none of: perf.py presses it with window.__back(). Last in, first asked, as Android. */
const backs = [];
export const BackHandler = {
  exitApp: () => undefined,
  addEventListener: (_, run) => {
    backs.push(run);
    return { remove: () => void (backs.includes(run) && backs.splice(backs.lastIndexOf(run), 1)) };
  },
};
if (typeof window !== 'undefined') window.__back = () => [...backs].reverse().some((run) => run() === true);
