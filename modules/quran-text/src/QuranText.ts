/**
 * «رسم أصلي مطابق للمصحف»: the native word view (Android only). Absent on iOS, on the web and in
 * tests, where `QuranWordNative` is null and the words are drawn by React Native's Text as before.
 */
import type { ComponentType } from 'react';
import { Platform, type ViewProps } from 'react-native';
import { requireNativeView, requireOptionalNativeModule } from 'expo';

export interface QuranWordNativeProps extends ViewProps {
  /** The word as its Text holds it (the no-break spaces of the mark room included). */
  readonly text: string;
  readonly fontFamily: string;
  /** In dp, never scaled by the system font size (the Text has allowFontScaling={false}). */
  readonly fontSize: number;
  readonly bold: boolean;
  /** Where the ayah number of a bold word begins (drawn in the regular weight), or -1. */
  readonly regularFrom: number;
  /**
   * The ayah number: from its sign (U+06DD) to after the no-break space of its extra room, drawn larger
   * with bold digits; both -1 for none.
   */
  readonly numberFrom: number;
  readonly numberTo: number;
  /** The ink, as processColor gives it. */
  readonly color: number;
  /** The tajweed runs over `text`, flattened: start, end, start, end… (UTF-16 indexes). Each glyph takes its letter's run. */
  readonly runs: readonly number[];
  /** The colour of each run, as processColor gives it. */
  readonly runColors: readonly number[];
}

const present = Platform.OS === 'android' && !!requireOptionalNativeModule('QuranText');

export const QuranWordNative: ComponentType<QuranWordNativeProps> | null = present ? requireNativeView<QuranWordNativeProps>('QuranText') : null;
