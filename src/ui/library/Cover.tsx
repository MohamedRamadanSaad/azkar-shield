/**
 * A book's own cover (Mohamed, 29 Dec: «صورة الغلاف الحقيقية… واضحة مش صغيرة»). Not on the phone yet: dimmed, with
 * the download mark on it; while it comes the mark turns, with how much of it has come; then the cover in full.
 */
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
const DIM = 0.38;
const MARK = 60;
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

export function Cover({ book, width, radius = 14, here = true, coming, label }: { book: LibraryBook; width: number; radius?: number; here?: boolean; coming?: number; label?: string }) {
  const { tokens: c, f } = useUi();
  const [missing, setMissing] = useState(false);
  const shown = useRef(new Animated.Value(here ? 1 : DIM)).current;
  useEffect(() => {
    Animated.timing(shown, { toValue: here ? 1 : DIM, duration: 450, useNativeDriver: true }).start();
  }, [here, shown]);
  const height = Math.round(width * COVER_SHAPE);
  const small = width < 90;
  return (
    <View style={[styles.box, { width, height, borderRadius: radius, backgroundColor: c.card, borderColor: c.line }]}>
      <Animated.View style={{ opacity: shown }}>
        {missing ? (
          <View style={[styles.plain, { width, height }]}>
            <Icon name="book" size={small ? 18 : 34} color={c.accent} />
            {small ? null : <Text numberOfLines={4} testID="library-cover-arabic" style={[styles.plainText, { color: c.ink }]}>{book.title}</Text>}
          </View>
        ) : (
          <Image source={{ uri: coverUrl(book.id) }} resizeMode="cover" onError={() => setMissing(true)} style={{ width, height }} accessibilityIgnoresInvertColors />
        )}
      </Animated.View>
      {!here && !small ? (
        <View testID={coming === undefined ? 'cover-download' : 'cover-coming'} style={[StyleSheet.absoluteFill, styles.over]}>
          <View style={styles.mark}>
            {coming === undefined ? (
              <Icon name="download" size={28} color="#FFFFFF" strokeWidth={2.2} />
            ) : (
              <>
                <Turning size={48} color="#8FB0F2" track="#33436E" />
                {book.kind === 'pages' && coming > 0 ? <Text style={styles.part}>{f.percent(Math.floor(coming * 100))}</Text> : null}
              </>
            )}
          </View>
        </View>
      ) : null}
      {here && label ? (
        <View style={styles.label}>
          <Icon name="check" size={14} color="#6EDCB4" strokeWidth={3} />
          <Text style={styles.labelText}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  over: { alignItems: 'center', justifyContent: 'center' },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, backgroundColor: '#0B1020', alignItems: 'center', justifyContent: 'center' },
  part: { position: 'absolute', fontFamily: FONTS.bold, fontSize: 11, color: '#FFFFFF' },
  plain: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 8 },
  plainText: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24, textAlign: 'center' },
  label: { position: 'absolute', start: 8, bottom: 8, minHeight: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', gap: 5 },
  labelText: { fontFamily: FONTS.semibold, fontSize: 12, color: '#FFFFFF' },
});
