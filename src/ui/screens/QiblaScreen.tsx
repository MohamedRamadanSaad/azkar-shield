/**
 * Qibla compass. The dial turns with the phone so that north on the dial
 * points to true north; the Kaaba marker sits at the Qibla bearing; the fixed
 * pointer at the top is where the phone faces. The sensor runs only while this
 * screen is open and the app is in the foreground.
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { compassPoint, distanceToKaabaKm, isAligned, normalize, qiblaBearing, relativeQibla, smoothHeading } from '../../domain/qibla';
import type { DeviceLocation } from '../../domain/types';
import type { HeadingReading, HeadingSource } from '../../services/heading';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { FONTS, GOLD, softCard } from '../theme';
import { locationLabel, useUi } from '../useUi';

interface Props {
  heading?: HeadingSource;
  onRequestLocation: () => Promise<DeviceLocation | null>;
}

const DIAL = 280;
const R = DIAL / 2;

/** Changes smaller than this are sensor noise; skipping them keeps the dial still when the phone is. */
const JITTER_DEG = 0.3;
/** About one sensor interval: each glide ends as the next reading arrives. */
const GLIDE_MS = 120;

export function QiblaScreen({ heading }: Props) {
  const { settings } = useApp();
  const { t, f, tokens: c } = useUi();
  const bearing = useMemo(() => qiblaBearing(settings.location), [settings.location]);
  const km = useMemo(() => Math.round(distanceToKaabaKm(settings.location)), [settings.location]);
  const [reading, setReading] = useState<{ heading: number; magnetic: boolean; accuracy: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;
  const smooth = useRef<number | null>(null);
  const unwrapped = useRef(0);
  const shown = useRef(0);

  useEffect(() => {
    if (!heading) return undefined;
    let stop: (() => void) | null = null;
    let alive = true;
    const onReading = (r: HeadingReading) => {
      const raw = r.trueHeading ?? r.magHeading;
      const prev = smooth.current;
      const next = smoothHeading(prev, raw);
      // Unwrap so the dial turns the short way across north.
      unwrapped.current += prev === null ? next : relativeQibla(prev, next);
      smooth.current = next;
      // Glide to the new angle on the UI thread between sensor samples, so the
      // dial moves continuously instead of jumping sample to sample. Moves
      // smaller than the noise floor are left out so a still phone stays still.
      if (prev === null) {
        rotation.setValue(-unwrapped.current);
        shown.current = unwrapped.current;
      } else if (Math.abs(unwrapped.current - shown.current) >= JITTER_DEG) {
        shown.current = unwrapped.current;
        Animated.timing(rotation, { toValue: -unwrapped.current, duration: GLIDE_MS, easing: Easing.linear, useNativeDriver: true }).start();
      }
      setReading((old) => {
        const rounded = Math.round(next);
        if (old && old.heading === rounded && old.accuracy === r.accuracy && old.magnetic === (r.trueHeading === null)) return old;
        return { heading: rounded, magnetic: r.trueHeading === null, accuracy: r.accuracy };
      });
    };
    const start = () => {
      heading
        .watch(onReading)
        .then((s) => {
          if (alive) stop = s;
          else s();
        })
        .catch(() => alive && setFailed(true));
    };
    start();
    const sub = AppState.addEventListener?.('change', (s) => {
      if (s === 'active' && !stop) start();
      if (s !== 'active' && stop) {
        stop();
        stop = null;
      }
    });
    return () => {
      alive = false;
      stop?.();
      sub?.remove();
    };
  }, [heading, rotation]);

  const rel = reading ? relativeQibla(reading.heading, bearing) : 0;
  const aligned = reading ? isAligned(reading.heading, bearing) : false;
  const guidance = !reading ? (failed || !heading ? t.qibla.noSensor : t.qibla.starting) : aligned ? t.qibla.aligned : rel > 0 ? t.qibla.turnRight(f.num(Math.round(rel))) : t.qibla.turnLeft(f.num(Math.round(-rel)));
  const spin = rotation.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'], extrapolate: 'extend' });

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]} testID="qibla-screen">
      <View style={styles.stats}>
        <Stat label={t.qibla.heading} value={reading ? `${f.num(reading.heading)}°` : '—'} color={c} testID="qibla-heading" />
        <Stat label={t.qibla.kaaba} value={`${f.num(Math.round(bearing))}°`} color={c} big testID="qibla-bearing" />
        <Stat label="" value={compassPoint(bearing)} color={c} testID="qibla-point" />
      </View>

      <View style={styles.dialWrap}>
        <View style={[styles.pointer, { backgroundColor: aligned ? GOLD.base : c.ink }]} />
        <Animated.View testID="qibla-dial" style={{ width: DIAL, height: DIAL, transform: [{ rotate: spin }] }}>
          <Dial bearing={bearing} ink={c.ink} muted={c.muted} ring={c.card} accent={aligned ? GOLD.base : c.accent} />
        </Animated.View>
      </View>

      <View style={[softCard(c, 20), styles.info, aligned && { backgroundColor: c.highlightRow }]}>
        <Text testID="qibla-guidance" style={[styles.guidance, { color: c.ink }]}>{guidance}</Text>
        <Text style={[styles.small, { color: c.muted }]}>{`${f.num(Math.round(bearing))}° ${t.qibla.trueNorth}`}</Text>
        <Text testID="qibla-distance" style={[styles.small, { color: c.muted }]}>{t.qibla.distance(f.num(km.toLocaleString('en-US')))}</Text>
        <View style={styles.place}>
          <Icon name="pin" size={16} color={c.muted} />
          <Text style={[styles.small, { color: c.muted }]}>{locationLabel(settings)}</Text>
        </View>
        {reading && reading.accuracy < 2 ? <Text testID="qibla-calibrate" style={[styles.hint, { color: c.accent }]}>{t.qibla.calibrate}</Text> : null}
        {reading?.magnetic ? <Text testID="qibla-magnetic" style={[styles.hint, { color: c.muted }]}>{t.qibla.magnetic}</Text> : null}
        <Text style={[styles.hint, { color: c.muted }]}>{t.qibla.flat}</Text>
      </View>
    </View>
  );
}

