/**
 * A prayer's own settings, opened from its row on the home page (Mohamed, 8 Dec: the
 * home page answers taps). The same settings as in «تنبيه كل صلاة» and «تعديل الأوقات»:
 * the alert type, the minutes offset and the alarm before it, plus a way to all settings.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { withAlert, withOffset } from '../../domain/settings';
import type { AlertMode, PrayerId } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { Segmented } from './Segmented';

interface Props {
  readonly prayer: PrayerId | null;
  /** Today's time of that prayer, as shown on the row. */
  readonly time: string;
  readonly onClose: () => void;
  /** Opens the alarm before this prayer (the sheet closes first). */
  readonly onPreAlarm: (id: PrayerId) => void;
  /** Opens the full settings page. */
  readonly onAllSettings?: () => void;
}

export function PrayerSheet({ prayer, time, onClose, onPreAlarm, onAllSettings }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, rtl, tokens: c } = useUi();
  if (!prayer) return null;
  const name = t.prayers[prayer];
  const pre = settings.preAlarms[prayer];
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const stepBtn = [styles.step, { borderColor: c.line }];
  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} testID="prayer-sheet" gap={14}>
      <View style={styles.head}>
        <Text testID="prayer-sheet-title" style={[styles.title, { color: c.ink }]}>{name}</Text>
        <Text style={[styles.time, { color: c.accent }]}>{time}</Text>
      </View>

      <Text style={[styles.label, { color: c.muted }]}>{t.settings.modeA11y(name)}</Text>
      <Segmented
        testID="prayer-sheet-alert"
        label={t.settings.modeA11y(name)}
        value={settings.alerts[prayer]}
        onChange={(mode: AlertMode) => updateSettings((s) => withAlert(s, prayer, mode))}
        options={(['adhan', 'notify', 'silent'] as const).map((m) => ({ value: m, label: t.settings.modes[m] }))}
        colors={seg}
        fill
      />

      <View style={[styles.row, { borderTopColor: c.line }]}>
        <Text style={[styles.rowTitle, { color: c.ink }]}>{t.settings.offsets}</Text>
        <View style={styles.stepper}>
          <Pressable testID="prayer-sheet-earlier" accessibilityRole="button" accessibilityLabel={t.settings.earlier(name)} onPress={() => updateSettings((s) => withOffset(s, prayer, -1))} style={stepBtn}>
            <Text style={[styles.stepText, { color: c.accent }]}>−</Text>
          </Pressable>
          <Text testID="prayer-sheet-offset" style={[styles.offset, { color: c.accent }]}>{t.settings.minutes(settings.offsets[prayer])}</Text>
          <Pressable testID="prayer-sheet-later" accessibilityRole="button" accessibilityLabel={t.settings.later(name)} onPress={() => updateSettings((s) => withOffset(s, prayer, 1))} style={stepBtn}>
            <Text style={[styles.stepText, { color: c.accent }]}>+</Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        testID="prayer-sheet-prealarm"
        accessibilityRole="button"
        accessibilityLabel={t.settings.preAlarm.bellA11y(name)}
        onPress={() => onPreAlarm(prayer)}
        style={[styles.row, { borderTopColor: c.line }]}
      >
        <View style={[styles.bell, pre.on ? { backgroundColor: c.accentSoft } : { borderWidth: 1, borderColor: c.line }]}>
          <Icon name={pre.on ? 'bell' : 'bellOff'} size={19} color={pre.on ? c.accent : c.muted} />
        </View>
        <View style={styles.grow}>
          <Text style={[styles.rowTitle, { color: c.ink }]}>{t.settings.preAlarm.title(name)}</Text>
          <Text style={[styles.hint, { color: c.muted }]}>{pre.on ? t.settings.preAlarm.summary(f.num(pre.minutes)) : t.home.preAlarmOff}</Text>
        </View>
      </Pressable>

      {onAllSettings ? (
        <Pressable testID="prayer-sheet-all" accessibilityRole="button" onPress={onAllSettings} style={[styles.all, { borderColor: c.accent }]}>
          <Text style={[styles.allText, { color: c.accent }]}>{t.home.allSettings}</Text>
        </Pressable>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  title: { fontFamily: FONTS.bold, fontSize: 22 },
  time: { fontFamily: FONTS.bold, fontSize: 20 },
  label: { fontFamily: FONTS.medium, fontSize: 13, marginBottom: -6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, minHeight: MIN_TOUCH },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15, flexShrink: 1 },
  grow: { flex: 1, gap: 2 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8, marginStart: 'auto' },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONTS.bold, fontSize: 20 },
  offset: { fontFamily: FONTS.bold, fontSize: 15, minWidth: 48, textAlign: 'center' },
  bell: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  all: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  allText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
