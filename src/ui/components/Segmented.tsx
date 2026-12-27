/** Accessible segmented control (a row of toggle buttons). */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, MIN_TOUCH } from '../theme';
import { softLayout } from '../motion';
import { Icon, type IconName } from './Icon';

export interface SegmentOption<T extends string> {
  value: T;
  /** Shown, or read aloud only when the option has an icon. */
  label: string;
  /** An icon in place of the words (the calendar's month and times views). */
  icon?: IconName;
}

interface Props<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  colors: { track: string; active: string; activeInk: string; ink: string };
  testID?: string;
  /** Tighter padding for crowded toolbars (touch target stays 44 px tall). */
  compact?: boolean;
  /** Options share the whole width of the track. */
  fill?: boolean;
  /** Cap on how far the labels grow with the phone's text size (four short words in one row). */
  maxScale?: number;
  /** Lines a label may take before it shrinks (the ayah sheet's «معاني الكلمات» at large text). */
  lines?: number;
}

/** One word stays on one line and shrinks: over two lines a phone breaks it («Mukhtasa/r», 27 Dec). */
const lineCount = (label: string, lines: number) => (/\s/.test(label.trim()) ? lines : 1);

export function Segmented<T extends string>({ options, value, onChange, label, colors, testID, compact = false, fill = false, maxScale, lines = 1 }: Props<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} testID={testID} style={[styles.track, { backgroundColor: colors.track }]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={testID ? `${testID}-${o.value}` : undefined}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            onPress={() => {
              softLayout();
              onChange(o.value);
            }}
            style={[styles.option, compact && styles.optionCompact, fill && styles.optionFill, options.length > (fill ? 3 : 4) && styles.optionMany, selected && { backgroundColor: colors.active }]}
          >
            {o.icon ? (
              <Icon name={o.icon} size={20} color={selected ? colors.activeInk : colors.ink} />
            ) : (
              <Text numberOfLines={lineCount(o.label, lines)} adjustsFontSizeToFit minimumFontScale={fill && options.length > 3 ? 0.55 : 0.7} maxFontSizeMultiplier={maxScale} style={[styles.text, fill && styles.textFill, { color: selected ? colors.activeInk : colors.ink }]}>
                {/* A space at the end is measured with the word: without it a Samsung phone cuts the end of «طالبة» (25 Dec). */}
                {`${o.label} `}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Shrinks with its row when space is short; the labels then shrink a little (to 70%).
  track: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 2, flexShrink: 1 },
  optionFill: { flex: 1 },
  option: { minHeight: MIN_TOUCH, minWidth: 52, paddingHorizontal: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
  optionCompact: { minWidth: MIN_TOUCH, paddingHorizontal: 12 },
  /** Four sharing a row, or five (the Urdu ayah sheet), on a narrow phone. */
  optionMany: { minWidth: MIN_TOUCH, paddingHorizontal: 3 },
  textFill: { alignSelf: 'stretch' },
  text: { fontFamily: FONTS.semibold, fontSize: 13, textAlign: 'center' },
});
