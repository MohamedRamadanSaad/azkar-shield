/**
 * The drawn parts of the green mushaf (an original design in the spirit of the
 * green Haram mushaf, not a copy of any printed mushaf's ornament): the dotted
 * green band with gold rosettes at the corners, the sura header cartouche and
 * the page number with its book glyph that says whether the page is a right
 * or a left page.
 *
 * The plain look («بلا إطار»): no frame, the text as wide as the screen on cream paper (true
 * black at night), the sura name in a brown and beige cartouche, and the page number with
 * the hizb quarter and the side in one pill under the page. Its colours keep the same roles
 * (green is its brown accent), so every control drawn with a MushafColors follows the look.
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';
import type { MushafLook, MushafPaper } from '../../domain/quranSettings';
import type { NumberColors } from '../../domain/ayahNumber';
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
  /** The ayah opened from a search or a chosen juz, hizb or quarter, so the eye finds it. */
  readonly found: string;
  readonly card: string;
  readonly onGreen: string;
  readonly shade: string;
  /** The ayah numbers' colours when chosen («رقم الآية»); none: the page's ink. */
  readonly number?: NumberColors;
}

export const MUSHAF_DAY: MushafColors = {
  bg: '#EEF3EA', page: '#FBF7E9', panel: '#F4F8EE', green: '#1E6B45', deep: '#134B30', gold: '#C2A04E',
  ink: '#1A1A17', muted: '#5B6B5F', line: '#D9E3D2', chip: '#E2ECDD', hl: '#D3E7CF', play: '#F6E3A8',
  mark: '#EEF4E6', found: '#C9E6BD', card: '#FFFFFF', onGreen: '#FFFFFF', shade: 'rgba(19,75,48,0.12)',
};
export const MUSHAF_NIGHT: MushafColors = {
  bg: '#0B120E', page: '#111915', panel: '#14201A', green: '#3FAE7A', deep: '#2B8A5E', gold: '#B89A55',
  ink: '#ECE6D2', muted: '#9DB0A5', line: '#25352C', chip: '#1A2A22', hl: '#1F3D2E', play: '#4A3E1C',
  mark: '#18261F', found: '#24482F', card: '#16221C', onGreen: '#0B120E', shade: 'rgba(0,0,0,0.40)',
};

export const MUSHAF_PLAIN_DAY: MushafColors = {
  bg: '#FBF6EA', page: '#FBF6EA', panel: '#F3EAD7', green: '#8A5A22', deep: '#6B4416', gold: '#B8935A',
  ink: '#1A1712', muted: '#6F604B', line: '#E8DCC4', chip: '#F1E6D2', hl: '#EBDDBF', play: '#F6E3A8',
  mark: '#F3EBDA', found: '#D5E8C8', card: '#FFFDF7', onGreen: '#FFFFFF', shade: 'rgba(107,68,22,0.12)',
};
export const MUSHAF_PLAIN_NIGHT: MushafColors = {
  bg: '#000000', page: '#000000', panel: '#16140F', green: '#D2A764', deep: '#B88B48', gold: '#A8854E',
  ink: '#ECE4D2', muted: '#A39883', line: '#2A2620', chip: '#1E1B16', hl: '#3A3122', play: '#4A3E1C',
  mark: '#1A1712', found: '#24402B', card: '#16140F', onGreen: '#000000', shade: 'rgba(0,0,0,0.40)',
};

