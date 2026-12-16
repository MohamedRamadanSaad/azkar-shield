/**
 * «طالب العلم»'s picture (Mohamed, 16 Dec, design أ «حلقة العلم»): an elder in a bisht and shemagh and
 * a boy in a thobe and kufi, sitting before a green mihrab and reading, seen from behind (no face is
 * drawn), lanterns glowing, a red carpet. Layers of one size share the drawing's frame, so the parts
 * that move (the heads nodding with the reading, the lanterns' glow, a page turning) stay in place
 * on every screen. Still when the phone asks for reduced motion.
 */
import type { ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useLoop } from './HomeTiles';

const W = 361;
const H = 176;

/** An eight-pointed star, as in the mihrab's crown. */
function star8(x: number, y: number, r: number): string {
  let d = '';
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const rr = i % 2 ? r * 0.62 : r;
    d += `${i ? 'L' : 'M'}${(x + rr * Math.sin(a)).toFixed(1)} ${(y - rr * Math.cos(a)).toFixed(1)} `;
  }
  return `${d}Z`;
}

interface Look {
  wallTop: string;
  wallBottom: string;
  pattern: string;
  arch: string;
  carpet: string;
  carpetDark: string;
  bisht: string;
}
const LIGHT: Look = { wallTop: '#F8EDD3', wallBottom: '#EAD3A3', pattern: '#B9862D', arch: '#E2C38A', carpet: '#8E2E2A', carpetDark: '#6E2220', bisht: '#5B3A21' };
const DARK: Look = { wallTop: '#2A2417', wallBottom: '#1E1A11', pattern: '#C8942B', arch: '#4A3B1E', carpet: '#5E1F1C', carpetDark: '#431614', bisht: '#4A301C' };

const ELDER = { x: 82, y: 162, s: 0.98 };
const BOY = { x: 156, y: 164, s: 0.86 };
const at = (p: { x: number; y: number; s: number }) => `translate(${p.x} ${p.y}) scale(${p.s})`;

