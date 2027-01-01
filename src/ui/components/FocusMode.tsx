/**
 * «وضع التركيز» (Mohamed, 31 Dec): from the lamp under the card the page goes dark, and only the dhikr, larger and in
 * white, and its counter stay. A touch lights the place it falls on; a sideways swipe goes to the next dhikr or back;
 * the count, its vibrations and the move to the next dhikr are the page's own. The screen stays awake while it is read.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { splitBasmala } from '../../domain/basmala';
import { fillScale, focusSize, type FocusMode as Mode } from '../../domain/focus';
import { FOCUS_TEXT } from '../../i18n/focus';
import { runThen } from '../motion';
import { FONTS, nastaliq, type Palette } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useOnForeground } from '../useOnForeground';
import { useScreenSize } from '../useScreen';
import { useStable } from '../useStable';
import { claimsSwipe, swipeIntent, type SwipeIntent } from '../useSwipeCards';
import { useUi } from '../useUi';
import { FocusDark, TouchLight } from './FocusDark';
import { Icon } from './Icon';
import { TapCounter } from './TapCounter';

export const DARK_MS = 1150;
export const LIGHT_MS = 480;
/** Held this long, the light under the finger begins to grow, and fills the screen in this much more. */
export const HOLD_MS = 260;
export const FILL_MS = 2200;
const SPOT = 320;
const BORN = 0.3;
const COUNTER = 108;

interface Props {
  readonly open: boolean;
  /** The middle of the lamp, on the screen. */
  readonly from: { readonly x: number; readonly y: number };
  readonly mode: Mode;
  readonly text: string;
  /** What it means in the app's language: none in Arabic, and none for a dhikr of his own. */
  readonly meaning?: string;
  readonly fontSize: number;
  readonly palette: Palette;
  readonly remaining: number;
  readonly total: number;
  readonly labels: Parameters<typeof TapCounter>[0]['labels'];
  readonly countUp: boolean;
  readonly ofLabel: (total: string) => string;
  /** The opening line has a word in its counter, not a number. */
  readonly word?: string;
  readonly wordA11y?: string;
  readonly tapAnywhere: boolean;
  readonly onTap: () => void;
  readonly onStep: (intent: SwipeIntent) => void;
  readonly onClose: () => void;
}

const darkBars = () => prayerVibration.darkBars();

const Words = memo(function Words({ text, size, warm }: { text: string; size: number; warm: boolean }) {
  const said = splitBasmala(text);
  const style = [styles.words, warm && styles.warm, { fontSize: size, lineHeight: Math.round(size * 1.95) }];
  return (
    <>
      {said.basmala ? <Text testID="focus-basmala-arabic" style={style}>{said.basmala}</Text> : null}
      <Text testID="focus-text-arabic" style={style}>{said.rest}</Text>
    </>
  );
});

export function FocusMode(p: Props) {
  // It stays until it has gone light again.
  const [shown, setShown] = useState(p.open);
  if (p.open && !shown) setShown(true);
  return shown ? <Dark {...p} onGone={() => setShown(false)} /> : null;
}

