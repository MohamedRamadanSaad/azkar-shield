/**
 * The pictures an article is shared on (Mohamed, 31 Dec: «عدة صور ثابتة بالهوية بتاعة التطبيق بيختار بينهم عشوائيًا»): six
 * grounds drawn once, the article's words written on whichever comes. Nothing is made anew for an article.
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ICONS } from '../components/Icon';
import { FONTS } from '../theme';
import { grid, raysPath, starsPath } from './covers';

const FIELD = starsPath(grid(4, 6, 100, 90, 30, 20), 20);
const star = (x: number, y: number, r: number) => starsPath([[x, y]], r);

interface Template {
  /** The words' colour, and the name's. */
  readonly ink: string;
  readonly brand: string;
  /** Where the words may stand: from the top, the sides and the bottom, in hundredths of the height and the width. */
  readonly box: readonly [number, number, number];
  /** The name's place above the picture's foot; higher where a frame passes there. */
  readonly foot?: number;
  readonly art: ReactNode;
}

export const TEMPLATES: readonly Template[] = [
  {
    ink: '#fff', brand: '#f0c65a', box: [13, 13, 19],
    art: (
      <>
        <Rect width={360} height={450} fill="#1c3763" />
        <Path d={FIELD} fill="none" stroke="#fff" strokeWidth={1.6} opacity={0.1} />
        <Rect x={22} y={22} width={316} height={356} rx={26} fill="#16305a" stroke="#f0c65a" strokeWidth={2.5} />
        <Rect x={31} y={31} width={298} height={338} rx={20} fill="none" stroke="#f0c65a" strokeWidth={1} opacity={0.6} />
        <Path d={star(180, 24, 13)} fill="none" stroke="#f0c65a" strokeWidth={2.5} strokeLinejoin="round" />
      </>
    ),
  },
  {
    ink: '#1c3763', brand: '#1c3763', box: [29, 20, 17],
    art: (
      <>
        <Rect width={360} height={450} fill="#efe6cf" />
        <Path d={FIELD} fill="none" stroke="#b08d3e" strokeWidth={1.6} opacity={0.16} />
        <Path d="M48 392V176C48 96 118 74 180 26c62 48 132 70 132 150v216Z" fill="#fffdf7" stroke="#b08d3e" strokeWidth={3} />
        <Path d="M60 392V180c0-70 62-92 120-137 58 45 120 67 120 137v212" fill="none" stroke="#b08d3e" strokeWidth={1.2} opacity={0.7} />
        <Path d="M180 43v38" stroke="#b08d3e" strokeWidth={2} />
        <Path d="M168 81h24l5 9v18l-9 10h-16l-9-10V90z" fill="#f0c65a" stroke="#b08d3e" strokeWidth={2} />
      </>
    ),
  },
  {
    ink: '#fff', brand: '#fff', box: [16, 11, 45],
    art: (
      <>
        <Rect width={360} height={450} fill="#0f5a43" />
        <Path d={FIELD} fill="none" stroke="#fff" strokeWidth={1.6} opacity={0.09} />
        <Path d="M322 48a22 22 0 1 1-24-30 18 18 0 0 0 24 30Z" fill="#f3e2b6" />
        <Path d="M0 450V352h34v-58l9-16 9 16v58h40c0-34 34-46 62-72 5-5 11-10 13-16 2 6 8 11 13 16 28 26 62 38 62 72h40v-58l9-16 9 16v58h60v98Z" fill="#0a4131" />
        <Path d="M167 264v-20" stroke="#f3e2b6" strokeWidth={3} />
      </>
    ),
  },
  {
    ink: '#fff', brand: '#fff', box: [8, 11, 37],
    art: (
      <>
        <Rect width={360} height={450} fill="#8a5414" />
        <Path d={raysPath(17, 185, 355, 120, 520, 180, 372)} stroke="#f0c65a" strokeWidth={9} opacity={0.2} />
        <Circle cx={180} cy={372} r={78} fill="#f0c65a" />
        <Path d="M0 366q90-30 180-4t180-4v92H0Z" fill="#5d360b" />
      </>
    ),
  },
  {
    ink: '#fff', brand: '#f3e2b6', box: [22, 12, 21],
    art: (
      <>
        <Rect width={360} height={450} fill="#33234c" />
        <Path d={FIELD} fill="none" stroke="#fff" strokeWidth={1.6} opacity={0.08} />
        <Path d="M206 82a40 40 0 1 1-44-58 33 33 0 0 0 44 58Z" fill="#f3e2b6" />
        <Path d={star(262, 46, 6) + star(92, 66, 5)} fill="none" stroke="#f3e2b6" strokeWidth={1.5} />
        <Path d="M0 398q80-40 170-18t190-14v84H0Z" fill="#241736" />
      </>
    ),
  },
  {
    ink: '#12324a', brand: '#fff', box: [9, 11, 25], foot: 26,
    art: (
      <>
        <Rect width={360} height={450} fill="#dcebf2" />
        <Path d={FIELD} fill="none" stroke="#2f7f9e" strokeWidth={1.6} opacity={0.13} />
        <Path d="M0 356q45-24 90 0t90 0 90 0 90 0v94H0Z" fill="#7fb9cf" />
        <Path d="M0 380q45-24 90 0t90 0 90 0 90 0v70H0Z" fill="#2f7f9e" />
        <Rect x={18} y={18} width={324} height={414} rx={22} fill="none" stroke="#fff" strokeWidth={2.5} />
      </>
    ),
  },
];