/** The room, the carpet, the two bodies and their books (everything that does not move). */
function Room({ look, id }: { look: Look; id: string }) {
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={look.wallTop} />
          <Stop offset="1" stopColor={look.wallBottom} />
        </LinearGradient>
        <LinearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2D6E58" />
          <Stop offset="1" stopColor="#1D4D3E" />
        </LinearGradient>
      </Defs>
      <Rect width={W} height={H} fill={`url(#${id}w)`} />
      <G opacity={0.14}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Path key={`a${i}`} d={star8(18 + i * 62, 22, 12)} fill={look.pattern} />
        ))}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Path key={`b${i}`} d={star8(49 + i * 62, 60, 9)} fill={look.pattern} />
        ))}
      </G>
      <Path d="M30 176 L30 70 Q30 26 86 18 Q142 26 142 70 L142 176 Z" fill={look.arch} />
      <Path d="M42 176 L42 74 Q42 38 86 31 Q130 38 130 74 L130 176 Z" fill={`url(#${id}m)`} />
      <Path d="M42 74 Q42 38 86 31 Q130 38 130 74" stroke="#D9A93D" strokeWidth={3} fill="none" />
      <Path d={star8(86, 52, 11)} fill="#D9A93D" />
      <Path d={star8(86, 52, 6)} fill="#1D4D3E" />
      <Lantern x={178} y={10} s={0.85} />
      <Lantern x={16} y={4} s={0.7} />
      <Rect y={138} width={W} height={38} fill={look.carpet} />
      <Rect y={138} width={W} height={5} fill="#C8942B" />
      <Path d="M0 152 L361 152" stroke="#B8462F" strokeWidth={2} strokeDasharray="10 6" />
      <Path d="M0 166 L361 166" stroke={look.carpetDark} strokeWidth={2} />
      <G transform={at(ELDER)}>
        <Ellipse cx={0} cy={2} rx={54} ry={7} fill="rgba(0,0,0,0.18)" />
        <Path d="M-46 -50 Q-24 -60 0 -53 Q24 -60 46 -50 L44 -40 Q24 -48 0 -43 Q-24 -48 -44 -40 Z" fill="#FFFDF6" stroke="#CDB98F" strokeWidth={1} />
        <Path d="M-40 -47 Q-22 -54 -4 -49 M4 -49 Q22 -54 40 -47" stroke="#E5D8B8" strokeWidth={1} fill="none" />
        <Path d="M-50 0 Q-50 -13 -30 -15 L30 -15 Q50 -13 50 0 Z" fill="#F3EFE6" />
        <Path d="M-14 -60 Q-30 -58 -33 -47 Q-40 -26 -43 -3 L43 -3 Q40 -26 33 -47 Q30 -58 14 -60 Z" fill={look.bisht} />
        <Path d="M-43 -3 L43 -3" stroke="#D9A93D" strokeWidth={2.6} />
        <Path d="M-33 -47 Q-36 -26 -38 -6 M33 -47 Q36 -26 38 -6" stroke="rgba(255,255,255,0.10)" strokeWidth={2.4} fill="none" />
        <Path d="M0 -58 L0 -5" stroke="rgba(0,0,0,0.14)" strokeWidth={1.4} />
      </G>
      <G transform={at(BOY)}>
        <Ellipse cx={0} cy={2} rx={40} ry={6} fill="rgba(0,0,0,0.16)" />
        <Path d="M-34 -38 Q-17 -45 0 -40 Q17 -45 34 -38 L33 -31 Q17 -37 0 -33 Q-17 -37 -33 -31 Z" fill="#2F6B4F" />
        <Path d="M-30 -36 Q-15 -41 -2 -38 M2 -38 Q15 -41 30 -36" stroke="#E9C96B" strokeWidth={1} fill="none" />
        <Path d="M-38 0 Q-37 -11 -22 -12 L22 -12 Q37 -11 38 0 Z" fill="#F3EFE6" />
        <Path d="M-10 -48 Q-22 -46 -24 -38 Q-30 -20 -32 -3 L32 -3 Q30 -20 24 -38 Q22 -46 10 -48 Z" fill="#FFFFFF" />
        <Path d="M-24 -38 Q-29 -20 -30 -5" stroke="#E2DDD0" strokeWidth={2} fill="none" />
        <Path d="M0 -47 L0 -5" stroke="#E7E2D6" strokeWidth={1.3} />
      </G>
    </>
  );
}

function Lantern({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Path d="M0 -30 L0 0" stroke="#8A6A2A" strokeWidth={1.5} />
      <Path d="M-8 0 L8 0 L11 8 L8 32 L-8 32 L-11 8 Z" fill="#C8942B" />
      <Path d="M-6 6 L6 6 L8 10 L6 28 L-6 28 L-8 10 Z" fill="#FFD37A" />
      <Path d="M-4 32 L4 32 L0 38 Z" fill="#C8942B" />
    </G>
  );
}

/** The elder's shemagh with its agal. */
function ElderHead() {
  return (
    <G transform={at(ELDER)}>
      <Path d="M-15 -97 Q-15 -110 0 -111 Q15 -110 15 -97 Q18 -82 20 -70 Q24 -62 26 -54 Q12 -58 0 -57 Q-12 -58 -26 -54 Q-24 -62 -20 -70 Q-18 -82 -15 -97 Z" fill="#FBFAF5" />
      <Path d="M-26 -54 Q-12 -58 0 -57 Q12 -58 26 -54 Q22 -64 20 -70 Q0 -66 -20 -70 Q-22 -64 -26 -54 Z" fill="#DCD8CC" opacity={0.55} />
      <Path d="M-7 -98 Q-8 -80 -10 -60 M7 -98 Q8 -80 10 -60" stroke="#DCD8CC" strokeWidth={1.2} fill="none" />
      <Path d="M-15.5 -99 Q0 -104 15.5 -99" stroke="#222" strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <Path d="M-15.8 -94 Q0 -99 15.8 -94" stroke="#222" strokeWidth={2.6} fill="none" strokeLinecap="round" />
    </G>
  );
}