// مصحف المدينة: the blue edition, ivory paper, a deep blue frame and gold details.
export const MUSHAF_BLUE_DAY: MushafColors = {
  ...MUSHAF_DAY, bg: '#E9EFF3', page: '#FBF8EE', panel: '#EEF3F6', green: '#1F4F7A', deep: '#153858', gold: '#C2A04E',
  muted: '#54657A', line: '#D3DEE8', chip: '#DDE7EF', hl: '#D2E3EF', mark: '#EAF1F6', found: '#C9E6BD', shade: 'rgba(21,56,88,0.12)',
};
export const MUSHAF_BLUE_NIGHT: MushafColors = {
  ...MUSHAF_NIGHT, bg: '#0A1016', page: '#10171E', panel: '#131D26', green: '#5B9BD5', deep: '#3F7CB4', gold: '#B89A55',
  muted: '#9AAEC2', line: '#22303D', chip: '#182532', hl: '#1D3346', mark: '#16222C', found: '#24482F', shade: 'rgba(0,0,0,0.40)',
};
// مصحف الأقصى: the red edition, a deep red frame with gold on warm paper.
export const MUSHAF_RED_DAY: MushafColors = {
  ...MUSHAF_DAY, bg: '#F3ECE8', page: '#FBF6EC', panel: '#F6EFEA', green: '#8E2B1E', deep: '#6A1F15', gold: '#C2A04E',
  muted: '#6C5A55', line: '#E6D8D2', chip: '#EFE0DA', hl: '#F0DAD3', mark: '#F5ECE8', found: '#C9E6BD', shade: 'rgba(106,31,21,0.12)',
};
export const MUSHAF_RED_NIGHT: MushafColors = {
  ...MUSHAF_NIGHT, bg: '#120C0B', page: '#191211', panel: '#1F1614', green: '#D1655A', deep: '#B04A3E', gold: '#B89A55',
  muted: '#B3A09B', line: '#352624', chip: '#2A1D1B', hl: '#3F2622', mark: '#241917', found: '#24482F', shade: 'rgba(0,0,0,0.40)',
};
// المصحف المصري: the Cairo editions, yellowed paper with brown and dark gold ornament.
export const MUSHAF_EGYPT_DAY: MushafColors = {
  ...MUSHAF_DAY, bg: '#EFE6D2', page: '#F8EFD6', panel: '#F3E9D3', green: '#7A4A1E', deep: '#5A3512', gold: '#A8791E',
  ink: '#1F170E', muted: '#6B5A42', line: '#E2D4B4', chip: '#EADDC0', hl: '#EBDAB3', mark: '#F1E6CC', found: '#D5E8C8', card: '#FFFBF0', shade: 'rgba(90,53,18,0.12)',
};
export const MUSHAF_EGYPT_NIGHT: MushafColors = {
  ...MUSHAF_NIGHT, bg: '#120F0A', page: '#1A1610', panel: '#1F1A12', green: '#D8A45A', deep: '#B9853F', gold: '#B08A3E',
  ink: '#EEE4CC', muted: '#AE9F82', line: '#342C1E', chip: '#272013', hl: '#3E321C', mark: '#241E14', found: '#24402B', card: '#1C1710', shade: 'rgba(0,0,0,0.40)',
};

/**
 * The four light papers (Mohamed, 20 Dec, set «أ»): the page and the cream around it (cards, chips,
 * lines, highlights) take the paper's tint; a framed look keeps its band, and the night its dark page.
 * White is the near-white with the faintest grey of 16 Dec. Yellow is each look's own paper exactly as it
 * was before the picker (Mohamed, 20 Dec: «اللون الأصفر الموجود ميروحش»); cream is a lighter yellow.
 */
type Paper = Pick<MushafColors, 'page' | 'card' | 'panel' | 'chip' | 'line' | 'muted' | 'hl' | 'mark'> & Partial<Pick<MushafColors, 'play' | 'found'>>;
export const PAPERS: Record<MushafPaper, Paper> = {
  white: { page: '#FAFAFA', card: '#FFFFFF', panel: '#EFEFEF', chip: '#ECECEC', line: '#E2E2E2', muted: '#6B6B6B', hl: '#E6E6E6', mark: '#F1F1F1' },
  cream: { page: '#FDFAF2', card: '#FFFEFA', panel: '#F7F1E3', chip: '#F4EDDC', line: '#ECE3CE', muted: '#6E6250', hl: '#F0E6CC', mark: '#F8F3E6' },
  /** Only for its swatch and the plain look: yellow leaves every look's own colours untouched. */
  yellow: { page: MUSHAF_PLAIN_DAY.page, card: MUSHAF_PLAIN_DAY.card, panel: MUSHAF_PLAIN_DAY.panel, chip: MUSHAF_PLAIN_DAY.chip, line: MUSHAF_PLAIN_DAY.line, muted: MUSHAF_PLAIN_DAY.muted, hl: MUSHAF_PLAIN_DAY.hl, mark: MUSHAF_PLAIN_DAY.mark },
  green: { page: '#EEF5EA', card: '#F8FCF6', panel: '#E3EEDD', chip: '#DDEAD6', line: '#D2E2CA', muted: '#566A58', hl: '#D8E8D0', mark: '#E7F1E2', found: '#B9DBA8' },
  blue: { page: '#EDF3F9', card: '#F8FBFE', panel: '#E1EAF3', chip: '#DAE5F0', line: '#CFDCEA', muted: '#55667A', hl: '#D5E3F0', mark: '#E6EEF6' },
};

