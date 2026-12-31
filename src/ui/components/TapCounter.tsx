/**
 * Big round counter button with a progress ring. When the count is done, a
 * drawn check (rounded strokes, not a font glyph) pops in on a soft disc.
 */
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { FONTS, type Palette } from '../theme';
import { countsPerPiece, type MisbahaRing } from '../../domain/misbaha';

interface Props {
  remaining: number;
  total: number;
  palette: Palette;
  onPress: () => void;
  size?: number;
  /** Localized texts. */
  labels: { tap: string; done: string; tapA11y: (left: number) => string; doneA11y: string; num: (n: number) => string };
  /** Counts up without a target (extra dhikr). */
  open?: boolean;
  /** Show how many are done (counting up to the target) instead of how many are left. */
  countUp?: boolean;
  /** "of 7", under the number while counting up. */
  ofLabel?: (total: string) => string;
  /** The ring's look (misbaha settings); the azkar keep the plain ring. */
  ring?: 'plain' | MisbahaRing;
  testID?: string;
  /**
   * A word in place of the number (the opening line, «ابدأ»: Mohamed, 20 Dec — the same button as
   * every dhikr, the word inside it); with its spoken label.
   */
  word?: string;
  wordA11y?: string;
  /** A dhikr of several suras: the ring in as many pieces, and the name of the one being said (Mohamed, 31 Dec). */
  parts?: { readonly at: number; readonly total: number; readonly name: string; readonly round: string };
}

const R = 50;
const CIRC = 2 * Math.PI * R;

export function TapCounter({ remaining, total, palette, onPress, size = 112, labels, open = false, countUp = false, ofLabel, ring = 'plain', testID = 'tap-counter', word, wordA11y, parts: suras }: Props) {
  const done = !word && !open && remaining === 0;
  const parts = done ? undefined : suras;
  const up = countUp && !open;
  const offset = open ? CIRC : CIRC * (total === 0 ? 0 : remaining / total);
  const pop = useRef(new Animated.Value(done ? 1 : 0)).current;
  useEffect(() => {
    if (done) {
      pop.setValue(0.4);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 12 }).start();
    }
  }, [done, pop]);
  const mark = Math.round(size * 0.34);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={word ? wordA11y ?? word : done ? labels.doneA11y : parts ? `${parts.name}. ${parts.round}` : labels.tapA11y(remaining)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: palette.accent },
        pressed && styles.pressed,
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 112 112" style={StyleSheet.absoluteFill}>
        {parts ? (
          <RingPieces kind="ticks" done={parts.at} total={parts.total} ink={palette.onAccent} now />
        ) : !open && ring !== 'plain' && (ring !== 'ticks' || total <= 100) ? (
          <RingPieces kind={ring} done={total - remaining} total={total} ink={palette.onAccent} />
        ) : (
          <>
        <Circle cx={56} cy={56} r={R} fill="none" stroke={palette.onAccent} strokeOpacity={0.25} strokeWidth={5} />
        <Circle
          cx={56}
          cy={56}
          r={R}
          fill="none"
          stroke={palette.onAccent}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={`${CIRC} ${CIRC}`}
          strokeDashoffset={offset}
          transform="rotate(-90 56 56)"
        />
          </>
        )}
      </Svg>
      <View style={styles.center}>
        {done ? (
          <Animated.View testID="done-check" style={{ transform: [{ scale: pop }] }}>
            <Svg width={mark} height={mark} viewBox="0 0 24 24">
              <Circle cx={12} cy={12} r={11} fill={palette.onAccent} fillOpacity={0.16} />
              <Path d="M7.2 12.4l3.2 3.2 6.4-6.8" fill="none" stroke={palette.onAccent} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Animated.View>
        ) : word ? (
          <Text testID="counter-word" allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.word, { color: palette.onAccent, fontSize: Math.round(size * 0.24), lineHeight: Math.round(size * 0.36), maxWidth: Math.round(size * 0.8) }]}>
            {word}
          </Text>
        ) : parts ? (
          <Text testID="counter-sura" allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.word, { color: palette.onAccent, fontSize: Math.round(size * 0.22), lineHeight: Math.round(size * 0.36), maxWidth: Math.round(size * 0.8) }]}>
            {parts.name}
          </Text>
        ) : (
          <Text testID="remaining" allowFontScaling={false} style={[styles.count, { color: palette.onAccent, fontSize: Math.round(size * 0.3), lineHeight: Math.round(size * 0.42) }]}>
            {labels.num(up ? total - remaining : remaining)}
          </Text>
        )}
        {word ? null : <Text maxFontSizeMultiplier={1.1} numberOfLines={parts ? 1 : 2} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.hint, { color: palette.onAccent, fontSize: size < 100 ? 11 : 12, maxWidth: Math.round(size * 0.74) }]}>{done ? labels.done : parts ? parts.round : up && ofLabel ? ofLabel(labels.num(total)) : labels.tap}</Text>}
      </View>
    </Pressable>
  );
}

