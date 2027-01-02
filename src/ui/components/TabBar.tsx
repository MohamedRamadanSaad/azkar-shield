/**
 * Bottom navigation: icon + label per tab, and a soft pill that glides to the
 * selected tab (native-driver spring). Follows the theme and dark mode.
 * A tab is as wide as its name needs and the rest is shared out, so «القرآن الكريم» stands
 * whole beside the short ones (Mohamed, 26 Dec).
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, type Tokens } from '../theme';
import { SECTION_COLORS, lighter } from './ColorTile';
import { Icon, type IconName } from './Icon';
import { QuranStarIcon } from './ColorIcons';
import { spot } from '../tour/spots';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  /** A shorter label shown under the icon when the full one would not fit («سحابة درع المسلم»); `label` stays its spoken name. */
  short?: string;
  icon: IconName;
  /** The section's colour (design ب): the icon in it, and the selected pill filled with it. */
  color?: string;
  /** Something new inside (رياض الصالحين in «المزيد»): a small dot on the icon. */
  dot?: boolean;
  /** How many new things are inside: a small number on the icon. */
  count?: string;
}

interface Props<K extends string> {
  items: readonly TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  tokens: Tokens;
  rtl: boolean;
  bottomInset: number;
  /** Told where a tab stands: its box from the bar's left, and the bar's height. */
  onPlace?: (key: K, place: { readonly x: number; readonly w: number; readonly bar: number }) => void;
}

/** A tab's colour: its own, or its section's (design ب). */
const colorOf = (item?: TabItem<string>): string | undefined => item && (item.color ?? (SECTION_COLORS as Record<string, string>)[item.icon]);

const PILL_W = 56;
const PILL_H = 32;

function TabBarView<K extends string>({ items, active, onChange, tokens, rtl, bottomInset, onPlace }: Props<K>) {
  const [width, setWidth] = useState(0);
  const [bar, setBar] = useState(0);
  const index = Math.max(
    0,
    items.findIndex((i) => i.key === active),
  );
  /** Each tab's own box, from the bar's start. Until all are known they are taken as equal. */
  const [boxes, setBoxes] = useState<Readonly<Record<string, { x: number; w: number }>>>({});
  const equal = width / Math.max(1, items.length);
  const box = items.every((i) => boxes[i.key]) ? boxes[items[index].key] : null;
  const tabW = width ? (box?.w ?? equal) : 0;
  const tabX = box ? (rtl ? width - box.x - box.w : box.x) : index * equal;
  // Never past a narrow tab's own place: «الرئيسية» at the screen's edge is narrower than the pill.
  const pillW = Math.min(PILL_W, Math.max(40, tabW - 4));
  const x = useRef(new Animated.Value(0)).current;
  const first = useRef(true);

  useEffect(() => {
    if (bar) items.forEach((i) => boxes[i.key] && onPlace?.(i.key, { ...boxes[i.key], bar }));
  }, [items, boxes, bar, onPlace]);

  useEffect(() => {
    if (!tabW) return;
    const target = (rtl ? -1 : 1) * (tabX + (tabW - pillW) / 2);
    if (first.current) {
      x.setValue(target);
      // It glides only once the tabs' own places are known.
      if (box) first.current = false;
      return;
    }
    Animated.spring(x, { toValue: target, useNativeDriver: true, damping: 18, stiffness: 180, mass: 0.8 }).start();
  }, [tabX, tabW, rtl, x]);

  return (
    <View
      testID="tab-bar"
      accessibilityRole="tablist"
      onLayout={(e) => {
        setWidth(e.nativeEvent.layout.width);
        setBar(e.nativeEvent.layout.height);
      }}
      style={[styles.bar, { backgroundColor: tokens.card, borderTopColor: tokens.line, paddingBottom: Math.max(bottomInset, 8) }]}
    >
      {tabW ? (
        <Animated.View
          testID="tab-pill"
          pointerEvents="none"
          style={[
            styles.pill,
            {
              width: pillW,
              backgroundColor: colorOf(items[index]) ? (tokens.mode === 'dark' ? `${colorOf(items[index])}40` : lighter(colorOf(items[index])!, 0.84)) : tokens.tabActiveBg,
              transform: [{ translateX: x }],
            },
          ]}
        />
      ) : null}
      {items.map((item) => {
        const selected = item.key === active;
        return (
          <Pressable
            key={item.key}
            // Where the tour finds it (ui/tour).
            ref={spot(`tab-${item.key}`)}
            collapsable={false}
            testID={`tab-${item.key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={item.count ? `${item.label} ${item.count}` : item.label}
            onPress={() => onChange(item.key)}
            onLayout={(e) => {
              const { x: at, width: w } = e.nativeEvent.layout;
              setBoxes((b) => (b[item.key]?.x === at && b[item.key]?.w === w ? b : { ...b, [item.key]: { x: at, w } }));
            }}
            // One with a long name gives way first where the bar is narrow, and the others keep their size.
            style={[styles.tab, item.short !== undefined && styles.long]}
          >
            <View style={styles.iconBox}>
              {/* The dot sits on the icon's top corner (a percentage inset drifted to the tab's edge on Android, Mohamed 12 Dec). */}
              <View style={styles.iconWrap}>
                {item.icon === 'quran' ? (
                  // A line drawing, so on the dark bar it takes a lighter green to read as well as the filled icons.
                  <QuranStarIcon size={26} color={tokens.mode === 'dark' ? lighter(colorOf(item) ?? tokens.accent, 0.35) : (colorOf(item) ?? tokens.accent)} />
                ) : (
                  <Icon name={item.icon} size={22} color={colorOf(item) ?? (selected ? tokens.accent : tokens.muted)} strokeWidth={2.1} />
                )}
                {item.dot ? <View testID={`tab-${item.key}-dot`} style={[styles.dot, { backgroundColor: '#E5484D', borderColor: tokens.card }]} /> : null}
                {item.count ? (
                  <View testID={`tab-${item.key}-count`} style={[styles.count, { backgroundColor: '#E5484D', borderColor: tokens.card }]}>
                    <Text allowFontScaling={false} style={styles.countText}>{item.count}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} maxFontSizeMultiplier={1.1} style={[styles.label, { color: selected ? tokens.ink : tokens.muted }, selected && styles.labelOn]}>
              {item.short ?? item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Drawn again only when a tab, the place or the colours change. */
export const TabBar = memo(TabBarView) as typeof TabBarView;

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  pill: { position: 'absolute', top: 8, start: 0, width: PILL_W, height: PILL_H, borderRadius: PILL_H / 2 },
  tab: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 44, minHeight: 52, alignItems: 'center', justifyContent: 'flex-start', gap: 4 },
  long: { flexShrink: 5 },
  iconWrap: { alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: -4, end: -7, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  count: { position: 'absolute', top: -7, start: 13, minWidth: 19, height: 19, borderRadius: 10, borderWidth: 2, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: FONTS.bold, fontSize: 10, lineHeight: 15, color: '#FFFFFF' },
  iconBox: { height: PILL_H, alignItems: 'center', justifyContent: 'center' },
  // Stretched to the tab's width so a long label (French «Calendrier») shrinks to fit instead of spilling.
  // A 1 dp side margin (was 2): at 320 dp with large text «Citadelle», «Fortaleza» and «Tasbeeh» keep
  // nearly their full size, and two full labels still never touch (audit, 21 Dec).
  label: { fontFamily: FONTS.medium, fontSize: 12, alignSelf: 'stretch', textAlign: 'center', paddingHorizontal: 1 },
  labelOn: { fontFamily: FONTS.bold },
});
