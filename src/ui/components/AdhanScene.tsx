/**
 * The picture behind the adhan screen: the sky of the prayer (dawn, noon, afternoon, sunset,
 * night) and the muezzin's mosque drawn as a silhouette against it: the Haram with the Kaaba,
 * the Prophet's Mosque with the green dome, a Cairo mosque with its domes and pencil minarets,
 * or a plain mosque. Drawn, not photographed: nothing to license and almost nothing to download.
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { SKIES, type MosqueScene } from '../../domain/adhanScreen';
import type { PrayerId } from '../../domain/types';

/** Mosque drawings are in a 450 × 420 box, standing on its bottom edge. */
const W = 450;
const H = 420;

function minaret(x: number, top: number, width: number, key: string, ink: string, cap: 'cone' | 'bulb' | 'pencil') {
  const base = H - 80;
  const w = width;
  const capPath =
    cap === 'cone' ? `M${x} ${top} L${x + w / 2} ${top - w * 2.8} L${x + w} ${top}Z`
    : cap === 'bulb' ? `M${x} ${top} Q${x + w / 2} ${top - w * 2.6} ${x + w} ${top}Z`
    : `M${x + w * 0.15} ${top} L${x + w / 2} ${top - w * 3.6} L${x + w * 0.85} ${top}Z`;
  return (
    <G key={key} fill={ink}>
      <Rect x={x} y={top} width={w} height={base - top} />
      <Rect x={x - w * 0.3} y={top + (base - top) * 0.25} width={w * 1.6} height={w * 0.55} />
      <Rect x={x - w * 0.3} y={top + (base - top) * 0.55} width={w * 1.6} height={w * 0.55} />
      <Path d={capPath} />
      <Circle cx={x + w / 2} cy={top - (cap === 'pencil' ? w * 3.6 : w * 2.8) - 3} r={w * 0.2} />
    </G>
  );
}

function arches(y: number, from: number, to: number, step: number, color: string, opacity: number) {
  const d: string[] = [];
  for (let x = from; x < to; x += step) d.push(`M${x} ${y} v-16 a9 9 0 0 1 18 0 v16z`);
  return <Path d={d.join(' ')} fill={color} opacity={opacity} />;
}

/** The Kaaba in the middle of the courtyard, the arcades and minarets of the Haram around it. */
function Haram({ ink }: { ink: string }) {
  return (
    <G>
      {[18, 66, 114, 322, 370, 418].map((x) => minaret(x, 50, 14, `m${x}`, ink, 'cone'))}
      <Rect x={0} y={200} width={W} height={110} fill={ink} />
      {arches(250, 8, 444, 26, '#f3d79a', 0.5)}
      {arches(296, 8, 444, 26, '#f3d79a', 0.35)}
      <Rect x={0} y={310} width={W} height={H - 310} fill="#e9dcc0" opacity={0.18} />
      <Rect x={0} y={380} width={W} height={H - 380} fill={ink} />
      <Rect x={170} y={250} width={110} height={120} fill="#05070c" stroke="#c9a24a" strokeWidth={1.5} strokeOpacity={0.5} />
      <Rect x={170} y={274} width={110} height={11} fill="#c9a24a" />
      <Rect x={244} y={318} width={16} height={36} fill="#c9a24a" opacity={0.75} />
    </G>
  );
}

function Madinah({ ink }: { ink: string }) {
  return (
    <G>
      {[30, 120, 404].map((x) => minaret(x, 60, 16, `m${x}`, ink, 'bulb'))}
      <Rect x={0} y={270} width={W} height={H - 270} fill={ink} />
      <Path d="M40 300 q45 -40 90 0z M150 300 q45 -40 90 0z" fill={ink} />
      <Rect x={262} y={180} width={70} height={95} fill={ink} />
      <Path d="M250 190 Q297 90 344 190 Z" fill="#1f7a4d" />
      <Rect x={292} y={92} width={10} height={20} fill="#c9a24a" />
      <Circle cx={297} cy={88} r={5} fill="#c9a24a" />
      {arches(330, 14, 440, 30, '#f3d79a', 0.45)}
    </G>
  );
}

