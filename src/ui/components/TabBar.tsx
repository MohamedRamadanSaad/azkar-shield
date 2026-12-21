/**
 * Bottom navigation: icon + label per tab, and a soft pill that glides to the
 * selected tab (native-driver spring). Follows the theme and dark mode.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, type Tokens } from '../theme';
import { SECTION_COLORS, lighter } from './ColorTile';
import { Icon, type IconName } from './Icon';
import { QuranStarIcon } from './ColorIcons';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  /** A shorter label shown under the icon when the full one would not fit («الحصن»); `label` stays its spoken name. */
  short?: string;
  icon: IconName;
  /** The section's colour (design ب): the icon in it, and the selected pill filled with it. */
  color?: string;
  /** Something new inside (رياض الصالحين in «المزيد»): a small dot on the icon. */
  dot?: boolean;
}

interface Props<K extends string> {
  items: readonly TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  tokens: Tokens;
  rtl: boolean;
  bottomInset: number;
}

/** A tab's colour: its own, or its section's (design ب). */
const colorOf = (item?: TabItem<string>): string | undefined => item && (item.color ?? (SECTION_COLORS as Record<string, string>)[item.icon]);

const PILL_W = 56;
const PILL_H = 32;

export function TabBar<K extends string>({ items, active, onChange, tokens, rtl, bottomInset }: Props<K>) {
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    items.findIndex((i) => i.key === active),
  );
  const tabW = width / Math.max(1, items.length);
  const x = useRef(new Animated.Value(0)).current;
  const first = useRef(true);

  useEffect(() => {
    if (!tabW) return;
    const target = (rtl ? -1 : 1) * (index * tabW + (tabW - PILL_W) / 2);
    if (first.current) {
      x.setValue(target);
      first.current = false;
      return;
    }
    Animated.spring(x, { toValue: target, useNativeDriver: true, damping: 18, stiffness: 180, mass: 0.8 }).start();
  }, [index, tabW, rtl, x]);

  return (
    <View
      testID="tab-bar"
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.bar, { backgroundColor: tokens.card, borderTopColor: tokens.line, paddingBottom: Math.max(bottomInset, 8) }]}
    >
      {tabW ? (
        <Animated.View
          testID="tab-pill"
          pointerEvents="none"
          style={[
            styles.pill,
            {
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
            testID={`tab-${item.key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={item.label}
            onPress={() => onChange(item.key)}
            style={styles.tab}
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

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  pill: { position: 'absolute', top: 8, start: 0, width: PILL_W, height: PILL_H, borderRadius: PILL_H / 2 },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'flex-start', gap: 4 },
  iconWrap: { alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: -4, end: -7, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  iconBox: { height: PILL_H, alignItems: 'center', justifyContent: 'center' },
  // Stretched to the tab's width so a long label (French «Calendrier») shrinks to fit instead of spilling.
  // A 1 dp side margin (was 2): at 320 dp with large text «Citadelle», «Fortaleza» and «Tasbeeh» keep
  // nearly their full size, and two full labels still never touch (audit, 21 Dec).
  label: { fontFamily: FONTS.medium, fontSize: 12, alignSelf: 'stretch', textAlign: 'center', paddingHorizontal: 1 },
  labelOn: { fontFamily: FONTS.bold },
});
