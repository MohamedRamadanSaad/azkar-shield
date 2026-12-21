/**
 * The temperature in the next-prayer card (board e3adf02f): a small glassy chip with a drawn
 * picture of the sky now (sun, moon, clouds, rain…) and the degrees. Its spoken label adds the
 * day's high and low.
 */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { weatherKind, type Weather, type WeatherKind } from '../../domain/weather';
import { FONTS } from '../theme';
import { useUi } from '../useUi';

const SUN = '#FCD34D';
const CLOUD = '#FFFFFF';
const DROP = '#93C5FD';

/** cloud: the clouds' colour (white on the dark card, grey on a light list). */
export function WeatherPicture({ kind, cloud = CLOUD, size = 18 }: { kind: WeatherKind; cloud?: string; size?: number }) {
  const rays = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const a = (i * Math.PI) / 4;
    return `M${12 + 8 * Math.cos(a)} ${12 + 8 * Math.sin(a)} L${12 + 10.5 * Math.cos(a)} ${12 + 10.5 * Math.sin(a)}`;
  });
  const cloudPath = 'M7 18h10a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.6A3.3 3.3 0 0 0 7 18z';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'sun' ? (
        <>
          <Circle cx={12} cy={12} r={5} fill={SUN} />
          <Path d={rays.join(' ')} stroke={SUN} strokeWidth={2} strokeLinecap="round" />
        </>
      ) : null}
      {kind === 'moon' ? <Path d="M15 4a8 8 0 1 0 5 13 6.5 6.5 0 1 1-5-13z" fill="#F5D77F" /> : null}
      {kind === 'partly' ? (
        <>
          <Circle cx={9} cy={10} r={4} fill={SUN} />
          <Path d={cloudPath} fill={cloud} />
        </>
      ) : null}
      {kind === 'cloud' || kind === 'fog' ? <Path d={cloudPath} fill={cloud} opacity={kind === 'fog' ? 0.7 : 1} /> : null}
      {kind === 'fog' ? <Path d="M4 21h16M6 23h12" stroke={cloud} strokeWidth={1.6} strokeLinecap="round" opacity={0.8} /> : null}
      {kind === 'rain' || kind === 'snow' || kind === 'storm' ? <Path d="M7 14h10a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.6A3.3 3.3 0 0 0 7 14z" fill={cloud} /> : null}
      {kind === 'rain' ? <Path d="M9 17l-1 3M13 17l-1 3M17 17l-1 3" stroke={DROP} strokeWidth={2} strokeLinecap="round" /> : null}
      {kind === 'snow' ? <Path d="M9 18h.01M13 20h.01M17 18h.01" stroke={cloud} strokeWidth={2.6} strokeLinecap="round" /> : null}
      {kind === 'storm' ? <Path d="M13 15l-3 4h3l-2 4" stroke={SUN} strokeWidth={1.8} fill="none" strokeLinejoin="round" /> : null}
      {kind === 'dust' ? <Path d="M3 9h12a3 3 0 1 0-3-3M3 14h16a3 3 0 1 1-3 3M3 19h8" stroke="#E8C48A" strokeWidth={1.8} fill="none" strokeLinecap="round" /> : null}
    </Svg>
  );
}

/** compact: the picture and the degrees only (narrow phones; the word is in the spoken label). */
export function WeatherChip({ w, ink, compact = false, day }: { w: Weather; ink: string; compact?: boolean; day?: boolean }) {
  const { t, f } = useUi();
  const kind = weatherKind(w.code, day ?? w.day);
  const deg = (n: number) => `${f.num(n)}°`;
  return (
    <View
      testID="weather-chip"
      accessible
      accessibilityLabel={t.settings.weatherA11y(deg(w.temp), t.settings.weatherKinds[kind], deg(w.max), deg(w.min))}
      style={styles.chip}
    >
      <WeatherPicture kind={kind} />
      <Text testID="weather-temp" maxFontSizeMultiplier={1.15} style={[styles.temp, { color: ink }]}>
        {deg(w.temp)}
      </Text>
      {compact ? null : (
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
export function HourChip({ temp, kind, ink, cloud, dim, testID, label }: { temp: number; kind: WeatherKind; ink: string; cloud: string; dim?: boolean; testID?: string; label: string }) {
  const { f } = useUi();
  return (
    <View testID={testID} accessible accessibilityLabel={label} style={[styles.hour, dim && styles.dim]}>
      <WeatherPicture kind={kind} cloud={cloud} size={18} />
      <Text maxFontSizeMultiplier={1.3} style={[styles.hourTemp, { color: ink }]}>{`${f.num(temp)}°`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hour: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dim: { opacity: 0.55 },
  hourTemp: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: 999, paddingVertical: 2, paddingStart: 6, paddingEnd: 10, backgroundColor: 'rgba(255,255,255,0.16)', marginTop: 4, flexShrink: 1 },
  temp: { fontFamily: FONTS.bold, fontSize: 13.5, lineHeight: 20 },
  kind: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18, opacity: 0.85, flexShrink: 1 },
});
