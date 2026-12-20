/** The statistics page's pieces: weekday bars, the year heatmap, calendar days, the legend and the number tiles. */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';
import type { DayFill, HeatCell } from '../../domain/stats';
import type { Lang } from '../../domain/types';
import { WEEKDAYS, WEEKDAYS_SHORT } from '../../i18n/format';
import { Icon, type IconName } from '../components/Icon';
import { sectionColor, tintOf } from '../components/ColorTile';
import { FONTS, mix, softCard, type Tokens } from '../theme';
import { SAT_FIRST, dayLook, heatEmpty, statValue } from './statsLook';

export function WeekdayBars({ rates, best, tokens: c, lang, pct }: { rates: { weekday: number; rate: number }[]; best: number; tokens: Tokens; lang: Lang; pct: (n: number) => string }) {
  // Other days in a softened accent (accentSoft vanished against the track).
  const rest = mix(c.accent, c.card, 0.35);
  return (
    <View style={styles.bars} testID="stat-weekday-bars">
      {SAT_FIRST.map((wd) => {
        const r = rates[wd];
        const isBest = wd === best;
        return (
          <View key={wd} style={styles.barCol} accessible accessibilityLabel={`${WEEKDAYS[lang][wd]} ${pct(r.rate)}`}>
            <View style={[styles.barTrack, { backgroundColor: c.cardAlt }]}>
              <View testID={`stat-weekday-bar-${wd}`} style={[styles.barFill, { height: `${Math.max(r.rate, 4)}%`, backgroundColor: isBest ? c.accent : rest }]} />
            </View>
            <Text style={[styles.barLabel, { color: isBest ? c.ink : c.muted }, isBest && styles.bold]}>{WEEKDAYS_SHORT[lang][wd]}</Text>
          </View>
        );
      })}
    </View>
  );
}

export const HEAT_GAP = 1;

/** The last year as one small SVG: a column per week, newest at the reading end. */
export function YearHeatmap({ cols, tokens: c, rtl, title, less, more, a11y }: { cols: HeatCell[][]; tokens: Tokens; rtl: boolean; title: string; less: string; more: string; a11y: (full: number, partial: number) => string }) {
  const [w, setW] = useState(0);
  const cell = w ? (w - HEAT_GAP * (cols.length - 1)) / cols.length : 0;
  const h = cell * 7 + HEAT_GAP * 6;
  const all = cols.flat();
  const full = all.filter((d) => d.fill === 'full').length;
  const partial = all.filter((d) => d.fill === 'morning' || d.fill === 'evening').length;
  return (
    <View style={[softCard(c, 20), styles.block]} testID="stat-year">
      <Text style={[styles.blockTitle, { color: c.ink }]}>{title}</Text>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={a11y(full, partial)} testID="stat-year-map">
        {w > 0 ? (
          <Svg width={w} height={h}>
            {cols.map((col, ci) =>
              col.map((d, ri) => {
                if (d.fill === null) return null;
                const x = (rtl ? cols.length - 1 - ci : ci) * (cell + HEAT_GAP);
                const y = ri * (cell + HEAT_GAP);
                const half = cell / 2;
                const m = d.fill === 'morning' || d.fill === 'full';
                const e = d.fill === 'evening' || d.fill === 'full';
                return (
                  <G key={d.day}>
                    <Rect x={x} y={y} width={cell} height={cell} fill={heatEmpty(c)} />
                    {e ? <Rect x={x} y={y} width={cell} height={half} fill={c.sessionFill.e} /> : null}
                    {m ? <Rect x={x} y={y + half} width={cell} height={half} fill={c.sessionFill.m} /> : null}
                  </G>
                );
              }),
            )}
          </Svg>
        ) : null}
      </View>
      <View style={styles.heatLegend}>
        <Text style={[styles.legendText, { color: c.muted }]}>{less}</Text>
        {(['none', 'morning', 'evening', 'full'] as const).map((k) => (
          <View key={k} style={styles.heatSwatch}>
            <FillLayers fill={k} tokens={c} empty={heatEmpty(c)} />
          </View>
        ))}
        <Text style={[styles.legendText, { color: c.muted }]}>{more}</Text>
      </View>
    </View>
  );
}

/**
 * The two halves of a day: the morning fills the bottom half in gold, the
 * evening the top half in night black (moon silver in dark mode). With
 * `outline`, the unfilled part is an empty outlined "cup" instead of a tint.
 */
export function FillLayers({ fill, tokens: c, testID, outline, empty, radius = 8 }: { fill: DayFill; tokens: Tokens; testID?: string; outline?: string | null; empty?: string; radius?: number }) {
  const m = fill === 'morning' || fill === 'full';
  const e = fill === 'evening' || fill === 'full';
  return (
    <>
      {empty ? <View style={[StyleSheet.absoluteFill, { backgroundColor: empty }]} /> : null}
      {outline ? <View testID={testID ? `${testID}-outline` : undefined} style={[StyleSheet.absoluteFill, styles.outline, { borderColor: outline, borderRadius: radius }]} /> : null}
      {e ? <View testID={testID ? `${testID}-evening` : undefined} style={[styles.half, styles.top, { backgroundColor: c.sessionFill.e }]} /> : null}
      {m ? <View testID={testID ? `${testID}-morning` : undefined} style={[styles.half, styles.bottom, { backgroundColor: c.sessionFill.m }]} /> : null}
    </>
  );
}

