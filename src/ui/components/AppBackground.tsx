/**
 * The app's background, design أ «زخرفة هندسية» (Mohamed's pick on the board, 16 Dec): linked
 * eight-pointed stars, very faint, at the top of the screen, fading out under the cards so they
 * never disturb the text. Pale gold by day, blue-grey by night. Still: no motion. Drawn in code,
 * so the app grows by nothing.
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';
import type { BackgroundTone } from '../../domain/types';

/** The pattern's line by day and by night, per colour (Settings «لون الزخرفة»). */
export const TONE_LINES: Record<Exclude<BackgroundTone, 'off'>, { day: string; night: string }> = {
  gold: { day: '#C9B98E', night: '#3B4A5E' },
  green: { day: '#6FAE8A', night: '#2F6650' },
  blue: { day: '#7FA3CF', night: '#3A5C8C' },
  rose: { day: '#D493A6', night: '#7A4258' },
  grey: { day: '#A8A8A8', night: '#555B64' },
};

/** An eight-pointed star (sixteen corners) around (x, y). */
export function star8(x: number, y: number, r: number): string {
  let p = '';
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const rr = i % 2 ? r * 0.62 : r;
    p += `${i ? 'L' : 'M'}${(x + rr * Math.sin(a)).toFixed(1)} ${(y - rr * Math.cos(a)).toFixed(1)} `;
  }
  return `${p}Z`;
}

const TILE = 64;
const CENTRE = star8(32, 32, 14);
const CORNERS = [star8(0, 0, 7), star8(64, 0, 7), star8(0, 64, 7), star8(64, 64, 7)].join(' ');
const LINKS = 'M0 32 L18 32 M46 32 L64 32 M32 0 L32 18 M32 46 L32 64';

/**
 * `height` set: the pattern at the top, fading out under the cards. Without it (Mohamed, 16 Dec:
 * «في كل التطبيق… حتى لو عملت سكرول»): over the whole screen, fixed behind every page, fainter.
 */
export const AppBackground = memo(function AppBackground({ dark, bg, height, tone = 'gold' }: { dark: boolean; bg: string; height?: number; tone?: BackgroundTone }) {
  const full = height === undefined;
  if (tone === 'off') return null;
  const line = dark ? TONE_LINES[tone].night : TONE_LINES[tone].day;
  return (
    <View testID="app-background" pointerEvents="none" style={full ? StyleSheet.absoluteFill : [styles.layer, { height }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="bgStars" width={TILE} height={TILE} patternUnits="userSpaceOnUse">
            <Path d={CENTRE} fill="none" stroke={line} strokeWidth={1} />
            <Path d={LINKS} stroke={line} strokeWidth={1} />
            {dark ? null : <Path d={CORNERS} fill="none" stroke={line} strokeWidth={1} />}
          </Pattern>
          <LinearGradient id="bgFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={bg} stopOpacity={0} />
            <Stop offset="0.45" stopColor={bg} stopOpacity={0.35} />
            <Stop offset="0.8" stopColor={bg} stopOpacity={0.85} />
            <Stop offset="1" stopColor={bg} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#bgStars)" opacity={full ? (dark ? 0.5 : 0.45) : dark ? 0.4 : 0.38} />
        {full ? null : <Rect width="100%" height="100%" fill="url(#bgFade)" />}
      </Svg>
    </View>
  );
});

/** A soft edge under the header: the page fades out as it scrolls up into it, not a hard cut. */
export const HeaderFade = memo(function HeaderFade({ color }: { color: string }) {
  return (
    <View testID="header-fade" pointerEvents="none" style={styles.fade}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="hdrFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.92} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#hdrFade)" />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  // It sits in the header's own bottom room (TopBar paddingBottom 12) and ends 6 dp into the page, so the page
  // at rest is never under it: a button at the top keeps its whole edge (Mohamed, 21 Dec, stats tabs). What
  // scrolls up still fades into the header instead of a hard cut.
  fade: { position: 'absolute', top: -12, left: 0, right: 0, height: 18 },
  layer: { position: 'absolute', top: 0, left: 0, right: 0 },
});
