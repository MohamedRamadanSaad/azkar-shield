/**
 * Qibla, in two views:
 *   Compass: the dial turns with the phone so that north on the dial points to
 *     true north; the Kaaba sits at the Qibla bearing; the fixed pointer at the
 *     top is where the phone faces. A spirit level in the middle shows whether
 *     the phone is flat (a tilted phone reads the compass wrong).
 *   Map: where you are relative to Makkah, with the great-circle line the
 *     bearing follows, and a blue dot whose cone turns with the phone.
 * Sensors run only while this screen is open and the app is in the foreground.
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { WORLD_RINGS, WORLD_SCALE } from '../../data/world';
import { compassPoint, distanceToKaabaKm, isAligned, levelBubble, normalize, qiblaBearing, relativeQibla, smoothHeading } from '../../domain/qibla';
import { KAABA_POINT, fitFrame, greatCircle, project, ringsPath } from '../../domain/qiblaMap';
import type { Coordinates, DeviceLocation } from '../../domain/types';
import type { HeadingReading, HeadingSource } from '../../services/heading';
import type { TiltSource } from '../../services/tilt';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { KaabaMark } from '../components/KaabaMark';
import { Segmented } from '../components/Segmented';
import { FONTS, GOLD, softCard, type Tokens } from '../theme';
import { locationLabel, useUi } from '../useUi';

interface Props {
  heading?: HeadingSource;
  tilt?: TiltSource;
  onRequestLocation: () => Promise<DeviceLocation | null>;
}

type View_ = 'compass' | 'map';

const DIAL = 280;
const R = DIAL / 2;

/** Changes smaller than this are sensor noise; skipping them keeps the dial still when the phone is. */
const JITTER_DEG = 0.3;
/** About one sensor interval: each glide ends as the next reading arrives. */
const GLIDE_MS = 120;

/**
 * The phone's heading, unwrapped (it keeps counting past 360 so turns take the
 * short way across north), handed to whatever is on screen and turning.
 */
interface HeadingFeed {
  current(): number | null;
  subscribe(fn: (deg: number, glide: boolean) => void): () => void;
}

function createFeed(): HeadingFeed & { emit(deg: number, glide: boolean): void } {
  let last: number | null = null;
  const fns = new Set<(deg: number, glide: boolean) => void>();
  return {
    current: () => last,
    subscribe(fn) {
      fns.add(fn);
      return () => fns.delete(fn);
    },
    emit(deg, glide) {
      last = deg;
      fns.forEach((fn) => fn(deg, glide));
    },
  };
}

/**
 * A rotation that follows the heading (sign -1 turns against the phone, like a
 * compass dial). Each turning view owns its value, made when the view mounts:
 * on Android a view mounted after a value is already driven natively is never
 * connected to it and stays still — this is why the map cone was frozen.
 */