/** A point on the ring, clockwise from the top. */
const at = (a: number, r: number) => [56 + r * Math.sin(a), 56 - r * Math.cos(a)];
const arc = (a0: number, a1: number) => {
  const [x0, y0] = at(a0, R);
  const [x1, y1] = at(a1, R);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

/**
 * The ring in pieces (Mohamed, 16 Dec): «groups» a piece per count up to 33, then a piece per
 * 10, 100… with the current piece filling; «ticks» a piece per count (up to 100); «beads» up to
 * 33 beads that go round again, the next one larger.
 */
export function RingPieces({ kind, done, total, ink, now = false }: { kind: MisbahaRing; done: number; total: number; ink: string; /** The piece being said stands out from those to come. */ now?: boolean }) {
  if (kind === 'beads') {
    const n = Math.max(1, Math.min(total, 33));
    const lit = done >= total ? n : done % n;
    const r = Math.min(4.2, ((Math.PI * R) / n) * 0.62);
    return (
      <>
        {Array.from({ length: n }, (_, i) => {
          const [x, y] = at((i * 2 * Math.PI) / n, R);
          const next = i === lit;
          return <Circle key={i} testID="ring-piece" cx={x} cy={y} r={next ? r * 1.4 : r} fill={ink} fillOpacity={i < lit ? 1 : next ? 0.6 : 0.25} />;
        })}
      </>
    );
  }
  const per = kind === 'groups' ? countsPerPiece(total) : 1;
  const n = Math.max(1, Math.ceil(total / per));
  const step = (2 * Math.PI) / n;
  const gap = Math.min(0.14, step * 0.28);
  const lit = Math.floor(done / per);
  const part = per > 1 ? (done % per) / per : 0;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const a0 = i * step + gap / 2;
        const a1 = (i + 1) * step - gap / 2;
        return (
          <Path key={i} testID="ring-piece" d={arc(a0, a1)} fill="none" stroke={ink} strokeOpacity={i < lit ? 1 : now && i === lit ? 0.6 : 0.25} strokeWidth={5} />
        );
      })}
      {part > 0 && lit < n ? <Path d={arc(lit * step + gap / 2, lit * step + gap / 2 + (step - gap) * part)} fill="none" stroke={ink} strokeOpacity={0.7} strokeWidth={5} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  center: { alignItems: 'center', gap: 2 },
  count: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 40 },
  // Kept inside the circle (audit, 21 Dec: «Toque para contar» ran past a 72 pt counter): a width to shrink into.
  hint: { fontFamily: FONTS.regular, fontSize: 12, textAlign: 'center' },
  // Inside the circle in every language (audit, 21 Dec: «Commencer» ran past a 72 dp counter).
  word: { fontFamily: FONTS.bold, textAlign: 'center' },
});
