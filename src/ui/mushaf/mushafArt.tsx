/**
 * The drawn parts of the green mushaf (an original design in the spirit of the
 * green Haram mushaf, not a copy of any printed mushaf's ornament): the dotted
 * green band with gold rosettes at the corners, the sura header cartouche and
 * the page number with its book glyph that says whether the page is a right
 * or a left page.
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';
import { FONTS } from '../theme';

export interface MushafColors {
  readonly bg: string;
  readonly page: string;
  readonly panel: string;
  readonly green: string;
  readonly deep: string;
  readonly gold: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly chip: string;
  /** The ayah the menu is open on. */
  readonly hl: string;
  /** The ayah being recited. */
  readonly play: string;
  /** Marked ayahs. */
  readonly mark: string;
  readonly card: string;
  readonly onGreen: string;
  readonly shade: string;
}

export const MUSHAF_DAY: MushafColors = {
  bg: '#EEF3EA', page: '#FBF7E9', panel: '#F4F8EE', green: '#1E6B45', deep: '#134B30', gold: '#C2A04E',
  ink: '#1A1A17', muted: '#5B6B5F', line: '#D9E3D2', chip: '#E2ECDD', hl: '#D3E7CF', play: '#F6E3A8',
  mark: '#EEF4E6', card: '#FFFFFF', onGreen: '#FFFFFF', shade: 'rgba(19,75,48,0.12)',
};
export const MUSHAF_NIGHT: MushafColors = {
  bg: '#0B120E', page: '#111915', panel: '#14201A', green: '#3FAE7A', deep: '#2B8A5E', gold: '#B89A55',
  ink: '#ECE6D2', muted: '#9DB0A5', line: '#25352C', chip: '#1A2A22', hl: '#1F3D2E', play: '#4A3E1C',
  mark: '#18261F', card: '#16221C', onGreen: '#0B120E', shade: 'rgba(0,0,0,0.40)',
};

/** Odd pages are right-hand pages in the mushaf (al-Fatiha on the right). */
export const isRightPage = (page: number) => page % 2 === 1;

export function Rosette({ size, c }: { size: number; c: MushafColors }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <G stroke={c.gold} strokeWidth={1.4}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <Ellipse key={a} cx={20} cy={11} rx={4.5} ry={9} rotation={a} origin="20, 20" fill={c.green} fillOpacity={0.9} />
        ))}
      </G>
      <Circle cx={20} cy={20} r={5} fill={c.gold} />
      <Circle cx={20} cy={20} r={2.2} fill={c.panel} />
    </Svg>
  );
}

/** The frame around a page: dotted green band, gold rule, rosettes, a soft shadow on the spine side. */
export function MushafFrame({ page, c, children, testID }: { page: number; c: MushafColors; children: ReactNode; testID?: string }) {
  const right = isRightPage(page);
  return (
    <View testID={testID} style={[styles.band, { backgroundColor: c.green }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern id="dots" width={9} height={9} patternUnits="userSpaceOnUse">
              <Circle cx={2.2} cy={2.2} r={1.1} fill={c.gold} />
              <Circle cx={6.7} cy={6.7} r={1.9} fill={c.deep} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#dots)" />
        </Svg>
      </View>
      <View style={[styles.inner, { borderColor: c.gold, backgroundColor: c.page }]}>
        {/* the spine: the inner edge of the page, left on a right page, right on a left page */}
        <View pointerEvents="none" style={[styles.spine, right ? { left: 0 } : { right: 0 }, { backgroundColor: c.shade }]} />
        {children}
      </View>
      {(['tl', 'tr', 'bl', 'br'] as const).map((k) => (
        <View key={k} pointerEvents="none" style={[styles.corner, k[0] === 't' ? { top: -8 } : { bottom: -8 }, k[1] === 'l' ? { left: -8 } : { right: -8 }]}>
          <Rosette size={20} c={c} />
        </View>
      ))}
    </View>
  );
}

/** «سُورَةُ البَقَرَةِ» in a green cartouche with a rosette at each end. */
export function SuraHeader({ text, c, height }: { text: string; c: MushafColors; height: number }) {
  return (
    <View style={[styles.header, { height: Math.max(30, height - 6), borderColor: c.gold, backgroundColor: c.green }]}>
      <Rosette size={Math.min(26, height - 10)} c={c} />
      <Text style={[styles.headerText, { color: c.onGreen, fontSize: Math.min(22, height * 0.5) }]} numberOfLines={1}>
        {text}
      </Text>
      <Rosette size={Math.min(26, height - 10)} c={c} />
    </View>
  );
}

/**
 * The page number and a small open book whose right or left leaf is filled, on
 * the side it names, with the word «يمين» or «يسار».
 */
export function PageSide({ page, c, number, side, testID }: { page: number; c: MushafColors; number: string; side: string; testID?: string }) {
  const right = isRightPage(page);
  const book = (
    <Svg width={30} height={22} viewBox="0 0 30 22">
      <Path d="M15 4 C11 2 6 2 2 3 V19 C6 18 11 18 15 20 Z" fill={right ? 'none' : c.green} stroke={c.green} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M15 4 C19 2 24 2 28 3 V19 C24 18 19 18 15 20 Z" fill={right ? c.green : 'none'} stroke={c.green} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  );
  const num = (
    <View style={[styles.num, { borderColor: c.gold, backgroundColor: c.panel }]}>
      <Text style={[styles.numText, { color: c.green }]}>{number}</Text>
    </View>
  );
  // The book is drawn on the side it names (the row runs right to left).
  return (
    <View testID={testID} accessible accessibilityLabel={`${number}، ${side}`} style={styles.side}>
      {right ? book : num}
      {right ? num : book}
      <Text style={[styles.sideText, { color: c.muted }]}>{side}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { flex: 1, padding: 7, borderRadius: 6, overflow: 'visible' },
  inner: { flex: 1, borderWidth: 1.5, overflow: 'hidden' },
  spine: { position: 'absolute', top: 0, bottom: 0, width: 26 },
  corner: { position: 'absolute' },
  header: { alignSelf: 'stretch', borderWidth: 1.5, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  headerText: { fontFamily: FONTS.mushaf, textAlign: 'center', flexShrink: 1 },
  side: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, direction: 'rtl' },
  num: { minWidth: 38, height: 26, paddingHorizontal: 8, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 14 },
  sideText: { fontFamily: FONTS.semibold, fontSize: 11 },
});
