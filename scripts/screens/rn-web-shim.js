/**
 * react-native for the screens gallery: react-native-web, with Text marking
 * the texts that use adjustsFontSizeToFit (react-native-web ignores it):
 * data-fit-min holds minimumFontScale. The audit then shrinks each one the way
 * Android does, measuring once the page has settled, so previews and checks
 * see what the phone draws.
 */
import { createElement, forwardRef } from 'react';
import { Animated as WebAnimated, Text as WebText } from 'react-native-web';

export * from 'react-native-web';

export const Text = forwardRef(function Text(props, ref) {
  const { adjustsFontSizeToFit, minimumFontScale = 0.5, dataSet } = props;
  return createElement(WebText, adjustsFontSizeToFit ? { ...props, ref, dataSet: { ...dataSet, fitMin: String(minimumFontScale) } } : { ...props, ref });
});

/** Animated.Text marked the same way. */
export const Animated = Object.assign(Object.create(WebAnimated), { Text: WebAnimated.createAnimatedComponent(Text) });
