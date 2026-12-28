/**
 * What takes a real wait (Mohamed, 27 Dec: «المفروض يكون في نص الشاشة بشكل لطيف»): a small mark in the middle of
 * the page, a ring turning around its sign, never a block as tall as the screen. And <Heavy>, for a page whose data
 * is several megabytes: the page's mark is on the screen first, then the data is read, so the tap answers at once.
 * The ring turns natively and keeps turning while the data is read.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from './components/Icon';
import { deferral, useLate } from './deferred';
import { FONTS } from './theme';
import { useReducedMotion } from './useBreath';
import { useUi } from './useUi';

const RING = 76;
export const TURN_MS = 1100;

export function LoadingMark({ icon, color, ink, testID = 'loading-mark' }: { icon: IconName; color?: string; ink?: string; testID?: string }) {
  const { tokens: c, t } = useUi();
  const still = useReducedMotion();
  const turn = useRef(new Animated.Value(0)).current;
  const tint = color ?? c.accent;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: TURN_MS, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
    loop.start();
    return () => loop.stop();
  }, [turn, still]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={t.common.loading} style={styles.fill}>
      <View style={styles.mark}>
        <View style={[styles.ring, { borderColor: tint, opacity: 0.16 }]} />
        <Animated.View style={[styles.ring, styles.arc, { borderTopColor: tint, transform: [{ rotate }] }]} />
        <Icon name={icon} size={30} color={tint} />
      </View>
      <Text style={[styles.text, { color: ink ?? c.muted }]}>{t.common.loading}</Text>
    </View>
  );
}

/** The mark after a short moment: nothing flashes for what is ready at once. */
export function LoadingMarkSoon(p: { icon: IconName; color?: string; ink?: string; testID?: string }) {
  return useLate() ? <LoadingMark {...p} /> : null;
}

/** When the phone was last touched, or its back pressed: the shell writes it for every press. */
let touchedAt = 0;
export const touched = () => {
  touchedAt = Date.now();
};

/**
 * True once `load` has run: after the first draw reached the screen and `after` more, so nothing waits for it.
 * With `quiet`, also not before `after` ms have passed with no press: what reads megabytes in the background
 * never lands on a press (Mohamed, 28 Dec: the bell opened late and back came late).
 */
export function useLoaded(ready: () => boolean, load: () => void, after = 0, quiet = false): boolean {
  const [, again] = useState(0);
  const now = !deferral.on || ready();
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    if (now) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    // Two frames: the first draws the mark, the second is after it is on the screen.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const run = () => {
          const wait = quiet ? touchedAt + after - Date.now() : 0;
          if (wait > 0) {
            timer = setTimeout(run, wait);
            return;
          }
          latest.current();
          again((n) => n + 1);
        };
        timer = setTimeout(run, after);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, [now, after, quiet]);
  return now;
}

/** A page of large data: its mark first, then the data, then the page. */
export function Heavy({ ready, load, icon, color, children }: { ready: () => boolean; load: () => void; icon: IconName; color?: string; children: ReactNode }) {
  return useLoaded(ready, load, 30) ? <>{children}</> : <LoadingMark icon={icon} color={color} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 12 },
  mark: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: RING, height: RING, borderRadius: RING / 2, borderWidth: 3 },
  arc: { borderColor: 'transparent' },
  text: { fontFamily: FONTS.semibold, fontSize: 14 },
});