function Egypt({ ink }: { ink: string }) {
  return (
    <G>
      {minaret(70, 30, 15, 'm1', ink, 'pencil')}
      {minaret(365, 30, 15, 'm2', ink, 'pencil')}
      <Rect x={0} y={250} width={W} height={H - 250} fill={ink} />
      <Rect x={150} y={180} width={150} height={80} fill={ink} />
      <Path d="M140 190 Q225 40 310 190 Z" fill={ink} />
      <Path d="M90 255 Q130 190 170 255 Z M280 255 Q320 190 360 255 Z" fill={ink} />
      <Rect x={222} y={58} width={6} height={20} fill={ink} />
      <Circle cx={225} cy={54} r={5} fill={ink} />
      {arches(300, 12, 440, 26, '#f3d79a', 0.45)}
    </G>
  );
}

function Plain({ ink }: { ink: string }) {
  return (
    <G>
      {minaret(110, 70, 16, 'm1', ink, 'cone')}
      {minaret(324, 70, 16, 'm2', ink, 'cone')}
      <Rect x={0} y={280} width={W} height={H - 280} fill={ink} />
      <Rect x={160} y={200} width={130} height={90} fill={ink} />
      <Path d="M150 210 Q225 80 300 210 Z" fill={ink} />
      {arches(320, 20, 440, 32, '#f3d79a', 0.4)}
    </G>
  );
}

const MOSQUES: Record<MosqueScene, (p: { ink: string }) => React.JSX.Element> = { haram: Haram, madinah: Madinah, egypt: Egypt, plain: Plain };

/** Fixed star field, the same every time (0–1 of the sky). */
const STARS = Array.from({ length: 36 }, (_, i) => ({ x: ((i * 97) % 389) / 389, y: ((i * 53) % 233) / 233, r: (i % 3) * 0.5 + 0.8, o: 0.3 + (i % 5) / 10 }));

interface Props {
  readonly prayer: PrayerId;
  readonly scene: MosqueScene;
  readonly width: number;
  readonly height: number;
  /** Where the words above end and the words below begin: the mosque stands between, never under text. */
  readonly top: number;
  readonly foot: number;
}

/** Below this much room the mosque is left out rather than drawn too small or under the words. */
const MIN_MOSQUE = 72;

export const AdhanScene = memo(function AdhanScene({ prayer, scene, width, height, top, foot }: Props) {
  const sky = SKIES[prayer];
  const Mosque = MOSQUES[scene];
  const room = foot - top;
  const mosqueH = Math.min(room, width * ((H + 60) / W));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID={`adhan-scene-${scene}-${prayer}${room >= MIN_MOSQUE ? '' : '-sky'}`}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            {sky.stops.map(([o, c]) => (
              <Stop key={o} offset={o} stopColor={c} />
            ))}
          </LinearGradient>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor="#050a19" stopOpacity={0.5} />
            <Stop offset={1} stopColor="#050a19" stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={sky.ink} stopOpacity={0} />
            <Stop offset={1} stopColor={sky.ink} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={foot} fill="url(#sky)" />
        {sky.stars ? STARS.map((s, i) => <Circle key={i} cx={s.x * width} cy={s.y * foot * 0.7} r={s.r} fill="#fff" opacity={s.o} />) : null}
        {sky.orb ? <Circle cx={sky.orb.x * width} cy={sky.orb.y * foot} r={sky.orb.r * width} fill={sky.orb.color} opacity={0.95} /> : null}
        {room >= MIN_MOSQUE ? (
          <Svg x={0} y={foot - mosqueH} width={width} height={mosqueH} viewBox={`0 -60 ${W} ${H + 60}`} preserveAspectRatio="xMidYMax meet">
            <Mosque ink={sky.ink} />
          </Svg>
        ) : (
          <Rect x={0} y={foot - 28} width={width} height={28} fill="url(#fade)" />
        )}
        <Rect x={0} y={foot - 1} width={width} height={height - foot + 1} fill={sky.ink} />
        <Rect x={0} y={0} width={width} height={Math.min(foot, 120)} fill="url(#shade)" />
      </Svg>
    </View>
  );
});