function useHeadingSpin(feed: HeadingFeed, sign: 1 | -1) {
  const value = useRef(new Animated.Value(sign * (feed.current() ?? 0))).current;
  useEffect(
    () =>
      feed.subscribe((deg, glide) => {
        if (glide) Animated.timing(value, { toValue: sign * deg, duration: GLIDE_MS, easing: Easing.linear, useNativeDriver: true }).start();
        else value.setValue(sign * deg);
      }),
    [feed, value, sign],
  );
  return useMemo(() => value.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'], extrapolate: 'extend' }), [value]);
}

export function QiblaScreen({ heading, tilt }: Props) {
  const { settings } = useApp();
  const { t, f, tokens: c } = useUi();
  const [view, setView] = useState<View_>('compass');
  const bearing = useMemo(() => qiblaBearing(settings.location), [settings.location]);
  const km = useMemo(() => Math.round(distanceToKaabaKm(settings.location)), [settings.location]);
  const [reading, setReading] = useState<{ heading: number; magnetic: boolean; accuracy: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const feed = useRef(createFeed()).current;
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
        shown.current = unwrapped.current;
        feed.emit(unwrapped.current, false);
      } else if (Math.abs(unwrapped.current - shown.current) >= JITTER_DEG) {
        shown.current = unwrapped.current;
        feed.emit(unwrapped.current, true);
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
  }, [heading, feed]);

  const rel = reading ? relativeQibla(reading.heading, bearing) : 0;
  const aligned = reading ? isAligned(reading.heading, bearing) : false;
  const guidance = !reading ? (failed || !heading ? t.qibla.noSensor : t.qibla.starting) : aligned ? t.qibla.aligned : rel > 0 ? t.qibla.turnRight(f.num(Math.round(rel))) : t.qibla.turnLeft(f.num(Math.round(-rel)));

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]} testID="qibla-screen">
      <View style={styles.viewToggle}>
        <Segmented
          testID="qibla-view"
          label={t.qibla.viewsA11y}
          value={view}
          onChange={setView}
          options={[{ value: 'compass', label: t.qibla.views.compass }, { value: 'map', label: t.qibla.views.map }]}
          colors={{ track: c.card, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
          compact
        />
      </View>
      {view === 'map' ? (
        <QiblaMapView
          from={settings.location}
          tokens={c}
          feed={feed}
          label={t.qibla.mapA11y(f.num(km.toLocaleString('en-US')), f.num(Math.round(bearing)))}
          youLabel={t.qibla.you}
          makkahLabel={t.qibla.makkah}
          footer={`${t.qibla.distance(f.num(km.toLocaleString('en-US')))}، ${f.num(Math.round(bearing))}° ${t.qibla.trueNorth}`}
          note={t.qibla.mapNote}
        />
      ) : (
      <>
      <View style={styles.stats}>
        <Stat label={t.qibla.heading} value={reading ? `${f.num(reading.heading)}°` : '—'} color={c} testID="qibla-heading" />
        <Stat label={t.qibla.kaaba} value={`${f.num(Math.round(bearing))}°`} color={c} big testID="qibla-bearing" />
        <Stat label="" value={compassPoint(bearing)} color={c} testID="qibla-point" />
      </View>

      <View style={styles.dialWrap}>
        <View style={[styles.pointer, { backgroundColor: aligned ? GOLD.base : c.ink }]} />
        <TurningDial feed={feed} bearing={bearing} ink={c.ink} muted={c.muted} ring={c.card} accent={aligned ? GOLD.base : c.accent} />
        <Level tilt={tilt} tokens={c} okLabel={t.qibla.levelOk} tiltLabel={t.qibla.levelTilt} />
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
      </>
      )}
    </View>
  );
}

const LEVEL_R = 34;

/**
 * Spirit level over the dial's centre: a crosshair in a ring and a bubble that
 * floats to the raised side; ring and bubble turn green when the phone is flat.
 * Glides between readings on the native driver.
 */
function Level({ tilt, tokens: c, okLabel, tiltLabel }: { tilt?: TiltSource; tokens: Tokens; okLabel: string; tiltLabel: string }) {
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [level, setLevel] = useState(false);
  useEffect(() => {
    if (!tilt) return undefined;
    let stop: (() => void) | null = tilt.watch(({ x, y }) => {
      const b = levelBubble(x, y, LEVEL_R - 9);
      Animated.timing(pos, { toValue: { x: b.dx, y: b.dy }, duration: 90, easing: Easing.linear, useNativeDriver: true }).start();
      setLevel((old) => (old === b.level ? old : b.level));
    });
    const sub = AppState.addEventListener?.('change', (st) => {
      if (st !== 'active' && stop) {
        stop();
        stop = null;
      }
    });
    return () => {
      stop?.();
      sub?.remove();
    };
  }, [tilt, pos]);
  if (!tilt) return null;
  const ok = '#2E9E6A';
  const ring = level ? ok : c.muted;
  return (
    <View pointerEvents="none" style={styles.level} testID="qibla-level" accessible accessibilityLabel={level ? okLabel : tiltLabel} accessibilityState={{ checked: level }}>
      <Svg width={LEVEL_R * 2} height={LEVEL_R * 2} style={StyleSheet.absoluteFill}>
        <Circle cx={LEVEL_R} cy={LEVEL_R} r={LEVEL_R - 2} fill={c.card} fillOpacity={0.9} stroke={ring} strokeWidth={1.5} />
        <Line x1={LEVEL_R} y1={8} x2={LEVEL_R} y2={LEVEL_R * 2 - 8} stroke={ring} strokeWidth={1.2} />
        <Line x1={8} y1={LEVEL_R} x2={LEVEL_R * 2 - 8} y2={LEVEL_R} stroke={ring} strokeWidth={1.2} />
        <Circle cx={LEVEL_R} cy={LEVEL_R} r={9} fill="none" stroke={ring} strokeOpacity={0.6} strokeWidth={1} />
      </Svg>
      <Animated.View style={[styles.bubble, { backgroundColor: level ? ok : GOLD.base, transform: pos.getTranslateTransform() }]} />
    </View>
  );
}

