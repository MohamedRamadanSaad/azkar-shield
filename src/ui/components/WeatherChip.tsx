/**
 * The temperature in the next-prayer card (board e3adf02f): a small glassy chip with a drawn
 * picture of the sky now and the degrees. Its spoken label adds the day's high and low.
 *
 * The picture (board «weathericons», 21 Dec, design أ): a bright sun with its rays; a sun that is
 * not bright, a plain disc partly behind a small white cloud; white-grey or dark overcast; fog,
 * drizzle, rain, showers, snow, thunder; the moon at night, as it is tonight (art/moon). It moves softly from one sky to the next
 * (useSkyMorph). The same drawing as the widgets' (art/skyIcon).
 */
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { skyNodes, VIEW, type SkyNode, type SkyParams } from '../../art/skyIcon';
import type { MoonPhase } from '../../domain/sky';
import { weatherLook, type Weather, type WeatherLook } from '../../domain/weather';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { useSkyMorph } from '../useSkyMorph';
import { isRtl } from '../../domain/types';

/** The drawing's tree as react-native-svg shapes (the one-colour cut-out is for the widgets only). `id`: keeps its clip ids apart from another drawing's in the same picture. */
export function SkyShapes({ nodes, id = 'sk' }: { nodes: readonly SkyNode[]; id?: string }) {
  return <>{nodes.map((n, i) => shape(n, i, `${id}${i}`))}</>;
}

type MoonLook = Pick<MoonPhase, 'fraction' | 'limb'>;

function shape(n: SkyNode, key: number, path: string): React.ReactNode {
  switch (n.t) {
    case 'g':
      if (n.mask?.startsWith('def:')) return null;
      if (n.clip) {
        // The moon's seas, kept on its lit part.
        const clipId = `${path}c`;
        return (
          <G key={key} opacity={n.opacity}>
            <Defs>
              <ClipPath id={clipId}>
                <Path d={n.clip} />
              </ClipPath>
            </Defs>
            <G clipPath={`url(#${clipId})`}>{n.kids.map((k, i) => shape(k, i, `${path}-${i}`))}</G>
          </G>
        );
      }
      return (
        <G key={key} opacity={n.opacity}>
          {n.kids.map((k, i) => shape(k, i, `${path}-${i}`))}
        </G>
      );
    case 'circle':
      return <Circle key={key} cx={n.cx} cy={n.cy} r={n.r} fill={n.fill} stroke={n.stroke} strokeWidth={n.sw} opacity={n.opacity} />;
    case 'rect':
      return <Rect key={key} x={n.x} y={n.y} width={n.w} height={n.h} rx={n.rx} fill={n.fill} stroke={n.stroke} strokeWidth={n.sw} />;
    case 'path':
      return <Path key={key} d={n.d} fill={n.fill ?? 'none'} stroke={n.stroke} strokeWidth={n.sw} strokeLinecap={n.cap ? 'round' : undefined} strokeLinejoin={n.cap ? 'round' : undefined} opacity={n.opacity} />;
  }
}

/** A still picture of `params` (the morph gives the numbers; `surface`: the card under it). */
export function SkyPicture({ params, night, surface = 'dark', size = 18, moon }: { params: SkyParams; night: boolean; surface?: 'dark' | 'light'; size?: number; moon?: MoonLook }) {
  return (
    <Svg width={size} height={size} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}`}>
      <SkyShapes nodes={skyNodes(params, { night, surface, moon })} />
    </Svg>
  );
}

/** The sky's picture, moving softly to a new one when the weather changes. */
export function WeatherPicture({ look, surface = 'dark', size = 18, moon }: { look: WeatherLook; surface?: 'dark' | 'light'; size?: number; moon?: MoonLook }) {
  const params = useSkyMorph(look);
  return <SkyPicture params={params} night={look.night} surface={surface} size={size} moon={moon} />;
}

/**
 * compact: the picture and the degrees only (narrow phones; the word is in the spoken label). `room`:
 * the width the chip has; the word is left out where it would not fit whole («Partly cloudy» on a 360 phone).
 */
export function WeatherChip({ w, ink, compact = false, day, surface = 'dark', room, moon }: { w: Weather; ink: string; compact?: boolean; day?: boolean; surface?: 'dark' | 'light'; room?: number; moon?: MoonLook }) {
  const { t, f, lang } = useUi();
  const { fontScale } = useWindowDimensions();
  const look = weatherLook(w.code, day ?? w.day, w.clouds);
  const kind = look.kind;
  const deg = (n: number) => `${f.num(n)}°`;
  // About half an em a letter (a little less in Arabic), at the text's size as the phone scales it.
  const fs = Math.min(fontScale || 1, 1.15);
  const word = t.settings.weatherKinds[kind];
  const need = 44 + deg(w.temp).length * 13.5 * 0.62 * fs + word.length * 12 * (isRtl(lang) ? 0.42 : 0.5) * fs;
  const short = compact || (room !== undefined && need > room);
  return (
    <View
      testID="weather-chip"
      accessible
      accessibilityLabel={t.settings.weatherA11y(deg(w.temp), t.settings.weatherKinds[kind], deg(w.max), deg(w.min))}
      style={styles.chip}
    >
      <WeatherPicture look={look} surface={surface} moon={moon} />
      <Text testID="weather-temp" maxFontSizeMultiplier={1.15} style={[styles.temp, { color: ink }]}>
        {deg(w.temp)}
      </Text>
      {short ? null : (
        <Text maxFontSizeMultiplier={1.15} numberOfLines={1} style={[styles.kind, { color: ink }]}>
          {t.settings.weatherKinds[kind]}
        </Text>
      )}
    </View>
  );
}

/**
 * Beside a prayer in «مواقيت اليوم» (Mohamed, 21 Dec, design أ): the sky and the degrees forecast
 * for that prayer's hour, in the row's empty middle. Sun or moon by day or night at that hour.
 */
export function HourChip({ temp, look, ink, surface, dim, testID, label, moon }: { temp: number; look: WeatherLook; ink: string; surface: 'dark' | 'light'; dim?: boolean; testID?: string; label: string; moon?: MoonLook }) {
  const { f } = useUi();
  return (
    <View testID={testID} accessible accessibilityLabel={label} style={[styles.hour, dim && styles.dim]}>
      <WeatherPicture look={look} surface={surface} size={18} moon={moon} />
      <Text maxFontSizeMultiplier={1.3} style={[styles.hourTemp, { color: ink }]}>{`${f.num(temp)}°`}</Text>
    </View>
  );
}

/** The room a reading takes, with no picture drawn: a column's width comes from its longest one. */
export const HourRoom = ({ text }: { text: string }) => (
  <View style={styles.hour}>
    <View style={styles.hourPicture} />
    <Text maxFontSizeMultiplier={1.3} style={styles.hourTemp}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  hourPicture: { width: 18 },
  hour: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dim: { opacity: 0.55 },
  hourTemp: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: 999, paddingVertical: 2, paddingStart: 6, paddingEnd: 10, backgroundColor: 'rgba(255,255,255,0.16)', marginTop: 4, flexShrink: 1 },
  temp: { fontFamily: FONTS.bold, fontSize: 13.5, lineHeight: 20 },
  kind: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18, opacity: 0.85, flexShrink: 1 },
});
