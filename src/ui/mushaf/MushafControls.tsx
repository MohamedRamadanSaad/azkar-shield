/** The mushaf screen's small controls: choices, menu rows, segmented pickers, toggles, steppers and glyphs. */
import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { MUSHAF_LOOKS, MUSHAF_PAPERS, type MushafLook, type MushafPaper } from '../../domain/quranSettings';
import { Icon, type IconName } from '../components/Icon';
import { NUMBER_INKS, NUMBER_SHAPES, numberColors, SHAPE_LOOK, shapeOf, type AyahNumberLook, type NumberColors, type NumberInk, type NumberShape } from '../../domain/ayahNumber';
import { MARK_DIGIT, MARK_H, MARK_OUTER, MARK_RING, MARK_STROKE, MARK_W } from './ayahMarkPaths';
import { mushafColors, PAPERS, type MushafColors } from './mushafArt';
import { FONTS } from '../theme';

import { styles } from './mushafStyles';

export function Choice({ c, on, title, sub, onPress, testID }: { c: MushafColors; on: boolean; title: string; sub: string; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[
        styles.choice,
        {
          borderColor: on ? c.green : c.line,
          backgroundColor: on ? c.panel : c.card,
        },
      ]}
    >
      <View style={[styles.radio, { borderColor: c.green }]}>{on ? <View style={[styles.radioDot, { backgroundColor: c.green }]} /> : null}</View>
      <View style={styles.flex1}>
        <Text style={[styles.choiceTitle, { color: c.ink }]}>{title}</Text>
        <Text style={[styles.refLine, { color: c.muted }]}>{sub}</Text>
      </View>
    </Pressable>
  );
}

