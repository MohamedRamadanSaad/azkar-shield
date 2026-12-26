/**
 * The winner's moment (Mohamed, 26 Dec): over the home page, fireworks, and his cup with his place in it. It is
 * there when he presses his notification, and when he opens the app without it; once seen, it does not come again.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CUP, metalOf } from '../../art/cup';
import { firstName, type AcademyAlert } from '../../domain/academy';
import { academyText as A, setAcademyLang } from '../../i18n/academy';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { Fireworks } from './Fireworks';

/** The cup with the place in its bowl. */
export function Cup({ place, size }: { place: number; size: number }) {
  const { f } = useUi();
  const m = metalOf(place);
  const n = f.num(place);
  const id = `cup-${place}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={m.light} />
          <Stop offset="0.5" stopColor={m.main} />
          <Stop offset="1" stopColor={m.deep} />
        </LinearGradient>
      </Defs>
      <Path d={CUP.handles} fill="none" stroke={m.deep} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      <G fill={`url(#${id})`}>
        <Path d={CUP.stem} />
        <Path d={CUP.bowl} />
        <Path d={CUP.base} />
        <Path d={CUP.rim} />
      </G>
      <Path d={CUP.shine} fill="#FFFFFF" opacity={0.38} />
      <SvgText x={60} y={n.length > 1 ? 56 : 58.5} textAnchor="middle" fontFamily={FONTS.bold} fontSize={n.length > 1 ? 28 : 36} fill={m.ink}>{n}</SvgText>
    </Svg>
  );
}

/** How many times the fireworks go up. */
const SHOWS = 3;

export function WinnerCup({ win, onSee, onClose }: { win: AcademyAlert; onSee: () => void; onClose: () => void }) {
  const { f, lang, rtl } = useUi();
  setAcademyLang(lang);
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [show, setShow] = useState(0);
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      rise.setValue(1);
      return;
    }
    const move = Animated.spring(rise, { toValue: 1, friction: 5, tension: 46, delay: 250, useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [rise, still]);
  // On a short phone the cup leaves room for both buttons.
  const { height } = useWindowDimensions();
  const size = Math.min(212, Math.round(height * 0.25));
  const t = A.win;
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View testID="winner-cup" accessibilityViewIsModal style={[l.night, { direction: rtl ? 'rtl' : 'ltr' }]}>
        <ScrollView contentContainerStyle={[l.page, { paddingTop: insets.top + 16 }]} bounces={false}>
          <Animated.View accessible accessibilityRole="image" accessibilityLabel={t.place(win.place, f.num(win.place))} style={{ opacity: rise.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }), transform: [{ scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>
            <Cup place={win.place} size={size} />
          </Animated.View>
          <Text accessibilityRole="header" style={l.bravo}>{`${t.bravo(firstName(win.who))} `}</Text>
          <Text testID="winner-place" style={l.place}>{`${t.place(win.place, f.num(win.place))} `}</Text>
          <Text style={l.contest}>{`${t.contest(win.title)} `}</Text>
          <Text style={l.dua}>{`${t.dua} `}</Text>
        </ScrollView>
        {/* Always in sight, whatever the size of the phone and its words. */}
        <View style={[l.buttons, { paddingBottom: insets.bottom + 14 }]}>
          <Pressable testID="winner-see" accessibilityRole="button" onPress={onSee} style={({ pressed }) => [l.button, l.gold, pressed && l.pressed]}>
              <Text style={[l.buttonText, { color: '#3B2604' }]}>{`${t.see} `}</Text>
            </Pressable>
          <Pressable testID="winner-close" accessibilityRole="button" onPress={onClose} style={({ pressed }) => [l.button, l.line, pressed && l.pressed]}>
              <Text style={[l.buttonText, { color: '#FFFFFF' }]}>{`${t.ok} `}</Text>
            </Pressable>
        </View>
        {show < SHOWS ? <Fireworks key={show} testID="winner-fireworks" onDone={() => setShow((n) => n + 1)} /> : null}
      </View>
    </Modal>
  );
}

const l = StyleSheet.create({
  night: { flex: 1, backgroundColor: 'rgba(11,26,54,0.93)' },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26, paddingBottom: 12, gap: 4 },
  bravo: { fontFamily: FONTS.bold, fontSize: 25, lineHeight: 40, color: '#FFFFFF', textAlign: 'center', marginTop: 10 },
  place: { fontFamily: FONTS.bold, fontSize: 31, lineHeight: 48, color: '#F6D27A', textAlign: 'center' },
  contest: { fontFamily: FONTS.medium, fontSize: 16.5, lineHeight: 27, color: '#DCE6F5', textAlign: 'center' },
  dua: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 26, color: '#C3D2E8', textAlign: 'center', marginTop: 6 },
  buttons: { alignSelf: 'center', width: '100%', maxWidth: 472, gap: 10, paddingTop: 8, paddingHorizontal: 26 },
  button: { minHeight: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  gold: { backgroundColor: '#F2C557' },
  line: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)' },
  buttonText: { fontFamily: FONTS.bold, fontSize: 16.5, lineHeight: 26, textAlign: 'center' },
  pressed: { opacity: 0.75 },
});
