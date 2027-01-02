/**
 * «المزيد»: a panel just above the tab bar with the pages that don't fit in it,
 * over a dimmed screen (design «أ», Mohamed 21 Dec):
 *  - the items in small sections, three in each (القراءة، الأدوات، التطبيق; Mohamed's pick «أ», 21 Dec 23:39);
 *  - it rises with a light spring and the icons come in a wave in reading order, each one growing a
 *    little and settling, at the board's «×4 slower» pace so the motion is seen (≈1.5 s); nothing
 *    moves under the system's reduced motion, and the icons answer taps while the wave still plays;
 *  - a small floating search button in its corner (taking no room) opens a search row: the icons
 *    slide down and the sections filter as one types.
 * Tapping outside, or Android back, closes it.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { IPHONE } from '../../phone';
import { reducedMotion, runThen } from '../motion';
import { scroller } from '../tour/reveal';
import { spot } from '../tour/spots';
import { atEnd } from '../sides';
import { FONTS, type Tokens } from '../theme';
import { ColorTile, SECTION_COLORS } from './ColorTile';
import { Icon, type IconName } from './Icon';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const SECTION_LOOK = SECTION_COLORS as Record<string, string | undefined>;

export type MoreGroup = 'reading' | 'programs' | 'tools' | 'app';

export interface MoreItem {
  key: string;
  label: string;
  icon: IconName;
  /** Which section the item sits in. */
  group: MoreGroup;
  /** The section's colour: a white icon on a square of it (design ب). */
  color?: string;
  /** A coloured drawing in place of the line icon. */
  art?: ReactNode;
  /** A small label on the tile, e.g. «جديد». */
  badge?: string;
  /** Not open yet: the drawing is dimmed under this word across it, and a tap does nothing. */
  soon?: string;
  selected: boolean;
  onPress: () => void;
}

export interface MoreLabels {
  title: string;
  close: string;
  search: string;
  closeSearch: string;
  noMatch: string;
  sections: Record<MoreGroup, string>;
}

interface Props {
  items: readonly MoreItem[];
  labels: MoreLabels;
  onClose: () => void;
  tokens: Tokens;
  /** Right-to-left: the search button sits where a line ends (the left in Arabic). */
  rtl: boolean;
  /** Opens with the search row showing this text (the screen gallery's search states). */
  initialQuery?: string;
}

/** The board's pace times two and a half: times four first, then «عاوزها أسرع شوية» (Mohamed, 22 Dec). */
export const PACE = 2.5;
const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
/** The whole wave, to the end of its last tile. */
export const WAVE_MS = 340 * PACE;
const IN_PLACE = { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };

const SECTION_ORDER: readonly MoreGroup[] = ['reading', 'programs', 'tools', 'app'];

/** Letters as one types them: no marks, one alif, ى as ي, ة as ه, any case. */
export function foldForSearch(s: string): string {
  return s
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLocaleLowerCase()
    .trim();
}

/** The sections in order, each with its items in reading order. */
export function moreSections(items: readonly MoreItem[]): { key: MoreGroup; items: MoreItem[] }[] {
  return SECTION_ORDER.map((key) => ({ key, items: items.filter((it) => it.group === key) })).filter((s) => s.items.length > 0);
}

/** The phone is given this long to say whether motion is reduced; then the menu opens with its motion. */
export const KNOWN_MS = 120;

/**
 * The system's reduced motion, or null until it is known (the wave waits for it, so it never starts then stops). The app has
 * asked since it opened (motion.ts), so as a rule it is known at once: asked only here, a phone busy with other work answered
 * late, and the menu stood open and empty until it did (Mohamed, 2 Jan: «ساعات المنيو بتكون فاضية»).
 */
