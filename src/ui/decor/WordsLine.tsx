/**
 * The moving words on home (Mohamed, 1 Jan: «كلام متحرك»), written on the site: they pass from side to side, or stand and
 * glow. Under «تقليل الحركة» they stand. A screen reader reads them whole.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MovingWords } from '../../domain/decor';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';

/** Points in a second. */
export const PASS_SPEED = 48;
const GROUNDS = ['#1c3763', '#0f5a43', '#7c4a12', '#4b2f63'] as const;
const native = Platform.OS !== 'web';
const arabic = (s: string) => /[\u0600-\u06ff]/.test(s);

interface Props {
  readonly words: Pick<MovingWords, 'text' | 'motion' | 'color'>;
  /** «الإعلان المتحرك»: the title before the words, its own speed, and what a press opens. */
  readonly head?: string;
  readonly speed?: number;
  readonly onPress?: (() => void) | null;
}

export const WordsLine = memo(function WordsLine({ words, head, speed = PASS_SPEED, onPress }: Props) {
  const still = useReducedMotion();
  const [room, setRoom] = useState(0);
  const [wide, setWide] = useState(0);
  const pass = words.motion === 'pass' && !still;
  const rtl = arabic(`${head ?? ''}${words.text}`);
  const said = head ? [head, words.text].filter(Boolean).join(': ') : words.text;
  // The stage's line keeps to the room made for it.
  const most = head ? 1.1 : 1.3;
  const inner = head ? <><Text style={styles.head}>{words.text ? `${head}: ` : head}</Text>{words.text}</> : words.text;
  const go = useRef(new Animated.Value(0, { useNativeDriver: native })).current;
  useEffect(() => {
    go.setValue(0);
    if (still || (pass && (!room || !wide))) return undefined;
    const ms = pass ? ((room + wide) / speed) * 1000 : 1400;
    const loop = pass
      ? Animated.loop(Animated.timing(go, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true, isInteraction: false }))
      : Animated.loop(Animated.sequence([1, 0].map((toValue) => Animated.timing(go, { toValue, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }))));
    loop.start();
    return () => loop.stop();
  }, [go, pass, room, speed, still, wide, said]);
  return (
    <Pressable testID={head ? 'stage-line' : 'moving-words'} accessible accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={said} disabled={!onPress} onPress={onPress ?? undefined} onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={[styles.line, { backgroundColor: GROUNDS[words.color] ?? GROUNDS[0] }]}>
      {pass ? (
        // Wider than any words, so that they stay on one line and say how wide they are.
        <View style={styles.road}>
          <Animated.View style={{ opacity: wide && room ? 1 : 0, transform: [{ translateX: go.interpolate({ inputRange: [0, 1], outputRange: rtl ? [-wide, room] : [room, -wide] }) }] }}>
            <Text maxFontSizeMultiplier={most} numberOfLines={1} onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={[styles.text, styles.one]}>{inner}</Text>
          </Animated.View>
        </View>
      ) : (
        <Animated.View style={[styles.stand, { opacity: still ? 1 : go.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) }]}>
          <Text maxFontSizeMultiplier={most} numberOfLines={head ? 3 : undefined} style={[styles.text, styles.centre]}>{inner}</Text>
        </Animated.View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  line: { marginHorizontal: 20, marginTop: 8, borderRadius: 14, overflow: 'hidden', minHeight: 36, justifyContent: 'center', direction: 'ltr' },
  road: { width: 6000, alignItems: 'flex-start' },
  text: { color: '#FFFFFF', fontFamily: FONTS.semibold, fontSize: 14.5, lineHeight: 26, paddingVertical: 5 },
  head: { color: '#FFD977', fontFamily: FONTS.bold },
  one: { flexShrink: 0 },
  stand: { paddingHorizontal: 14 },
  centre: { textAlign: 'center' },
});
