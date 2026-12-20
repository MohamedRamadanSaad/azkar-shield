/** The tasmee sheet's small parts: the notice, buttons, chips, headings, the progress ring and toggles. */
import { Pressable, Switch, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon, type IconName } from '../../components/Icon';
import type { MushafColors } from '../mushafArt';
import { styles } from './tasmeeStyles';

export const Notice = ({ c, text }: { c: MushafColors; text: string }) => (
  <View style={[styles.notice, { borderColor: c.line }]}>
    <Icon name="contents" size={15} color={c.muted} />
    <Text testID="tasmee-notice" style={[styles.noticeText, { color: c.ink }]}>
      {text}
    </Text>
  </View>
);
export const Btn = ({ c, label, onPress, testID, primary = true, disabled = false }: { c: MushafColors; label: string; onPress: () => void; testID: string; primary?: boolean; disabled?: boolean }) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    style={[styles.btn, { backgroundColor: primary ? c.green : c.chip, opacity: disabled ? 0.5 : 1 }]}
  >
    <Text style={[styles.btnText, { color: primary ? c.onGreen : c.ink }]}>{label}</Text>
  </Pressable>
);
/** A small action of the player: an icon and a short word, a full touch target. */
export const Chip = ({ c, testID, icon, label, onPress, after }: { c: MushafColors; testID: string; icon: IconName; label: string; onPress: () => void; after?: boolean }) => {
  const glyph = <Icon name={icon} size={16} color={c.ink} />;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.actChip, { backgroundColor: c.chip }]}>
      {after ? null : glyph}
      <Text style={[styles.small, { color: c.ink }]}>{label}</Text>
      {after ? glyph : null}
    </Pressable>
  );
};
export const Head = ({ c, icon, title, body }: { c: MushafColors; icon: 'mic' | 'down' | 'quran' | 'close'; title: string; body?: string }) => (
  <View style={styles.head}>
    <View style={[styles.headIcon, { backgroundColor: c.chip }]}>
      <Icon name={icon} size={24} color={c.green} />
    </View>
    <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
    {body ? <Text style={[styles.body, { color: c.ink }]}>{body}</Text> : null}
  </View>
);
// A sura's share recited, as a ring (its track the chip colour, so it reads in both themes).
export const Ring = ({ value, color, track }: { value: number; color: string; track: string }) => {
  const size = 44;
  const r = (size - 6) / 2;
  const len = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={5} fill="none" />
      {value > 0 ? (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${Math.max(0.02, Math.min(1, value)) * len} ${len}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      ) : null}
    </Svg>
  );
};
export const Toggle = ({ c, label, hint, value, onChange, testID }: { c: MushafColors; label: string; hint: string; value: boolean; onChange: (v: boolean) => void; testID: string }) => (
  <View style={styles.toggle}>
    <View style={styles.flex}>
      <Text style={[styles.rowLabel, { color: c.ink }]}>{label}</Text>
      <Text style={[styles.hint, { color: c.muted }]}>{hint}</Text>
    </View>
    <Switch testID={testID} value={value} onValueChange={onChange} trackColor={{ true: c.green, false: c.line }} thumbColor={c.card} />
  </View>
);