/** The boy's head: dark hair under a white kufi. */
function BoyHead() {
  return (
    <G transform={at(BOY)}>
      <Circle cx={0} cy={-60} r={12} fill="#3A2A1E" />
      <Ellipse cx={-12} cy={-57} rx={2.2} ry={3.4} fill="#D9A77C" />
      <Ellipse cx={12} cy={-57} rx={2.2} ry={3.4} fill="#D9A77C" />
      <Path d="M-12.5 -62 Q-12.5 -75 0 -75 Q12.5 -75 12.5 -62 Z" fill="#FFFFFF" stroke="#E2DDD0" strokeWidth={1} />
      <Path d="M-9 -70 L9 -70 M-11.5 -66 L11.5 -66" stroke="#EAE5D8" strokeWidth={1} />
    </G>
  );
}

/**
 * The whole picture, filling its parent. `mirror` turns it round for left-to-right languages, so
 * the two readers stay on the side away from the title.
 */
export function TalibScene({ still, dark, mirror = false, id = 'ts' }: { still: boolean; dark: boolean; mirror?: boolean; id?: string }) {
  const look = dark ? DARK : LIGHT;
  const nodA = useLoop(3200, still, { yoyo: true });
  const nodB = useLoop(3200, still, { yoyo: true, delay: 900 });
  const glow = useLoop(3600, still, { yoyo: true });
  const page = useLoop(6000, still);
  const layer = [StyleSheet.absoluteFill, mirror ? styles.mirror : null];
  const svg = (children: ReactNode) => (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMinYMax slice">
      {children}
    </Svg>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="talib-scene">
      <View style={layer}>{svg(<Room look={look} id={id} />)}</View>
      <Animated.View style={[layer, { opacity: still ? 0.75 : glow.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0.95] }) }]}>
        {svg(
          <>
            <Defs>
              <RadialGradient id={`${id}g`}>
                <Stop offset="0" stopColor="#FFE3A0" stopOpacity={0.9} />
                <Stop offset="1" stopColor="#FFE3A0" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={178} cy={29} r={30} fill={`url(#${id}g)`} />
            <Circle cx={16} cy={20} r={24} fill={`url(#${id}g)`} />
          </>,
        )}
      </Animated.View>
      {/* A page of the elder's book turns now and then. */}
      <Animated.View style={[layer, { opacity: still ? 0 : page.interpolate({ inputRange: [0, 0.8, 0.88, 0.96, 1], outputRange: [0, 0, 1, 0, 0] }) }]}>
        {svg(
          <G transform={at(ELDER)}>
            <Path d="M2 -52 Q14 -64 24 -60 L22 -52 Q12 -56 2 -46 Z" fill="#FFF7E0" stroke="#E5D8B8" strokeWidth={0.8} />
          </G>,
        )}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scaleX: mirror ? -1 : 1 }, { translateY: still ? 0 : nodA.interpolate({ inputRange: [0, 1], outputRange: [0, 1.6] }) }] }]}>{svg(<ElderHead />)}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scaleX: mirror ? -1 : 1 }, { translateY: still ? 0 : nodB.interpolate({ inputRange: [0, 1], outputRange: [0, 1.6] }) }] }]}>{svg(<BoyHead />)}</Animated.View>
    </View>
  );
}

/**
 * The same picture, still and cropped close to the elder and the boy, for a small square button
 * (the quick way to «برامجي» at the top of the home page, Mohamed 16 Dec).
 */
export function TalibMark({ dark, mirror = false, id = 'tm' }: { dark: boolean; mirror?: boolean; id?: string }) {
  return (
    <View style={[StyleSheet.absoluteFill, mirror ? styles.mirror : null]} pointerEvents="none" testID="talib-mark">
      <Svg width="100%" height="100%" viewBox="46 40 146 136" preserveAspectRatio="xMidYMax slice">
        <Room look={dark ? DARK : LIGHT} id={id} />
        <ElderHead />
        <BoyHead />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  mirror: { transform: [{ scaleX: -1 }] },
});