export function MenuItem({ c, icon, label, onPress, testID, active }: { c: MushafColors; icon: IconName; label: string; onPress: () => void; testID: string; active?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[styles.menuItem, { backgroundColor: active ? c.hl : c.panel, borderColor: c.line }]}>
      <Icon name={icon} size={21} color={c.green} fill={active && icon === 'bookmark' ? c.green : 'none'} />
      <Text numberOfLines={5} style={[styles.menuLabel, { color: c.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** `grid`: two to a row (the four of «ما يظهر عند فتح الآية», 17 Dec: four in one row do not fit a small phone). */
export function MushafSegmented<V extends string>({ c, value, items, onChange, grid = false }: { c: MushafColors; value: V; items: { value: V; label: string; testID: string }[]; onChange: (v: V) => void; grid?: boolean }) {
  return (
    <View style={[styles.seg, grid && styles.segGrid, { backgroundColor: c.chip }]}>
      {items.map((it) => {
        const on = it.value === value;
        return (
          <Pressable
            key={it.value}
            testID={it.testID}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(it.value)}
            style={[styles.segItem, grid && styles.segGridItem, on && { backgroundColor: c.green }]}
          >
            {/* Two lines, a little smaller when needed: «Bis zu einem Vers» took three at 320 with 130% text. */}
            <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.segText, { color: on ? c.onGreen : c.ink }]}>
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The five looks as small page swatches: the frame colour of each, and the name under it. */
export function LookPicker({ c, value, night, paper, labels, onChange }: { c: MushafColors; value: MushafLook; night: boolean; paper: MushafPaper; labels: Record<MushafLook, string>; onChange: (v: MushafLook) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.looks}>
      {MUSHAF_LOOKS.map((k) => {
        const lc = mushafColors(k, night, paper);
        const on = k === value;
        return (
          <Pressable key={k} testID={`look-${k}`} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={labels[k]} onPress={() => onChange(k)} style={styles.lookItem}>
            <View style={[styles.lookSwatch, { backgroundColor: lc.page, borderColor: on ? c.green : c.line, borderWidth: on ? 2.5 : 1 }]}>
              {k === 'plain' ? <View style={[styles.lookRule, { backgroundColor: lc.green }]} /> : <View style={[styles.lookFrame, { borderColor: lc.green }]} />}
            </View>
            <Text numberOfLines={4} style={[styles.lookLabel, { color: on ? c.green : c.ink, fontFamily: on ? FONTS.bold : FONTS.medium }]}>
              {labels[k]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The page's paper by day (Mohamed, 20 Dec): four light swatches with their names; yellow by default. */
export function PaperPicker({ c, value, labels, onChange }: { c: MushafColors; value: MushafPaper; labels: Record<MushafPaper, string>; onChange: (v: MushafPaper) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.looks}>
      {MUSHAF_PAPERS.map((k) => {
        const on = k === value;
        return (
          <Pressable key={k} testID={`paper-${k}`} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={labels[k]} onPress={() => onChange(k)} style={styles.lookItem}>
            <View style={[styles.paperSwatch, { backgroundColor: PAPERS[k].page, borderColor: on ? c.green : c.line, borderWidth: on ? 2.5 : 1 }]}>
              {on ? <Icon name="check" size={18} color={c.green} strokeWidth={2.6} /> : null}
            </View>
            <Text numberOfLines={2} style={[styles.lookLabel, { color: on ? c.green : c.ink, fontFamily: on ? FONTS.bold : FONTS.medium }]}>
              {labels[k]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The sign of an ayah's end with its number ٧, from the font's own outlines, in these colours. */
export function AyahMarkPicture({ colors, size }: { colors: NumberColors; size: number }) {
  return (
    <Svg width={(size * MARK_W) / MARK_H} height={size} viewBox={`-1 -1 ${MARK_W + 2} ${MARK_H + 2}`}>
      {colors.fill ? <Path d={MARK_OUTER} fill={colors.fill} /> : null}
      <Path d={MARK_RING} fill={colors.ring} />
      <Path d={MARK_DIGIT} fill={colors.num} stroke={colors.num} strokeWidth={MARK_STROKE} strokeLinejoin="round" />
    </Svg>
  );
}

type NumberPart = keyof AyahNumberLook;
const NUMBER_PARTS: readonly NumberPart[] = ['ring', 'fill', 'num'];

/**
 * «رقم الآية» (Mohamed, 26 Dec): one of three ready shapes, then its parts: choose the medallion, the fill
 * or the number, and its colour in one row. The chosen shape's picture shows the colours as they are.
 */
export function NumberPicker({ c, value, night, labels, onChange }: { c: MushafColors; value: AyahNumberLook; night: boolean; labels: { shapes: Record<NumberShape, string>; parts: Record<NumberPart, string>; inks: Record<NumberInk | 'none', string> }; onChange: (v: AyahNumberLook) => void }) {
  const [part, setPart] = useState<NumberPart>('ring');
  const shape = shapeOf(value);
  return (
    <View style={styles.numberBox}>
      <View accessibilityRole="radiogroup" style={styles.looks}>
        {NUMBER_SHAPES.map((k) => {
          const on = k === shape;
          return (
            <Pressable key={k} testID={`number-${k}`} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={labels.shapes[k]} onPress={() => onChange(SHAPE_LOOK[k])} style={[styles.numberShape, { backgroundColor: c.page, borderColor: on ? c.green : c.line, borderWidth: on ? 2.5 : 1 }]}>
              <AyahMarkPicture size={58} colors={numberColors(on ? value : SHAPE_LOOK[k], night, c.ink)} />
              <Text numberOfLines={2} style={[styles.lookLabel, { color: on ? c.green : c.ink, fontFamily: on ? FONTS.bold : FONTS.medium }]}>
                {labels.shapes[k]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <MushafSegmented c={c} value={part} items={NUMBER_PARTS.map((k) => ({ value: k, label: labels.parts[k], testID: `number-part-${k}` }))} onChange={setPart} />
      <View accessibilityRole="radiogroup" accessibilityLabel={labels.parts[part]} style={styles.numberInks}>
        {[...(part === 'fill' ? (['none'] as const) : []), ...NUMBER_INKS].map((k) => {
          const on = value[part] === k;
          const ink = k === 'none' ? null : numberColors({ ring: k, fill: 'none', num: k }, night, c.ink).ring;
          return (
            <Pressable key={k} testID={`number-ink-${k}`} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={labels.inks[k]} onPress={() => onChange({ ...value, [part]: k })} style={styles.numberInk}>
              <View style={[styles.numberDot, { backgroundColor: ink ?? c.card, borderColor: on ? c.green : c.line, borderWidth: on ? 3 : 1 }]}>
                {on ? <Icon name="check" size={17} color={ink ? c.page : c.green} strokeWidth={3} /> : ink ? null : <Icon name="close" size={16} color={c.muted} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ToggleRow({ c, label, value, onChange, testID }: { c: MushafColors; label: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <View style={styles.toggleRow}>
      <Text style={[styles.rowLabel, { color: c.ink }]}>{label}</Text>
      <Switch testID={testID} value={value} onValueChange={onChange} trackColor={{ true: c.green, false: c.line }} thumbColor={c.card} />
    </View>
  );
}

export function MushafStepper({
  c,
  label,
  value,
  onMinus,
  onPlus,
  onLongMinus,
  onLongPlus,
  testID,
  labelTestID,
}: {
  c: MushafColors;
  label: string;
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  /** A long press steps further (ten ayahs for the end of a range). */
  onLongMinus?: () => void;
  onLongPlus?: () => void;
  testID: string;
  labelTestID?: string;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text testID={labelTestID} style={[styles.rowLabel, { color: c.ink }]}>
        {label}
      </Text>
      <View style={styles.stepper}>
        <Pressable testID={`${testID}-minus`} accessibilityRole="button" accessibilityLabel="−" onPress={onMinus} onLongPress={onLongMinus} style={[styles.stepBtn, { backgroundColor: c.chip }]}>
          <Text style={[styles.stepSign, { color: c.ink }]}>−</Text>
        </Pressable>
        <Text testID={`${testID}-value`} style={[styles.stepValue, { color: c.green }]}>
          {value}
        </Text>
        <Pressable testID={`${testID}-plus`} accessibilityRole="button" accessibilityLabel="+" onPress={onPlus} onLongPress={onLongPlus} style={[styles.stepBtn, { backgroundColor: c.chip }]}>
          <Text style={[styles.stepSign, { color: c.ink }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}


/** Full-screen glyph: four corners pointing out (enter) or in (leave). */
export function FullGlyph({ color, expand }: { color: string; expand?: boolean }) {
  const d = expand ? 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5' : 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5';
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  );
}

export function RoundBtn({ children, onPress, label, testID, big }: { children: React.ReactNode; onPress: () => void; label: string; testID: string; big?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={[styles.round, big && styles.roundBig]}>
      {children}
    </Pressable>
  );
}

/** Play / pause / skip glyphs; skip arrows point the way pages turn in an Arabic book (next = left). */
export function Glyph({ kind }: { kind: 'play' | 'pause' | 'next' | 'prev' }) {
  const fill = '#FFFFFF';
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      {kind === 'pause' ? (
        <>
          <Rect x={6} y={5} width={4} height={14} rx={1} fill={fill} />
          <Rect x={14} y={5} width={4} height={14} rx={1} fill={fill} />
        </>
      ) : kind === 'play' ? (
        <Path d="M17 5v14L6 12z" fill={fill} />
      ) : kind === 'next' ? (
        <Path d="M16 5v14L7 12zM5 5h2v14H5z" fill={fill} />
      ) : (
        <Path d="M8 5v14l9-7zM17 5h2v14h-2z" fill={fill} />
      )}
    </Svg>
  );
}

export function Headphones({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <Path d="M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z" />
    </Svg>
  );
}