export const PICTURE_W = 1080;
export const PICTURE_H = 1350;

/** Sizes by how much is written, so that the longest title and line still stand inside the picture. */
export function sizesOf(title: string, line: string): { readonly title: number; readonly line: number } {
  const big = title.length <= 28 ? 30 : title.length <= 50 ? 26 : title.length <= 80 ? 22 : 18;
  return { title: big, line: line.length <= 70 ? 18 : line.length <= 110 ? 16 : 14 };
}

/** The picture itself, `width` wide. Its words never follow the phone's text size: it is a picture, the same for whoever gets it. */
export function LetterPicture({ k, title, line, brand, width }: { k: number; title: string; line: string; brand: string; width: number }) {
  const { art, ink, brand: tint, box, foot = 18 } = TEMPLATES[k];
  const u = width / 360;
  const size = sizesOf(title, line);
  return (
    <View testID={`letter-picture-${k}`} accessible accessibilityRole="image" accessibilityLabel={line ? `${title}، ${line}` : title} style={{ width, height: 450 * u, overflow: 'hidden', direction: 'rtl' }}>
      <Svg width={width} height={450 * u} viewBox="0 0 360 450" style={StyleSheet.absoluteFill}>{art}</Svg>
      <View style={[styles.words, { top: box[0] * 4.5 * u, bottom: box[2] * 4.5 * u, marginHorizontal: box[1] * 3.6 * u, gap: 10 * u }]}>
        <Text testID="letter-picture-title-arabic" allowFontScaling={false} style={[styles.title, { color: ink, fontSize: size.title * u, lineHeight: size.title * 1.45 * u }]}>{title}</Text>
        {line ? <Text testID="letter-picture-line-arabic" allowFontScaling={false} style={[styles.line, { color: ink, fontSize: size.line * u, lineHeight: size.line * 1.7 * u }]}>{line}</Text> : null}
      </View>
      <View style={[styles.brand, { bottom: foot * u, gap: 7 * u }]}>
        <Svg width={26 * u} height={26 * u} viewBox="0 0 24 24"><Path d={ICONS.shield} fill="none" stroke={tint} strokeWidth={2.2} strokeLinejoin="round" /></Svg>
        <Text testID="letter-picture-brand-arabic" allowFontScaling={false} style={[styles.name, { color: tint, fontSize: 20 * u, lineHeight: 30 * u }]}>{brand}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { position: 'absolute', start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.bold, textAlign: 'center' },
  line: { fontFamily: FONTS.medium, textAlign: 'center' },
  brand: { position: 'absolute', start: 0, end: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONTS.bold },
});