function Dark({ open, from, mode, text, meaning, fontSize, palette, remaining, total, labels, countUp, ofLabel, word, wordA11y, tapAnywhere, onTap, onStep, onClose, onGone }: Props & { onGone: () => void }) {
  const { lang, rtl } = useUi();
  const w = FOCUS_TEXT[lang];
  const window = useScreenSize();
  // On some phones the app's window is measured without the bar of the three buttons: the dark is as tall as the glass.
  const glass = Dimensions.get('screen');
  const width = Math.max(window.width, glass.width);
  const height = Math.max(window.height, glass.height);
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const dark = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const ms = still ? 1 : open ? DARK_MS : LIGHT_MS;
    const go = Animated.timing(dark, { toValue: open ? 1 : 0, duration: ms, easing: open ? Easing.bezier(0.45, 0, 0.25, 1) : Easing.out(Easing.quad), useNativeDriver: true });
    if (open) {
      go.start();
      return undefined;
    }
    return runThen(go, ms, onGone);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    prayerVibration.keepScreenOn(true);
    return () => prayerVibration.keepScreenOn(false);
  }, []);

  // Coming back to the app, the phone lays its pale sheet under the buttons again.
  useOnForeground(darkBars);

  // Another dhikr comes up in the dark where the last one was.
  const fresh = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    fresh.setValue(still ? 1 : 0);
    if (!still) Animated.timing(fresh, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  // The place touched lights up; held, the light grows until it fills the screen (Mohamed, 31 Dec); let go, it fades.
  const spot = useRef({ x: new Animated.Value(-SPOT), y: new Animated.Value(-SPOT), on: new Animated.Value(0), size: new Animated.Value(BORN) }).current;
  const held = useRef<ReturnType<typeof setTimeout> | null>(null);
  const letGo = () => {
    if (held.current) clearTimeout(held.current);
    held.current = null;
  };
  useEffect(() => letGo, []);
  const follow = (x: number, y: number) => {
    spot.x.setValue(x - SPOT / 2);
    spot.y.setValue(y - SPOT / 2);
  };
  const touch = (x: number, y: number) => {
    letGo();
    follow(x, y);
    spot.on.stopAnimation();
    spot.size.stopAnimation();
    spot.on.setValue(0);
    spot.size.setValue(BORN);
    Animated.timing(spot.on, { toValue: 1, duration: 90, useNativeDriver: true }).start();
    Animated.timing(spot.size, { toValue: 1, duration: HOLD_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    held.current = setTimeout(() => {
      Animated.timing(spot.size, { toValue: fillScale(x, y, width, height, SPOT), duration: FILL_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    }, HOLD_MS);
  };
  const lift = () => {
    letGo();
    Animated.timing(spot.on, { toValue: 0, duration: 900, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
      if (finished) spot.size.stopAnimation();
    });
  };

  const step = useStable((dx: number, vx: number) => {
    const way = swipeIntent(dx, vx, rtl);
    if (way) onStep(way);
  });
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => claimsSwipe(g.dx, g.dy),
      onPanResponderRelease: (_e, g) => step(g.dx, g.vx),
    }),
  ).current;

  const warm = mode === 'lantern';
  const said = dark.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1] });
  const ink = { ...palette, accent: 'transparent', onAccent: warm ? '#FFCF8A' : '#FFFFFF' };
  return (
    <Modal visible transparent animationType="none" onShow={darkBars} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View testID="focus-mode" style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]} {...swipe.panHandlers} onTouchStart={(e) => {
        const at = e.nativeEvent.touches?.[0] ?? e.nativeEvent;
        touch(at.pageX, at.pageY);
      }} onTouchMove={(e) => {
        const at = e.nativeEvent.touches?.[0] ?? e.nativeEvent;
        follow(at.pageX, at.pageY);
      }} onTouchEnd={lift} onTouchCancel={lift}>
        {/* Placed by the screen's own measures, from its left in every language: in Arabic a phone would turn them round. */}
        <View pointerEvents="none" testID="focus-ground" style={styles.ground}>
          <FocusDark mode={mode} dark={dark} width={width} height={height} x={from.x} y={from.y} />
          <Animated.View
            pointerEvents="none"
            testID="focus-spot"
            style={[styles.spot, { opacity: spot.on, transform: [{ translateX: spot.x }, { translateY: spot.y }, { scale: spot.size }] }]}
          >
            <TouchLight warm={warm} size={SPOT} />
          </Animated.View>
        </View>
        <Animated.View pointerEvents={open ? 'auto' : 'none'} style={[styles.page, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 26, opacity: said }]}>
          <Pressable testID="focus-close" accessibilityRole="button" accessibilityLabel={w.close} onPress={onClose} style={styles.close}>
            <Icon name="close" size={24} color="rgba(255,255,255,0.62)" />
          </Pressable>
          <Animated.View style={[styles.middle, { opacity: fresh, transform: [{ scale: dark.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.72, 0.72, 1] }) }, { translateY: fresh.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
            <ScrollView key={text} testID="focus-scroll" showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
              <Pressable testID="focus-tap" accessible={false} disabled={!tapAnywhere} onPress={onTap} onLongPress={() => undefined} delayLongPress={HOLD_MS + 140} style={styles.fill}>
                <Words text={text} size={focusSize(fontSize)} warm={warm} />
                {meaning ? <Text testID="focus-meaning" style={[styles.meaning, warm && styles.warmMeaning, { writingDirection: rtl ? 'rtl' : 'ltr' }, nastaliq(lang, 17)]}>{meaning}</Text> : null}
              </Pressable>
            </ScrollView>
          </Animated.View>
          <View style={styles.foot}>
            <TapCounter testID="focus-counter" remaining={remaining} total={total} palette={ink} onPress={onTap} size={COUNTER} labels={labels} countUp={countUp} ofLabel={ofLabel} word={word} wordA11y={wordA11y} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  ground: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, direction: 'ltr' },
  spot: { position: 'absolute', left: 0, top: 0, width: SPOT, height: SPOT },
  page: { flex: 1 },
  close: { alignSelf: 'flex-start', width: 48, height: 48, marginHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1 },
  scroll: { flexGrow: 1 },
  fill: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 12 },
  words: { fontFamily: FONTS.quran, writingDirection: 'rtl', textAlign: 'center', color: '#FFFFFF' },
  warm: { color: '#FFE9C4' },
  // Under the dhikr, quieter than it: the Arabic is what is said.
  meaning: { fontFamily: FONTS.regular, fontSize: 16, lineHeight: 26, textAlign: 'center', color: 'rgba(255,255,255,0.8)', marginTop: 20 },
  warmMeaning: { color: 'rgba(255,233,196,0.82)' },
  foot: { alignItems: 'center', paddingTop: 14 },
});
