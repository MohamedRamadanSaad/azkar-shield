/**
 * A prayer's own settings, opened from its row on the home page (Mohamed, 8 Dec: the
 * home page answers taps): the alert type, the muezzin (the general one, or its own: 13 Dec,
 * in place of the minutes offset, which stays in settings) and the alarm before it, plus a way
 * to all settings.
 */
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { MUEZZINS } from '../../data/muezzins';
import { adhanOf, unifiedAdhan, type AdhanChoice } from '../../domain/adhanSound';
import { withAlert } from '../../domain/settings';
import type { AlertMode, PrayerId } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { AlarmBell } from './AlarmBell';
import { BottomSheet } from './BottomSheet';
import { Segmented } from './Segmented';
import { softLayout } from '../motion';

interface Props {
  readonly prayer: PrayerId | null;
  /** Today's time of that prayer, as shown on the row. */
  readonly time: string;
  readonly onClose: () => void;
  /** Opens the alarm before this prayer (the sheet closes first). */
  readonly onPreAlarm: (id: PrayerId) => void;
  /** Opens the full settings page. */
  readonly onAllSettings?: () => void;
  /**
   * Opens the choice of this prayer's own muezzin (the sheet closes first). Without it the
   * «تخصيص المؤذن» row is not shown.
   */
  readonly onMuezzin?: (id: PrayerId) => void;
}

export function PrayerSheet({ prayer, time, onClose, onPreAlarm, onAllSettings, onMuezzin }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, lang, rtl, tokens: c } = useUi();
  if (!prayer) return null;
  const name = t.prayers[prayer];
  const pre = settings.preAlarms[prayer];
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const nameOf = (a: AdhanChoice) => (a.kind === 'file' ? a.file.name || t.settings.adhanFile : (MUEZZINS.find((m) => m.id === a.muezzin)?.name[lang] ?? ''));
  // «تخصيص المؤذن» (Mohamed, 13 Dec): off, dimmed, the prayer keeps the unified voice; switching it
  // on opens the muezzin choice; off again goes back to the unified voice.
  const own = settings.prayerAdhan[prayer] !== null;
  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} testID="prayer-sheet" gap={0}>
      {/* Scrolls on short phones with large text, so «جميع الإعدادات» stays above the navigation bar. */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} bounces={false}>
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

      {onMuezzin ? (
        <Pressable
          testID="prayer-sheet-muezzin"
          accessibilityRole="button"
          accessibilityState={{ disabled: !own }}
          disabled={!own}
          onPress={() => onMuezzin(prayer)}
          style={[styles.row, styles.afterSeg, { borderTopColor: c.line }]}
        >
          <View style={[styles.grow, !own && styles.dim]}>
            <Text style={[styles.rowTitle, { color: c.ink }]}>{t.settings.prayerAdhan.custom}</Text>
            <Text testID="prayer-sheet-muezzin-name" numberOfLines={2} style={[styles.hint, { color: own ? c.accent : c.muted }]}>
              {own ? nameOf(adhanOf(settings, prayer)) : t.settings.prayerAdhan.general(nameOf(unifiedAdhan(settings)))}
            </Text>
          </View>
          <Switch
            testID="prayer-sheet-muezzin-on"
            accessibilityLabel={t.settings.prayerAdhan.custom}
            value={own}
            onValueChange={(on) => (softLayout(), on ? onMuezzin(prayer) : updateSettings((s) => ({ ...s, prayerAdhan: { ...s.prayerAdhan, [prayer]: null } })))}
            trackColor={{ true: c.accent, false: c.line }}
          />
        </Pressable>
      ) : null}

      <Pressable
        testID="prayer-sheet-prealarm"
        accessibilityRole="button"
        accessibilityLabel={t.settings.preAlarm.bellA11y(name)}
        onPress={() => onPreAlarm(prayer)}
        style={[styles.row, { borderTopColor: c.line }]}
      >
        <View style={styles.grow}>
          <Text style={[styles.rowTitle, { color: c.ink }]}>{t.settings.preAlarm.title(name)}</Text>
          <Text style={[styles.hint, { color: c.muted }]}>{pre.on ? t.settings.preAlarm.summary(f.num(pre.minutes)) : t.home.preAlarmOff}</Text>
        </View>
        <AlarmBell on={pre.on} testID="prayer-sheet-bell" />
      </Pressable>

      {onAllSettings ? (
        <Pressable testID="prayer-sheet-all" accessibilityRole="button" onPress={onAllSettings} style={[styles.all, { borderColor: c.accent }]}>
          <Text style={[styles.allText, { color: c.accent }]}>{t.home.allSettings}</Text>
        </Pressable>
      ) : null}
      </ScrollView>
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
  dim: { opacity: 0.5 },
  scroll: { flexShrink: 1 },
  body: { gap: 14 },
  afterSeg: { marginTop: 6 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5 },
  all: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  allText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
