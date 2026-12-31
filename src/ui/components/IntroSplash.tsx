/**
 * The opening screen (Mohamed chose design ب, 11 Dec): navy with a faint star pattern, the
 * app's icon under a gold glow (an eight-point star pattern, after the Islamic review), its name and line, and the Prophet's ﷺ counsel to Mu‘adh,
 * «اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ», word for word as the Hadith
 * Encyclopedia gives it (hadith 3518, graded صحيح).
 *
 * It follows the system splash (same navy, same shield in the middle, so the hand-over does
 * not show), lasts about a second and a half, and a tap ends it. It ends at once when the app
 * was opened from a notification or a widget link, and stands still when the phone asks for
 * reduced motion.
 */
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runThen } from '../motion';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';

/** Hadith Encyclopedia 3518: the du‘a as its text gives it (checked by a test). */
export const SPLASH_DUA_HADITH = 3518;
export const SPLASH_DUA = 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ';

export const SPLASH_NAVY = '#0F2347';
const GOLD = '#F3D98B';
/** The show, before it fades: long enough to read the du‘a once. */
const SHOW_MS = 2400;
const FADE_MS = 260;

interface Props {
  /** Resolves true when the app was opened from a notification or a link: no show then. */
  skip?: Promise<boolean>;
  /** The splash is on screen: the system splash can go. */
  onShown?: () => void;
  onDone: () => void;
  /** Screen checks only: hold the show at this point (0–1) instead of playing it. */
  frozenAt?: number;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ICON = require('../../../assets/icon.png');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SHIELD = require('../../../assets/splash-icon.png');

export function IntroSplash({ skip, onShown, onDone, frozenAt }: Props) {
  const { t, lang } = useUi();
  const still = useReducedMotion();
  const { height } = useWindowDimensions();
  /** Short phones get a smaller mark, so the du‘a keeps its place below. */
  const k = height < 600 ? 0.56 : height < 700 ? 0.78 : 1;
  const insets = useSafeAreaInsets();
  const p = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  const ended = useRef(false);

  const finish = (fast = false) => {
    if (ended.current) return;
    ended.current = true;
    const ms = fast ? 140 : FADE_MS;
    runThen(Animated.timing(out, { toValue: 0, duration: ms, easing: Easing.in(Easing.quad), useNativeDriver: true }), ms, () => onDone());
  };

  useEffect(() => {
    let alive = true;
    if (frozenAt !== undefined) {
      p.setValue(frozenAt);
      return;
    }
    skip?.then((s) => alive && s && finish(true)).catch(() => undefined);
    if (still) p.setValue(1);
    else Animated.timing(p, { toValue: 1, duration: SHOW_MS, easing: Easing.linear, useNativeDriver: true }).start();
    const id = setTimeout(() => alive && finish(), SHOW_MS);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps

  /** A part fading and rising in over [a, b] of the show. */
  const rise = (a: number, b: number, dy = 14) => ({
    opacity: p.interpolate({ inputRange: [a, b], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: p.interpolate({ inputRange: [a, b], outputRange: [dy, 0], extrapolate: 'clamp' }) }],
  });
  const tile = {
    opacity: p.interpolate({ inputRange: [0, 0.14], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ scale: p.interpolate({ inputRange: [0, 0.18], outputRange: [0.9, 1], extrapolate: 'clamp' }) }],
  };
  const drift = { transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, -12] }) }] };
  const glow = { opacity: p.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0.8], extrapolate: 'clamp' }) };

  return (
    <Animated.View testID="intro-splash" style={[StyleSheet.absoluteFill, styles.root, { opacity: out, paddingTop: insets.top, paddingBottom: insets.bottom }]} onLayout={() => onShown?.()}>
      <StatusBar style="light" />
      <Pressable testID="intro-splash-skip" accessibilityRole="button" accessibilityLabel={t.splash.skip} onPress={() => finish(true)} style={styles.fill}>
        <Animated.View style={[styles.pattern, drift]} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <Pattern id="stars" width={64} height={64} patternUnits="userSpaceOnUse">
                <Path d="M16 16h32v32H16zM32 9.4 54.6 32 32 54.6 9.4 32z" fill="none" stroke="#E8BE5A" strokeWidth={1.1} />
              </Pattern>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#stars)" />
          </Svg>
        </Animated.View>
        <View style={styles.center} pointerEvents="none">
          <View style={[styles.mark, { width: 180 * k, height: 180 * k }]}>
            <Animated.View style={[styles.glow, glow, { width: 340 * k, height: 340 * k, borderRadius: 170 * k }]} />
            {/* The system splash's shield, where it stood, so the hand-over does not jump. */}
            <Image source={SHIELD} style={{ position: 'absolute', width: 180 * k, height: 180 * k }} />
            <Animated.View style={[styles.tile, tile, { width: 150 * k, height: 150 * k, borderRadius: 34 * k }]}>
              <Image source={ICON} style={{ width: 150 * k, height: 150 * k }} />
            </Animated.View>
          </View>
          <Animated.Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.15} style={[styles.name, { fontSize: 34 * k, lineHeight: 52 * k, marginTop: 24 * k }, rise(0.11, 0.26)]}>
            {t.appName}
          </Animated.Text>
          {/* The smallest phones keep the du‘a and its meaning, and drop this line. */}
          {k > 0.6 ? (
            <Animated.Text maxFontSizeMultiplier={1.15} style={[styles.tagline, k < 1 && { fontSize: 13, lineHeight: 20 }, rise(0.17, 0.31, 10)]}>
              {t.splash.tagline}
            </Animated.Text>
          ) : null}
        </View>
        <Animated.View style={[styles.duaBox, { paddingBottom: 48 * k }, rise(0.22, 0.4, 16)]} pointerEvents="none">
          <Text testID="intro-splash-arabic-dua" maxFontSizeMultiplier={1.15} style={[styles.dua, k < 1 && { fontSize: 18, lineHeight: 32 }]}>
            «{SPLASH_DUA}»
          </Text>
          {lang !== 'ar' ? (
            <Text maxFontSizeMultiplier={1.15} style={styles.meaning}>
              {t.splash.duaMeaning}
            </Text>
          ) : null}
          <Text maxFontSizeMultiplier={1.15} style={styles.source}>{t.splash.duaSource}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: SPLASH_NAVY, zIndex: 100, elevation: 100 },
  pattern: { position: 'absolute', top: -40, left: -40, right: -40, bottom: -40, opacity: 0.1 },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingTop: 24 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', backgroundColor: 'rgba(232,190,90,0.12)' },
  tile: { overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(232,190,90,0.35)' },
  name: { fontFamily: FONTS.bold, color: GOLD, textAlign: 'center' },
  tagline: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 24, color: '#C9D3E8', textAlign: 'center' },
  duaBox: { paddingHorizontal: 24, paddingBottom: 48, alignItems: 'center', gap: 4 },
  dua: { fontFamily: FONTS.quran, fontSize: 20, lineHeight: 36, color: '#E8DDB8', textAlign: 'center', writingDirection: 'rtl' },
  meaning: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20, color: '#C9D3E8', textAlign: 'center' },
  source: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18, color: '#8FA0C4', textAlign: 'center' },
});