function useStillOrUnknown(): boolean | null {
  const [still, setStill] = useState<boolean | null>(reducedMotion);
  useEffect(() => {
    let alive = true;
    (AccessibilityInfo.isReduceMotionEnabled?.() ?? Promise.resolve(false)).then((r) => alive && setStill(r)).catch(() => alive && setStill(false));
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (r: boolean) => alive && setStill(r));
    // A phone that is busy answers late, or not at all: the menu does not wait for it unseen.
    const clock = setTimeout(() => setStill((v) => v ?? false), KNOWN_MS);
    return () => {
      alive = false;
      clearTimeout(clock);
      sub?.remove();
    };
  }, []);
  return still;
}

export function MoreSheet({ items, labels, onClose, tokens: c, rtl, initialQuery }: Props) {
  const { height } = useWindowDimensions();
  const tight = height < 700;
  // The room the sheet's layer has (the page between the header and the tab bar): the panel never grows past it onto the header.
  const [room, setRoom] = useState(0);
  // When the sections are taller than the panel, the last row fades out instead of being cut, until scrolled to.
  const [seen, setSeen] = useState({ view: 0, content: 0, y: 0 });
  // (Past the padding under it: a row that is whole keeps its names clear.)
  const more = seen.content - seen.view - seen.y > 7;
  const known = useStillOrUnknown();
  const still = known === true;
  // The wave is over, or its time has passed and the phone never said so (motion.ts), or it was cut short: everything stands in
  // its place in plain styles, so nothing can stay unseen.
  const [settled, setSettled] = useState(false);
  // An iPhone view that the phone's own animation once moved takes its opacity from nothing else (RCTViewComponentView): one
  // whose last step was lost stayed unseen for good, and the menu empty. There they are made anew, in place, when the wave ends.
  const [fresh, setFresh] = useState(false);
  const [searching, setSearching] = useState(initialQuery !== undefined);
  const [query, setQuery] = useState(initialQuery ?? '');

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  const sections = useMemo(() => moreSections(items), [items]);
  const q = foldForSearch(query);
  const shown = useMemo(
    () => sections.map((s) => ({ ...s, items: q ? s.items.filter((it) => foldForSearch(it.label).includes(q)) : s.items })).filter((s) => s.items.length > 0),
    [sections, q],
  );

  // Four to a row, unless a word of some label is wider than a quarter of the panel (German «Einstellungen»
  // on a small phone): then three, so no label runs into its neighbour.
  const words = useMemo(() => [...new Set(items.flatMap((it) => it.label.split(/\s+/)).filter(Boolean))], [items]);
  const [panelW, setPanelW] = useState(0);
  const [wordW, setWordW] = useState<Record<string, number>>({});
  const cols = columnsFor(panelW, Math.max(0, ...words.map((w) => wordW[w] ?? 0)));
  // The floating search button sits in the first section's last column: when that row is full, the
  // first title grows to the button's height so the button never covers a tile.
  const underButton = !searching && (shown[0]?.items.length ?? 0) >= cols;

  // One progress value per moving part, made once: filtering never restarts the wave.
  const backdrop = useRef(new Animated.Value(0)).current;
  const panel = useRef(new Animated.Value(0)).current;
  const secs = useRef(new Map<string, Animated.Value>()).current;
  const tiles = useRef(new Map<string, Animated.Value>()).current;
  const valueOf = (m: Map<string, Animated.Value>, k: string) => {
    let v = m.get(k);
    if (!v) {
      v = new Animated.Value(0);
      m.set(k, v);
    }
    return v;
  };
  sections.forEach((s) => {
    valueOf(secs, s.key);
    s.items.forEach((it) => valueOf(tiles, it.key));
  });

  // Begun with the menu's own drawing, not after it.
  useLayoutEffect(() => {
    if (known === null) return;
    const all = [backdrop, panel, ...secs.values(), ...tiles.values()];
    if (still) {
      all.forEach((v) => v.setValue(1));
      return;
    }
    const run = (v: Animated.Value, duration: number, delay: number, easing = EASE) =>
      Animated.timing(v, { toValue: 1, duration: duration * PACE, delay: delay * PACE, easing, useNativeDriver: true });
    let i = 0;
    const anim = Animated.parallel([
      run(backdrop, 160, 0, Easing.linear),
      run(panel, 280, 0),
      ...sections.map((s, n) => run(secs.get(s.key)!, 160, 60 + n * 30, Easing.linear)),
      ...sections.flatMap((s) => s.items.map((it) => run(tiles.get(it.key)!, 190, 50 + Math.min(i++ * 14, 150)))),
    ]);
    let here = true;
    const leave = runThen(anim, WAVE_MS, () => {
      if (!here) return;
      all.forEach((v) => v.setValue(1));
      setSettled(true);
      if (IPHONE) setFresh(true);
    });
    return () => {
      here = false;
      leave();
      anim.stop();
    };
    // The wave plays once, when the panel opens (as soon as the motion setting is known).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known]);

  // The search row: no room while closed, a row of its own while open.
  const row = useRef(new Animated.Value(initialQuery !== undefined ? 1 : 0)).current;
  // The tour brings each tile into view (ui/tour/reveal).
  const list = useRef<ScrollViewInstance>(null);
  const listAt = useRef(0);
  useEffect(() => scroller('more', { node: () => list.current, at: () => listAt.current, to: (y) => list.current?.scrollTo({ y, animated: true }) }), []);

  const toggleSearch = () => {
    const open = !searching;
    setSearching(open);
    if (!open) setQuery('');
    if (still) row.setValue(open ? 1 : 0);
    else Animated.timing(row, { toValue: open ? 1 : 0, duration: 220, easing: EASE, useNativeDriver: false }).start();
  };

  // Under reduced motion nothing is tied to the moving values: plain, still styles.
  // The panel itself is there from the first moment, and only its place moves: «أحيانًا لما بضغط على المزيد المنيو مش
  // بتطلع» (Mohamed, 1 Jan). Its tiles and titles come in one after another out of nothing: shown small from the start instead
  // (build 374), the wave was spoiled («الانيميشن بتاع المزيد باظ… كان الأول ممتاز», 2 Jan).
  const panelStyle = still ? null : settled ? IN_PLACE : {
    transform: [
      { translateY: panel.interpolate({ inputRange: [0, 0.75, 1], outputRange: [28, -3, 0] }) },
      { scale: panel.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0.96, 1.005, 1] }) },
    ],
  };
  const tileStyle = (v: Animated.Value | undefined) => (still || !v ? null : settled ? IN_PLACE : {
    opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateY: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [10, -2, 0] }) },
      { scale: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.7, 1.04, 1] }) },
    ],
  });

  return (
    <View key={fresh ? 'fresh' : 'wave'} style={StyleSheet.absoluteFill} testID="more-sheet-layer" onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
      <Animated.View style={[StyleSheet.absoluteFill, still ? null : { opacity: settled ? 1 : backdrop }]}>
        <Pressable testID="more-backdrop" accessibilityRole="button" accessibilityLabel={labels.close} onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
      </Animated.View>
      <Animated.View
        testID="more-sheet"
        accessibilityViewIsModal
        accessibilityLabel={labels.title}
        onLayout={(e) => setPanelW(e.nativeEvent.layout.width)}
        style={[styles.panel, { backgroundColor: c.card, borderColor: c.line }, panelStyle]}
      >
        <Animated.View style={{ height: row.interpolate({ inputRange: [0, 1], outputRange: [0, 50] }), overflow: 'hidden' }}>
          {searching ? (
            <TextInput
              testID="more-search-input"
              autoFocus={initialQuery === undefined}
              value={query}
              onChangeText={setQuery}
              placeholder={labels.search}
              placeholderTextColor={c.muted}
              accessibilityLabel={labels.search}
              maxFontSizeMultiplier={1.3}
              style={[styles.input, roomForButton(rtl), { color: c.ink, backgroundColor: c.cardAlt, borderColor: c.line }]}
            />
          ) : null}
        </Animated.View>
        {/* On short phones with large text the sections scroll inside the panel, so it never covers the screen's title. */}
        <View>
        <ScrollView
          testID="more-sheet-list"
          ref={list}
          style={{ maxHeight: listRoom(height, room, searching) }}
          onLayout={(e) => { const view = e.nativeEvent.layout.height; setSeen((v) => ({ ...v, view })); }}
          onContentSizeChange={(_w, content) => setSeen((v) => ({ ...v, content }))}
          onScroll={(e) => { const y = e.nativeEvent.contentOffset.y; listAt.current = y; setSeen((v) => ({ ...v, y })); }}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
        {shown.map((s, n) => (
          <View key={s.key} testID={`more-section-${s.key}`}>
            <Animated.Text
              maxFontSizeMultiplier={1.3}
              accessibilityRole="header"
              style={[styles.section, tight && styles.sectionTight, n === 0 && underButton && styles.sectionBesideButton, { color: c.muted }, still ? null : { opacity: settled ? 1 : (secs.get(s.key) ?? 1) }]}
            >
              {labels.sections[s.key]}
            </Animated.Text>
            <View style={styles.grid}>
              {s.items.map((it) => (
                <Animated.View key={it.key} testID={`more-tile-${it.key}`} style={[{ width: cols === 4 ? '25%' : '33.333%' }, tileStyle(tiles.get(it.key))]}>
                  <Pressable
                    ref={spot(`more-${it.key}`)}
                    collapsable={false}
                    testID={`more-${it.key}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: it.selected, disabled: !!it.soon }}
                    accessibilityLabel={it.soon ? `${it.label}, ${it.soon}` : undefined}
                    disabled={!!it.soon}
                    onPress={it.onPress}
                    style={[styles.tile, tight && styles.tileTight, tight && s.items.some((x) => x.badge) && styles.tileUnderBadge, it.selected && { backgroundColor: c.accentSoft }]}
                  >
                    {/* A drawing takes the same box as the line icons, so its label sits level with its neighbours'. */}
                    {it.art ? (
                      <View testID={`more-${it.key}-art`} style={[styles.art, { height: tight ? 30 : 34 }]}>
                        <View style={it.soon ? styles.dimmed : null}>{it.art}</View>
                        {it.soon ? (
                          <View testID={`more-${it.key}-soon`} style={[styles.soon, { backgroundColor: c.accent, borderColor: c.card }]}>
                            <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={[styles.soonText, { color: c.onAccent }]}>{it.soon}</Text>
                          </View>
                        ) : null}
                      </View>
                    ) :
                      ((it.color ?? SECTION_LOOK[it.icon]) ? (
                        <ColorTile icon={it.icon} color={(it.color ?? SECTION_LOOK[it.icon])!} size={tight ? 30 : 34} iconSize={tight ? 23 : 26} />
                      ) : (
                        <Icon name={it.icon} size={24} color={it.selected ? c.accent : c.muted} strokeWidth={2.1} />
                      ))}
                    <Text maxFontSizeMultiplier={1.15} style={[styles.label, { color: it.selected ? c.ink : c.muted }]}>
                      {it.label}
                    </Text>
                    {it.badge ? (
                      <View testID={`more-${it.key}-badge`} style={[styles.badge, tight && styles.badgeTight, { backgroundColor: c.accent }]}>
                        <Text maxFontSizeMultiplier={1.15} style={[styles.badgeText, { color: c.onAccent }]}>{it.badge}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          </View>
        ))}
        </ScrollView>
        {more ? (
          <View testID="more-sheet-fade" pointerEvents="none" style={styles.fade}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="moreFade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.card} stopOpacity={0} />
                  <Stop offset="1" stopColor={c.card} stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#moreFade)" />
            </Svg>
          </View>
        ) : null}
        </View>
        {/* Each label's words, unseen, to measure the widest one. */}
        <View pointerEvents="none" style={styles.measure} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {words.map((w) => (
            <Text
              key={w}
              testID={`more-word:${w}`}
              maxFontSizeMultiplier={1.15}
              style={[styles.label, styles.measureWord]}
              onLayout={(e) => { const width = e.nativeEvent.layout.width; setWordW((m) => (m[w] === width ? m : { ...m, [w]: width })); }}
            >
              {w}
            </Text>
          ))}
        </View>
        {q && shown.length === 0 ? (
          <Text testID="more-no-match" maxFontSizeMultiplier={1.3} style={[styles.none, { color: c.muted }]}>
            {labels.noMatch}
          </Text>
        ) : null}
        {/* Floating in the corner: it takes no room until it opens the search row. */}
        <Pressable
          testID="more-search-toggle"
          accessibilityRole="button"
          accessibilityLabel={searching ? labels.closeSearch : labels.search}
          accessibilityState={{ expanded: searching }}
          onPress={toggleSearch}
          hitSlop={8}
          style={[styles.searchBtn, atEnd(rtl, 8), { backgroundColor: c.cardAlt }]}
        >
          <Icon name="search" size={18} color={c.ink} strokeWidth={2.2} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

/**
 * Height for the sections: at most 70% of the screen, and never more than the page leaves once the
 * panel's margins (12 below, 12 under the header), its padding (14) and the open search row (50) are
 * taken. Before the page is measured, a guess from the screen height.
 */
export function listRoom(height: number, room: number, searching: boolean) {
  const left = room > 0 ? room - 38 - (searching ? 50 : 0) : height - (searching ? 290 : 240);
  return Math.max(0, Math.round(Math.min(height * 0.7, left)));
}

/**
 * Four tiles to a row when the widest word of any label fits a quarter of the panel (less the
 * panel's border and padding, 14, and the tile's, 4); three otherwise. Four until both are measured.
 */
export function columnsFor(panelWidth: number, widestWord: number): 3 | 4 {
  if (panelWidth <= 0 || widestWord <= 0) return 4;
  return widestWord <= (panelWidth - 14) / 4 - 4 ? 4 : 3;
}

/** Room for the search button beside the field, on the side where a line ends (the phone swaps left and right in RTL, the web preview does not: see sides.ts). */
function roomForButton(rtl: boolean) {
  // In RTL the phone draws marginRight on the left; the web preview draws it where it is written.
  return rtl && Platform.OS === 'web' ? { marginLeft: 52, marginRight: 4 } : { marginRight: 52, marginLeft: 4 };
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(14, 22, 38, 0.4)' },
  panel: {
    position: 'absolute',
    start: 12,
    end: 12,
    bottom: 12,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingTop: 8,
    paddingBottom: 6,
    shadowColor: '#10241C',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  fade: { position: 'absolute', start: 0, end: 0, bottom: 0, height: 36 },
  searchBtn: {
    position: 'absolute',
    top: 8,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontFamily: FONTS.regular,
    fontSize: 14,
  },
  section: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 18, paddingHorizontal: 10, paddingTop: 4 },
  sectionTight: { paddingTop: 0, lineHeight: 16 },
  sectionBesideButton: { minHeight: 44, paddingTop: 13, paddingEnd: 52 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  measure: { position: 'absolute', top: 0, start: 0, opacity: 0 },
  measureWord: { position: 'absolute', top: 0, start: 0 },
  tile: { alignItems: 'center', gap: 5, paddingVertical: 10, paddingHorizontal: 2, borderRadius: 14 },
  tileTight: { paddingVertical: 4, gap: 2 },
  // On a short phone the tiles are close-set: a row with a badge keeps a little room for it above the drawings.
  tileUnderBadge: { paddingTop: 13 },
  art: { alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.6, transform: [{ translateY: -4 }] },
  // The word lies across the lower third, a little wider than the drawing, so the drawing is still known.
  soon: { position: 'absolute', bottom: -2, borderRadius: 5, borderWidth: 1, paddingHorizontal: 5, minWidth: 48, alignItems: 'center' },
  soonText: { fontFamily: FONTS.bold, fontSize: 9.5, lineHeight: 13 },
  label: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  badge: { position: 'absolute', top: 4, end: 6, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  badgeTight: { top: 0, end: 0, paddingHorizontal: 4, paddingVertical: 0 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 10 },
  none: { fontFamily: FONTS.regular, fontSize: 13, textAlign: 'center', paddingVertical: 14 },
});