/**
 * A day cell. When the two halves need different inks the number is drawn
 * twice and each copy is clipped to its half, like the label on a progress
 * bar, so every part of every digit has its own contrasting colour.
 */
export function DayCell({ label, fill, today, future, tokens: c, a11y, testID }: { label: string; fill: DayFill; today: boolean; future: boolean; tokens: Tokens; a11y: string; testID: string }) {
  const look = dayLook(fill, { today, future }, c);
  const text = [styles.dayText, today && styles.bold];
  return (
    <View testID={testID} accessible accessibilityLabel={a11y} style={[styles.dayFrame, { borderColor: today ? c.accent : 'transparent' }]}>
      <View style={styles.day}>
        {future ? null : <FillLayers fill={fill} tokens={c} testID={`${testID}-fill`} outline={look.outline} />}
        {look.top === look.bottom ? (
          <Text testID={`${testID}-num`} style={[text, { color: look.top }]}>{label}</Text>
        ) : (
          <>
            <View style={[styles.clip, styles.top]}>
              <View style={[styles.clipBody, styles.top]}>
                <Text testID={`${testID}-num-top`} style={[text, { color: look.top }]}>{label}</Text>
              </View>
            </View>
            <View style={[styles.clip, styles.bottom]}>
              <View style={[styles.clipBody, styles.bottom]}>
                <Text testID={`${testID}-num-bottom`} style={[text, { color: look.bottom }]}>{label}</Text>
              </View>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

export function Legend({ tokens: c, fill, label }: { tokens: Tokens; fill: DayFill; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={styles.legendBox}>
        <FillLayers fill={fill} tokens={c} outline={dayLook(fill, { today: false, future: false }, c).outline} radius={4} />
      </View>
      <Text style={[styles.legendText, { color: c.muted }]}>{label}</Text>
    </View>
  );
}

export function Tile({
  tokens: c,
  icon,
  label,
  n,
  format,
  spoken,
  valueA11y,
  testID,
}: {
  tokens: Tokens;
  icon: IconName;
  label: string;
  n: number;
  format: (n: number) => string;
  spoken: (n: number, format: (n: number) => string) => string;
  valueA11y: (label: string, value: string) => string;
  testID: string;
}) {
  return (
    <View testID={testID} style={[softCard(c, 20), styles.tile]} accessible accessibilityLabel={valueA11y(label, spoken(n, format))}>
      <View style={[styles.tileIcon, { backgroundColor: tintOf(sectionColor(icon, c.accent), c.mode === 'dark') }]}>
        <Icon name={icon} size={18} color={sectionColor(icon, c.accent)} strokeWidth={2.1} />
      </View>
      <Text testID={`${testID}-value`} style={[styles.tileValue, { color: n === 0 ? c.muted : c.ink }]}>{statValue(n, format)}</Text>
      <Text style={[styles.tileLabel, { color: c.muted }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bold: { fontFamily: FONTS.bold },
  // The today ring sits outside the fill with a small gap, so it shows on any fill.
  dayFrame: { flex: 1, borderRadius: 12, borderWidth: 2, padding: 2 },
  day: { flex: 1, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  outline: { borderWidth: 1.5 },
  half: { position: 'absolute', start: 0, end: 0, height: '50%' },
  top: { top: 0 },
  bottom: { bottom: 0 },
  clip: { position: 'absolute', start: 0, end: 0, height: '50%', overflow: 'hidden' },
  clipBody: { position: 'absolute', start: 0, end: 0, height: '200%', alignItems: 'center', justifyContent: 'center' },
  dayText: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 18, includeFontPadding: false, textAlign: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendBox: { width: 16, height: 16, borderRadius: 4, overflow: 'hidden' },
  legendText: { fontFamily: FONTS.regular, fontSize: 12 },
  // alignItems start: Arabic-Indic digits have no strong direction, so a
  // full-width number would sit on the left in RTL; this keeps it under the icon.
  tile: { width: '31%', flexGrow: 1, padding: 12, gap: 4, alignItems: 'flex-start' },
  tileIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tileValue: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 30 },
  tileLabel: { fontFamily: FONTS.regular, fontSize: 12 },
  block: { padding: 14, gap: 10 },
  blockTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  bars: { flexDirection: 'row', gap: 8, height: 112, paddingTop: 4 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  barTrack: { flex: 1, width: '64%', borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { width: '100%', borderRadius: 8 },
  barLabel: { fontFamily: FONTS.medium, fontSize: 11 },
  heatLegend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  heatSwatch: { width: 10, height: 10, borderRadius: 2, overflow: 'hidden' },
});

/** The block and tile styles the statistics page itself uses too. */
export const sharedStyles = { block: styles.block, blockTitle: styles.blockTitle, tileIcon: styles.tileIcon, tileLabel: styles.tileLabel };