function Stat({ label, value, color: c, big = false, testID }: { label: string; value: string; color: { ink: string; muted: string }; big?: boolean; testID: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statLabel, { color: c.muted }]}>{label}</Text>
      <Text testID={testID} style={[big ? styles.statBig : styles.statValue, { color: c.ink }]}>{value}</Text>
    </View>
  );
}

/**
 * Compass face: ticks every 5°, numbers every 30°, cardinal letters and the
 * Kaaba at the Qibla bearing. Memoised: it only redraws when its colours or the
 * bearing change, never on heading updates (the rotation is a native transform).
 */
const Dial = memo(DialFace);

function DialFace({ bearing, ink, muted, ring, accent }: { bearing: number; ink: string; muted: string; ring: string; accent: string }) {
  const ticks = [];
  for (let a = 0; a < 360; a += 5) {
    const long = a % 30 === 0;
    ticks.push(<Line key={a} x1={R} y1={10} x2={R} y2={long ? 26 : 18} stroke={long ? ink : muted} strokeWidth={long ? 2 : 1} transform={`rotate(${a} ${R} ${R})`} />);
  }
  const labels = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
    <SvgText key={a} x={R} y={42} fill={muted} fontSize={11} textAnchor="middle" transform={`rotate(${a} ${R} ${R})`}>
      {String(a)}
    </SvgText>
  ));
  const cardinals = (['N', 'E', 'S', 'W'] as const).map((l, i) => (
    <SvgText key={l} x={R} y={70} fill={l === 'N' ? '#D9534F' : ink} fontSize={20} fontWeight="700" textAnchor="middle" transform={`rotate(${i * 90} ${R} ${R})`}>
      {l}
    </SvgText>
  ));
  const b = normalize(bearing);
  return (
    <Svg width={DIAL} height={DIAL}>
      <Circle cx={R} cy={R} r={R - 2} fill={ring} />
      <Circle cx={R} cy={R} r={R - 48} fill="none" stroke={muted} strokeOpacity={0.25} strokeWidth={1} />
      {ticks}
      {labels}
      {cardinals}
      <G transform={`rotate(${b} ${R} ${R})`}>
        <Line x1={R} y1={R} x2={R} y2={60} stroke={accent} strokeWidth={3} strokeLinecap="round" />
        <G transform={`translate(${R - 13} 2)`}>
          <Path d="M2 8 13 3l11 5v12l-11 5L2 20z" fill="#1B1B1B" stroke={GOLD.base} strokeWidth={1.5} strokeLinejoin="round" />
          <Path d="M2 11l11 5 11-5" fill="none" stroke={GOLD.base} strokeWidth={1.5} />
        </G>
      </G>
      <Circle cx={R} cy={R} r={6} fill={accent} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 4, gap: 14 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  stat: { alignItems: 'center', minWidth: 80 },
  statLabel: { fontFamily: FONTS.regular, fontSize: 13 },
  statValue: { fontFamily: FONTS.bold, fontSize: 20 },
  statBig: { fontFamily: FONTS.bold, fontSize: 40 },
  dialWrap: { alignItems: 'center', justifyContent: 'center', paddingTop: 14 },
  pointer: { position: 'absolute', top: 0, width: 4, height: 28, borderRadius: 2, zIndex: 2 },
  info: { padding: 16, gap: 6, alignItems: 'center' },
  guidance: { fontFamily: FONTS.bold, fontSize: 18 },
  small: { fontFamily: FONTS.regular, fontSize: 13 },
  hint: { fontFamily: FONTS.regular, fontSize: 12, textAlign: 'center' },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
