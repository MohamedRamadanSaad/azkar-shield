/** The third tab of «إعدادات الأذكار»: which of the three darks the lamp opens, each shown at work, and trying it. */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { FOCUS_MODES, type FocusMode } from '../../domain/focus';
import { FOCUS_TEXT } from '../../i18n/focus';
import { useApp } from '../../state/AppState';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { FocusDark } from './FocusDark';
import { Icon } from './Icon';

const W = 84;
const H = 76;
const LINES = [0.62, 0.8, 0.5];

/** A small screen going dark and light again. */
function Picture({ mode }: { mode: FocusMode }) {
  const dark = useRef(new Animated.Value(0)).current;
  const still = useReducedMotion();
  useEffect(() => {
    if (still) {
      dark.setValue(1);
      return undefined;
    }
    const to = (toValue: number, delay: number) => Animated.timing(dark, { toValue, delay, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([to(1, 500), to(0, 1100)]));
    loop.start();
    return () => loop.stop();
  }, [dark, still]);
  const lines = (color: string) => LINES.map((w, i) => <View key={i} style={[styles.line, { width: W * w, backgroundColor: color }]} />);
  return (
    <View style={styles.picture}>
      <View style={styles.lines}>{lines('#1C3763')}</View>
      <FocusDark mode={mode} dark={dark} width={W} height={H} x={14} y={H - 14} />
      <Animated.View style={[styles.lines, { opacity: dark }]}>{lines(mode === 'lantern' ? '#FFD694' : '#FFFFFF')}</Animated.View>
    </View>
  );
}

export function FocusOptions({ onTry }: { onTry: () => void }) {
  const { settings, updateSettings } = useApp();
  const { lang, tokens: c } = useUi();
  const w = FOCUS_TEXT[lang];
  return (
    <View testID="focus-options" style={styles.all}>
      <Text style={[styles.lead, { color: c.muted }]}>{w.lead}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={w.tab} style={styles.modes}>
        {FOCUS_MODES.map((m) => {
          const on = settings.focusMode === m;
          return (
            <Pressable
              key={m}
              testID={`focus-${m}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${w.modes[m][0]}. ${w.modes[m][1]}`}
              onPress={() => updateSettings((s) => ({ ...s, focusMode: m }))}
              style={[styles.mode, { borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : c.card }]}
            >
              <Picture mode={m} />
              <View style={styles.texts}>
                <Text style={[styles.name, { color: c.ink }]}>{w.modes[m][0]}</Text>
                <Text style={[styles.what, { color: c.muted }]}>{w.modes[m][1]}</Text>
              </View>
              <View style={[styles.dot, { borderColor: on ? c.accent : c.muted }]}>{on ? <View style={[styles.dotIn, { backgroundColor: c.accent }]} /> : null}</View>
            </Pressable>
          );
        })}
      </View>
      <Pressable testID="focus-try" accessibilityRole="button" onPress={onTry} style={({ pressed }) => [styles.try, { backgroundColor: c.accent }, pressed && styles.pressed]}>
        <Icon name="bulb" size={20} color={c.onAccent} />
        <Text style={[styles.tryText, { color: c.onAccent }]}>{w.tryIt}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 12, paddingBottom: 4 },
  lead: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23 },
  modes: { gap: 10 },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderRadius: 18, padding: 9 },
  picture: { direction: 'ltr', width: W, height: H, borderRadius: 12, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(120,130,150,0.35)' },
  lines: { position: 'absolute', left: 0, top: 0, width: W, height: H, alignItems: 'center', justifyContent: 'center', gap: 7 },
  line: { height: 3, borderRadius: 2 },
  texts: { flex: 1, minWidth: 0, gap: 1 },
  name: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 25 },
  what: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dotIn: { width: 12, height: 12, borderRadius: 6 },
  try: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 50, paddingHorizontal: 16, borderRadius: 15 },
  tryText: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  pressed: { opacity: 0.85 },
});
