/** A book's own cover; without one, its name on a green cover. */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import type { LibraryBook } from '../../domain/library';
import { coverUrl } from '../../services/library';
import { Icon } from '../components/Icon';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';

/** Height over width: every cover is served in this shape or nearly. */
export const COVER_SHAPE = 1.416;
export const TURN_MS = 900;

export function Turning({ size, color, track }: { size: number; color: string; track: string }) {
  const still = useReducedMotion();
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: TURN_MS, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
    loop.start();
    return () => loop.stop();
  }, [turn, still]);
  const ring = { width: size, height: size, borderRadius: size / 2, borderWidth: 4 } as const;
  return (
    <Animated.View style={[ring, { borderColor: track, borderTopColor: color, transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]} />
  );
}

export function Cover({ book, width, radius = 14 }: { book: LibraryBook; width: number; radius?: number }) {
  const { tokens: c } = useUi();
  const [missing, setMissing] = useState(false);
  const height = Math.round(width * COVER_SHAPE);
  const small = width < 90;
  const uri = coverUrl(book);
  return (
    <View style={[styles.box, { width, height, borderRadius: radius, backgroundColor: c.card, borderColor: c.line }]}>
      {missing || !uri ? (
        <View style={[styles.plain, { width, height }]}>
          <Icon name="book" size={small ? 18 : 30} color="#E9C46A" />
          {small ? null : <Text numberOfLines={4} testID="library-cover-arabic" style={styles.plainText}>{book.title}</Text>}
        </View>
      ) : (
        <Image source={{ uri }} resizeMode="cover" onError={() => setMissing(true)} style={{ width, height }} accessibilityIgnoresInvertColors />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  plain: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 8, backgroundColor: '#0B6E4F' },
  plainText: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 21, textAlign: 'center', color: '#FFFFFF' },
});