const MAP_H = 420;
const CONE = 110;

/**
 * Where you are relative to Makkah: land and borders (Natural Earth, offline),
 * the great-circle line to the Kaaba, our Kaaba mark, and a blue location dot
 * with a heading cone that turns with the phone, map north up.
 */
function QiblaMap({ from, tokens: c, feed, label, youLabel, makkahLabel, footer, note }: { from: Coordinates; tokens: Tokens; feed: HeadingFeed; label: string; youLabel: string; makkahLabel: string; footer: string; note: string }) {
  const [w, setW] = useState(0);
  const dark = c.mode === 'dark';
  const colors = dark ? { sea: '#0F1D29', land: '#1D2934', border: '#34495C', label: '#E6ECF2' } : { sea: '#DCEBF2', land: '#F7F4EC', border: '#C9C2B2', label: '#2A3440' };
  const frame = useMemo(() => (w ? fitFrame(from, KAABA_POINT, w, MAP_H) : null), [w, from]);
  const land = useMemo(() => (frame ? ringsPath(frame, WORLD_RINGS, WORLD_SCALE) : ''), [frame]);
  const route = useMemo(
    () => (frame ? greatCircle(from, KAABA_POINT).map((p, i) => { const q = project(frame, p); return `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }).join('') : ''),
    [frame, from],
  );
  const you = frame ? project(frame, from) : null;
  const makkah = frame ? project(frame, KAABA_POINT) : null;
  // The cone points where the phone faces.
  const spin = useHeadingSpin(feed, 1);
  return (
    <View style={styles.mapWrap}>
      <View testID="qibla-map" accessible accessibilityLabel={label} style={[styles.map, { backgroundColor: colors.sea }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {frame && you && makkah ? (
          <>
            <Svg width={frame.width} height={MAP_H}>
              <Rect width={frame.width} height={MAP_H} fill={colors.sea} />
              <Path d={land} fill={colors.land} stroke={colors.border} strokeWidth={0.8} strokeLinejoin="round" />
              <Path d={route} stroke={GOLD.deep} strokeWidth={2.6} strokeDasharray="7 6" strokeLinecap="round" fill="none" />
            </Svg>
            {/* Place names are native Text: SVG text does not join Arabic letters on Android. */}
            <Text pointerEvents="none" testID="qibla-makkah-label" numberOfLines={1} style={[styles.mapLabel, styles.mapLabelBold, { color: colors.label, left: makkah.x - LABEL_W / 2, top: makkah.y + 14 }]}>
              {makkahLabel}
            </Text>
            <Text pointerEvents="none" testID="qibla-you-label" numberOfLines={1} style={[styles.mapLabel, { color: colors.label, left: you.x - LABEL_W / 2, top: you.y + 12 }]}>
              {youLabel}
            </Text>
            <Animated.View pointerEvents="none" testID="qibla-cone" style={[styles.cone, { left: you.x - CONE / 2, top: you.y - CONE / 2, transform: [{ rotate: spin }] }]}>
              <Svg width={CONE} height={CONE}>
                <Defs>
                  <RadialGradient id="cone" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor="#2F7BFF" stopOpacity={0.55} />
                    <Stop offset="1" stopColor="#2F7BFF" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                {/* a 60° fan pointing up (north on the map when the phone faces north) */}
                <Path d={`M${CONE / 2} ${CONE / 2} L${CONE / 2 - 27.5} ${CONE / 2 - 47.6} A55 55 0 0 1 ${CONE / 2 + 27.5} ${CONE / 2 - 47.6} Z`} fill="url(#cone)" />
              </Svg>
            </Animated.View>
            <View pointerEvents="none" style={[styles.dot, { left: you.x - 9, top: you.y - 9 }]} testID="qibla-you" />
            <View pointerEvents="none" style={[styles.kaaba, { left: makkah.x - 14, top: makkah.y - 14 }]}>
              <KaabaMark size={28} testID="qibla-makkah" />
            </View>
          </>
        ) : null}
      </View>
      <View style={[softCard(c, 20), styles.info]}>
        <Text testID="qibla-map-footer" style={[styles.guidance, { color: c.ink }]}>{footer}</Text>
        <Text style={[styles.hint, { color: c.muted }]}>{note}</Text>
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
 * Memoised so heading updates never re-render it: a React commit would put the
 * cone's transform back to the last value JS knew, and the cone would look stuck.
 */
const QiblaMapView = memo(QiblaMap);

/**
 * Compass face: ticks every 5°, numbers every 30°, cardinal letters and the
 * Kaaba at the Qibla bearing. Memoised: it only redraws when its colours or the
 * bearing change, never on heading updates (the rotation is a native transform).
 */
const Dial = memo(DialFace);

/** The dial, turned against the phone so its north stays on true north. */
const TurningDial = memo(function TurningDial({ feed, ...face }: { feed: HeadingFeed; bearing: number; ink: string; muted: string; ring: string; accent: string }) {
  const spin = useHeadingSpin(feed, -1);
  return (
    <Animated.View testID="qibla-dial" style={{ width: DIAL, height: DIAL, transform: [{ rotate: spin }] }}>
      <Dial {...face} />
    </Animated.View>
  );
});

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
        {/* Our Kaaba mark (same drawing as KaabaMark), upright at the bearing. */}
        <G transform={`translate(${R - 13} 1) scale(1.08)`}>
          <Rect x={1.5} y={2.5} width={21} height={19} rx={3.5} fill="#FFFFFF" opacity={0.85} />
          <Rect x={3} y={4} width={18} height={16} rx={2.2} fill="#151515" />
          <Rect x={3} y={7.2} width={18} height={2.6} fill={GOLD.base} />
          <Path d="M13.6 20v-6.2a1.9 1.9 0 0 1 3.8 0V20z" fill={GOLD.base} />
        </G>
      </G>
    </Svg>
  );
}

/** Width of a place name under its marker on the map. */
const LABEL_W = 150;

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 4, gap: 14 },
  viewToggle: { alignItems: 'center' },
  level: { position: 'absolute', width: LEVEL_R * 2, height: LEVEL_R * 2, top: 14 + DIAL / 2 - LEVEL_R, alignItems: 'center', justifyContent: 'center' },
  bubble: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#FFFFFF' },
  mapWrap: { flex: 1, gap: 12 },
  // The map is a picture: positions are physical, so it always lays out left to right.
  map: { height: MAP_H, borderRadius: 20, overflow: 'hidden', direction: 'ltr' },
  cone: { position: 'absolute', width: CONE, height: CONE },
  mapLabel: { position: 'absolute', width: LABEL_W, textAlign: 'center', fontFamily: FONTS.regular, fontSize: 13, writingDirection: 'auto' },
  mapLabelBold: { fontFamily: FONTS.bold },
  dot: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: '#2F7BFF', borderWidth: 3, borderColor: '#FFFFFF' },
  kaaba: { position: 'absolute', width: 28, height: 28 },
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
