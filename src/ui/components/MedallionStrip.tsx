/**
 * One row of the azkar medallions (their badges), between the quick filter and
 * restart. All of them sit in a strip that scrolls sideways, kept centred on
 * the current dhikr; tapping a medallion opens that dhikr.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, type ScrollViewInstance } from 'react-native';
import { AZKAR } from '../../data/azkar';
import type { SessionKind, Zikr } from '../../domain/types';
import { MIN_TOUCH, type Palette } from '../theme';
import { Medallion } from './Medallion';

interface Props {
  /** The user's azkar (their essentials marked); defaults to the book's. */
  azkar?: readonly Zikr[];
  lit: readonly boolean[];
  /** Which azkar the list holds, in order. */
  indices: readonly number[];
  currentIndex: number;
  kind: SessionKind;
  palette: Palette;
  size: number;
  /** Arabic: the first dhikr sits on the right. */
  rtl: boolean;
  essentialHint: string;
  a11yLabel: string;
  /** Spoken name of a medallion, for its button. */
  itemLabel: (position: number) => string;
  onPick: (position: number) => void;
  testID?: string;
}

/**
 * Where to scroll so the medallion at `position` is in the middle. The strip
 * is laid out left to right (reversed for Arabic), so `x` counts from its left.
 */
export function stripOffset(count: number, position: number, cell: number, viewW: number, rtl: boolean): number {
  const fromLeft = rtl ? count - 1 - position : position;
  const max = Math.max(0, count * cell - viewW);
  return Math.max(0, Math.min(max, fromLeft * cell - (viewW - cell) / 2));
}

/** One medallion: a move draws again only the one left and the one reached. */
const Cell = memo(function Cell({ i, p, zikr, kind, lit, current, hint, palette, size, cell, label, onPick }: { i: number; p: number; zikr: Zikr; kind: SessionKind; lit: boolean; current: boolean; hint: string; palette: Palette; size: number; cell: number; label: string; onPick: (position: number) => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: current }} onPress={() => onPick(p)} style={[styles.cell, { width: cell, height: cell }]}>
      <Medallion testID={`medal-${i}`} icon={zikr.icon} kind={kind} lit={lit} current={current} essential={zikr.essential} hint={hint} palette={palette} size={size} sparkleOffset={(i % 8) / 8} />
    </Pressable>
  );
});

/** The same medallions lit: a count that completes nothing changes nothing here. */
const same = (a: Props, b: Props) =>
  (Object.keys(a) as (keyof Props)[]).every((k) => a[k] === b[k] || (k === 'lit' && a.lit.length === b.lit.length && a.lit.every((v, i) => v === b.lit[i])) || (k === 'indices' && a.indices.length === b.indices.length && a.indices.every((v, i) => v === b.indices[i])));

export const MedallionStrip = memo(function MedallionStrip({ azkar = AZKAR, lit, indices, currentIndex, kind, palette, size, rtl, essentialHint, a11yLabel, itemLabel, onPick, testID = 'mosaic' }: Props) {
  // Each medallion sits in a full touch-size cell, so it is easy to tap.
  const cell = Math.max(MIN_TOUCH, size);
  const scroll = useRef<ScrollViewInstance>(null);
  const [viewW, setViewW] = useState(0);
  const position = Math.max(0, indices.indexOf(currentIndex));
  const first = useRef(true);
  useEffect(() => {
    if (!viewW) return;
    scroll.current?.scrollTo({ x: stripOffset(indices.length, position, cell, viewW, rtl), animated: !first.current });
    first.current = false;
  }, [position, viewW, indices.length, cell, rtl]);

  const items = indices.map((i, p) => (
    <Cell key={i} i={i} p={p} zikr={azkar[i]} kind={kind} lit={lit[i]} current={i === currentIndex} hint={essentialHint} palette={palette} size={size} cell={cell} label={itemLabel(p)} onPick={onPick} />
  ));

  return (
    <ScrollView
      ref={scroll}
      testID={testID}
      accessibilityLabel={a11yLabel}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => setViewW(e.nativeEvent.layout.width)}
      // Laid out left to right in every language (Arabic reverses the items), so offsets are plain.
      style={styles.strip}
      contentContainerStyle={styles.row}
    >
      {rtl ? items.reverse() : items}
    </ScrollView>
  );
}, same);

const styles = StyleSheet.create({
  strip: { flex: 1, direction: 'ltr' },
  // Room above for the essential gems, which sit over the medallions' tops.
  row: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', direction: 'ltr', paddingTop: 6 },
  cell: { alignItems: 'center', justifyContent: 'center' },
});