/** The colours of a look, by day or night, on the chosen paper by day. */
export function mushafColors(look: MushafLook, night: boolean, paper: MushafPaper = 'yellow'): MushafColors {
  const c = lookColors(look, night);
  if (night || paper === 'yellow') return c;
  const p = PAPERS[paper];
  return { ...c, ...p, bg: look === 'plain' ? p.page : c.bg };
}

function lookColors(look: MushafLook, night: boolean): MushafColors {
  switch (look) {
    case 'plain':
      return night ? MUSHAF_PLAIN_NIGHT : MUSHAF_PLAIN_DAY;
    case 'blue':
      return night ? MUSHAF_BLUE_NIGHT : MUSHAF_BLUE_DAY;
    case 'red':
      return night ? MUSHAF_RED_NIGHT : MUSHAF_RED_DAY;
    case 'egypt':
      return night ? MUSHAF_EGYPT_NIGHT : MUSHAF_EGYPT_DAY;
    default:
      return night ? MUSHAF_NIGHT : MUSHAF_DAY;
  }
}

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

/** The frame around a page: dotted green band, gold rule and rosettes (no spine shade: Mohamed, 1 Dec). */
export function MushafFrame({ c, children, testID }: { page: number; c: MushafColors; children: ReactNode; testID?: string }) {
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

/**
 * What the sides of a sura's header say (Mohamed, 14 Dec): the number of its ayahs on the right,
 * where it was revealed on the left: «آياتها ٥٢» … «مكية». A custom of some printed mushafs (the
 * Madinah mushaf itself prints only the name); the place follows the Madinah mushaf's index.
 */
export interface SuraInfo {
  readonly ayas: string;
  readonly place: string;
}

function SideInfo({ text, color, size, testID }: { text: string; color: string; size: number; testID?: string }) {
  return (
    <Text testID={testID} allowFontScaling={false} numberOfLines={1} style={[styles.infoText, { color, fontSize: size }]}>
      {text}
    </Text>
  );
}

/** «سُورَةُ البَقَرَةِ» in a green cartouche with a rosette at each end, its ayahs and place at the sides. */
export function SuraHeader({ text, c, height, info, font }: { text: string; c: MushafColors; height: number; info?: SuraInfo; font?: string }) {
  const size = Math.min(12, Math.max(10, height * 0.26));
  return (
    <View style={[styles.header, { height: Math.max(30, height - 6), borderColor: c.gold, backgroundColor: c.green }]}>
      <Rosette size={Math.min(26, height - 10)} c={c} />
      {info ? <SideInfo text={info.ayas} color={c.onGreen} size={size} testID="sura-info-ayas" /> : null}
      <Text allowFontScaling={false} style={[styles.headerText, font ? { fontFamily: font } : null, { color: c.onGreen, fontSize: Math.min(22, height * 0.5) }]} numberOfLines={1}>
        {text}
      </Text>
      {info ? <SideInfo text={info.place} color={c.onGreen} size={size} testID="sura-info-place" /> : null}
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
      <Text allowFontScaling={false} style={[styles.numText, { color: c.green }]}>{number}</Text>
    </View>
  );
  // The book is drawn on the side it names (the row runs right to left).
  return (
    <View testID={testID} accessible accessibilityLabel={`${number}، ${side}`} style={styles.side}>
      {right ? book : num}
      {right ? num : book}
      <Text allowFontScaling={false} style={[styles.sideText, { color: c.muted }]}>{side}</Text>
    </View>
  );
}

/** One end of the plain cartouche: a small floral knot (flip draws the other end). */
function KnotEnd({ c, h, flip }: { c: MushafColors; h: number; flip?: boolean }) {
  const w = Math.round(h * 1.5);
  return (
    <Svg width={w} height={h} viewBox="0 0 36 24" style={flip ? styles.flip : undefined}>
      <Path d="M36 3 H14 C8 3 4 8 1 12 C4 16 8 21 14 21 H36" fill="none" stroke={c.green} strokeWidth={1.3} />
      <Circle cx={15} cy={12} r={4.6} fill="none" stroke={c.green} strokeWidth={1.2} />
      <Circle cx={15} cy={12} r={1.8} fill={c.gold} />
      <Path d="M20 12 C23 7 27 7 30 9 M20 12 C23 17 27 17 30 15 M10 12 C8 9 6 9 4 12 C6 15 8 15 10 12" fill="none" stroke={c.gold} strokeWidth={1.1} strokeLinecap="round" />
      <Circle cx={32} cy={12} r={1.6} fill={c.green} />
    </Svg>
  );
}

/** «سُورَةُ النَّبَإِ» in the plain look: a beige cartouche with a brown rule and a floral knot at each end. */
export function PlainSuraHeader({ text, c, height, info, font }: { text: string; c: MushafColors; height: number; info?: SuraInfo; font?: string }) {
  // The whole line but a hair: the Quran font's marks rise high, so the name gets the full height. The name
  // is not held to one line by numberOfLines: that hides its overflow, and the marks of «النَّبَإِ» and
  // «النَّازِعَاتِ» (pages 582 and 583) were cut by a pixel or two. Every name fits the pill's width.
  const h = Math.max(28, height - 2);
  const fs = Math.min(20, h * 0.46);
  const size = Math.min(12, Math.max(10, h * 0.28));
  return (
    <View style={[styles.plainHeader, { height: h, borderColor: c.green, backgroundColor: c.panel }]}>
      <KnotEnd c={c} h={Math.min(24, h - 8)} />
      {info ? <SideInfo text={info.ayas} color={c.green} size={size} testID="sura-info-ayas" /> : null}
      <View style={[styles.plainName, { alignSelf: 'stretch', marginVertical: 2, borderRadius: (h - 7) / 2, borderColor: c.gold, backgroundColor: c.page }]}>
        <Text allowFontScaling={false} style={[styles.headerText, font ? { fontFamily: font } : null, { color: c.ink, fontSize: fs, lineHeight: h - 7, includeFontPadding: false }]}>
          {text}
        </Text>
      </View>
      {info ? <SideInfo text={info.place} color={c.green} size={size} testID="sura-info-place" /> : null}
      <KnotEnd c={c} h={Math.min(24, h - 8)} flip />
    </View>
  );
}

/** Under a plain page: the page number, the hizb quarter and the side (right or left page) in one pill. */
export function PlainPageFoot({ c, number, quarter, side, testID }: { c: MushafColors; number: string; quarter: string; side: string; testID?: string }) {
  return (
    <View testID={testID} accessible accessibilityLabel={`${number}، ${quarter}، ${side}`} style={[styles.plainFoot, { backgroundColor: c.chip }]}>
      <Text allowFontScaling={false} style={[styles.plainNum, { color: c.green }]}>{number}</Text>
      <View style={[styles.plainSep, { backgroundColor: c.line }]} />
      <Text allowFontScaling={false} style={[styles.plainFootText, { color: c.ink }]} numberOfLines={1}>
        {quarter}
      </Text>
      <View style={[styles.plainSep, { backgroundColor: c.line }]} />
      <Text allowFontScaling={false} style={[styles.plainFootText, { color: c.muted }]}>{side}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { flex: 1, padding: 7, borderRadius: 6, overflow: 'visible' },
  inner: { flex: 1, borderWidth: 1.5, overflow: 'hidden' },
  corner: { position: 'absolute' },
  header: { alignSelf: 'stretch', borderWidth: 1.5, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, direction: 'rtl' },
  headerText: { fontFamily: FONTS.mushaf, textAlign: 'center', flexShrink: 1 },
  side: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, direction: 'rtl' },
  num: { minWidth: 38, height: 26, paddingHorizontal: 8, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 14 },
  sideText: { fontFamily: FONTS.semibold, fontSize: 11 },
  infoText: { fontFamily: FONTS.semibold, textAlign: 'center', flexShrink: 0, marginHorizontal: 2 },
  flip: { transform: [{ scaleX: -1 }] },
  plainHeader: { alignSelf: 'stretch', borderWidth: 1.4, borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, direction: 'rtl' },
  plainName: { flexShrink: 1, minWidth: '46%', borderWidth: 1, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  plainFoot: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 30, paddingHorizontal: 14, borderRadius: 15, direction: 'rtl', maxWidth: '92%' },
  plainNum: { fontFamily: FONTS.bold, fontSize: 15 },
  plainSep: { width: 1, height: 14 },
  plainFootText: { fontFamily: FONTS.semibold, fontSize: 12.5, flexShrink: 1 },
});
