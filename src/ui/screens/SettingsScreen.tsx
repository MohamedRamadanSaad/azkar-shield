/** Settings: alert type per prayer, azkar reminders, location and reading size. */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { MUEZZINS } from '../../data/muezzins';
import type { Place } from '../../data/places';
import { toArabicDigits } from '../../domain/arabic';
import { METHOD_NAMES, PRAYER_IDS, PRAYER_NAMES } from '../../domain/prayerTimes';
import { withAlert, withOffset } from '../../domain/settings';
import type { AlertMode, CalcMethod, DeviceLocation, MuezzinId, WidgetTheme } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { PlacePicker } from '../components/PlacePicker';
import { Segmented } from '../components/Segmented';
import { FONTS, MIN_TOUCH, PALETTES, RADIUS } from '../theme';

const P = PALETTES.m;

const ALERT_OPTIONS = [
  { value: 'adhan', label: 'أذان' },
  { value: 'notify', label: 'تنبيه' },
  { value: 'silent', label: 'صامت' },
] as const;

const METHOD_OPTIONS = [
  { value: 'ummalqura', label: 'أم القرى' },
  { value: 'egyptian', label: 'المصرية' },
] as const;

const THEME_OPTIONS = [
  { value: 'dark', label: 'داكن' },
  { value: 'light', label: 'فاتح' },
] as const;

/** "+٢ د" / "−١ د" / "٠" for the per-prayer minute adjustment. */
function offsetLabel(n: number): string {
  if (n === 0) return toArabicDigits(0);
  return `${n > 0 ? '+' : '−'}${toArabicDigits(Math.abs(n))} د`;
}

/** Android exact-alarm permission: without it the adhan can ring minutes late. */
export interface ExactAlarmControl {
  check: () => Promise<boolean>;
  request: () => Promise<boolean>;
}

interface Props {
  onRequestLocation: () => Promise<DeviceLocation | null>;
  onPreviewAdhan: (id: MuezzinId) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
}

export function SettingsScreen({ onRequestLocation, onPreviewAdhan, onStopPreview, exactAlarms }: Props) {
  const { settings, snapshot, updateSettings } = useApp();
  const [exactOk, setExactOk] = useState(true);
  useEffect(() => {
    let alive = true;
    exactAlarms?.check().then((ok) => alive && setExactOk(ok)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [exactAlarms]);
  const allowExact = async () => {
    if (!exactAlarms) return;
    const ok = await exactAlarms.request();
    setExactOk(ok);
    // Re-plan so the pending alerts are rescheduled as exact alarms.
    if (ok) updateSettings((s) => ({ ...s }));
  };
  const [playing, setPlaying] = useState<MuezzinId | null>(null);
  useEffect(() => () => onStopPreview(), [onStopPreview]);
  const togglePreview = (id: MuezzinId) => {
    if (playing === id) {
      onStopPreview();
      setPlaying(null);
    } else {
      onPreviewAdhan(id);
      setPlaying(id);
    }
  };
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(false);
  const [picking, setPicking] = useState(false);

  const refreshLocation = async () => {
    setPicking(false);
    setLocating(true);
    setLocError(false);
    const loc = await onRequestLocation();
    setLocating(false);
    if (!loc) {
      setLocError(true);
      return;
    }
    const { method, ...location } = loc;
    updateSettings((s) => ({ ...s, location, method: method ?? s.method }));
  };

  const pickPlace = (p: Place) => {
    setPicking(false);
    setLocError(false);
    updateSettings((s) => ({
      ...s,
      location: { latitude: p.latitude, longitude: p.longitude, label: p.name, placeId: p.id },
      method: p.method,
    }));
  };

  const timeOf = (id: (typeof PRAYER_IDS)[number]) => snapshot.prayers.find((p) => p.id === id)?.time ?? '';

  return (
    <ScrollView style={{ backgroundColor: P.bg }} contentContainerStyle={styles.content} testID="settings-screen">
      <Text accessibilityRole="header" style={styles.h1}>التنبيهات</Text>

      {exactOk ? null : (
        <View style={styles.warn} testID="exact-alarm-warning">
          <Text style={styles.warnTitle}>الأذان ممكن يتأخر</Text>
          <Text style={styles.warnText}>الجهاز مش سامح للتطبيق ينبّه في الدقيقة بالظبط. فعّل «المنبهات والتذكيرات» للتطبيق.</Text>
          <Pressable testID="exact-alarm-allow" accessibilityRole="button" onPress={allowExact} style={styles.warnBtn}>
            <Text style={styles.warnBtnText}>السماح الآن</Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.h2}>تنبيه كل صلاة</Text>
      <View style={styles.card}>
        {PRAYER_IDS.map((id, i) => (
          <View key={id} style={[styles.row, i < PRAYER_IDS.length - 1 && styles.divider]}>
            <View>
              <Text style={styles.rowTitle}>{PRAYER_NAMES[id]}</Text>
              <Text style={styles.rowHint}>{timeOf(id)}</Text>
            </View>
            <Segmented
              testID={`alert-${id}`}
              label={`نوع تنبيه ${PRAYER_NAMES[id]}`}
              value={settings.alerts[id]}
              onChange={(mode: AlertMode) => updateSettings((s) => withAlert(s, id, mode))}
              options={ALERT_OPTIONS}
              colors={{ track: '#EEF2F0', active: P.accent, activeInk: P.onAccent, ink: P.muted }}
            />
          </View>
        ))}
      </View>

      <Text style={styles.h2}>صوت الأذان</Text>
      <View style={styles.card}>
        {MUEZZINS.map((m) => {
          const selected = settings.muezzin === m.id;
          const isPlaying = playing === m.id;
          return (
            <View key={m.id} style={[styles.row, styles.divider]}>
              <Pressable
                testID={`muezzin-${m.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${m.name}، ${m.place}`}
                onPress={() => updateSettings((s) => ({ ...s, muezzin: m.id }))}
                style={styles.muezzinPick}
              >
                <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
                <View style={styles.muezzinText}>
                  <Text style={styles.rowTitle}>{m.name}</Text>
                  <Text style={styles.rowHint}>{m.place}</Text>
                  {m.fajrLabel ? <Text style={styles.rowHint}>{m.fajrLabel}</Text> : null}
                </View>
              </Pressable>
              <Pressable
                testID={`preview-${m.id}`}
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? `إيقاف ${m.name}` : `استماع ${m.name}`}
                onPress={() => togglePreview(m.id)}
                style={[styles.previewBtn, isPlaying && styles.previewOn]}
              >
                <Text style={[styles.previewText, isPlaying && styles.previewTextOn]}>{isPlaying ? 'إيقاف' : 'استماع'}</Text>
              </Pressable>
            </View>
          );
        })}
        <View style={styles.row}>
          <View style={styles.muezzinText}>
            <Text style={styles.rowTitle}>أذان الفجر الخاص</Text>
            <Text style={styles.rowHint}>بصيغة «الصلاة خير من النوم» عند توفرها</Text>
          </View>
          <Switch
            testID="fajr-variant"
            accessibilityLabel="أذان الفجر الخاص"
            value={settings.fajrVariant}
            onValueChange={(v) => updateSettings((s) => ({ ...s, fajrVariant: v }))}
            trackColor={{ true: P.accent, false: '#C9D3CE' }}
          />
        </View>
      </View>

      <Text style={styles.h2}>تذكير الأذكار</Text>
      <View style={styles.card}>
        <View style={[styles.row, styles.divider]}>
          <View>
            <Text style={styles.rowTitle}>أذكار الصباح</Text>
            <Text style={styles.rowHint}>{`بعد الفجر بـ ${toArabicDigits(settings.reminderOffsetMin)} دقيقة`}</Text>
          </View>
          <Switch
            testID="morning-reminder"
            accessibilityLabel="تذكير أذكار الصباح"
            value={settings.morningReminder}
            onValueChange={(v) => updateSettings((s) => ({ ...s, morningReminder: v }))}
            trackColor={{ true: P.accent, false: '#C9D3CE' }}
          />
        </View>
        <View style={styles.row}>
          <View>
            <Text style={styles.rowTitle}>أذكار المساء</Text>
            <Text style={styles.rowHint}>{`بعد العصر بـ ${toArabicDigits(settings.reminderOffsetMin)} دقيقة`}</Text>
          </View>
          <Switch
            testID="evening-reminder"
            accessibilityLabel="تذكير أذكار المساء"
            value={settings.eveningReminder}
            onValueChange={(v) => updateSettings((s) => ({ ...s, eveningReminder: v }))}
            trackColor={{ true: P.accent, false: '#C9D3CE' }}
          />
        </View>
      </View>

      <Text style={styles.h2}>الحساب والموقع</Text>
      <View style={styles.card}>
        <View style={[styles.row, styles.divider]}>
          <View style={styles.muezzinText}>
            <Text style={styles.rowTitle}>الموقع</Text>
            <Text testID="location-label" style={styles.rowHint}>{settings.location.label}</Text>
            {locError ? <Text testID="location-error" style={styles.error}>تعذّر تحديد الموقع، تأكد من الإذن</Text> : null}
          </View>
          <Pressable testID="choose-place" accessibilityRole="button" onPress={() => setPicking(true)} style={styles.linkBtn}>
            <Text style={styles.value}>اختيار</Text>
          </Pressable>
          <Pressable testID="refresh-location" accessibilityRole="button" onPress={refreshLocation} disabled={locating} style={styles.linkBtn}>
            <Text style={styles.value}>{locating ? 'جارٍ التحديد…' : 'GPS'}</Text>
          </Pressable>
        </View>
        <View style={[styles.row, styles.divider]}>
          <View style={styles.muezzinText}>
            <Text style={styles.rowTitle}>طريقة الحساب</Text>
            <Text testID="method-name" style={styles.rowHint}>{METHOD_NAMES[settings.method]}</Text>
          </View>
          <Segmented
            testID="method"
            label="طريقة الحساب"
            compact
            value={settings.method}
            onChange={(m: CalcMethod) => updateSettings((s) => ({ ...s, method: m }))}
            options={METHOD_OPTIONS}
            colors={{ track: '#EEF2F0', active: P.accent, activeInk: P.onAccent, ink: P.muted }}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.rowTitle}>حجم خط الأذكار</Text>
          <View style={styles.stepper}>
            <Pressable
              testID="font-down"
              accessibilityRole="button"
              accessibilityLabel="تصغير الخط"
              onPress={() => updateSettings((s) => ({ ...s, fontSize: Math.max(16, s.fontSize - 2) }))}
              style={styles.stepBtn}
            >
              <Text style={styles.stepText}>−</Text>
            </Pressable>
            <Text testID="font-size" style={styles.value}>{toArabicDigits(settings.fontSize)}</Text>
            <Pressable
              testID="font-up"
              accessibilityRole="button"
              accessibilityLabel="تكبير الخط"
              onPress={() => updateSettings((s) => ({ ...s, fontSize: Math.min(34, s.fontSize + 2) }))}
              style={styles.stepBtn}
            >
              <Text style={styles.stepText}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <Text style={styles.h2}>شكل الودجت</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.muezzinText}>
            <Text style={styles.rowTitle}>لون الودجت</Text>
            <Text style={styles.rowHint}>يتغير على الشاشة الرئيسية فورًا</Text>
          </View>
          <Segmented
            testID="widget-theme"
            label="لون الودجت"
            compact
            value={settings.widgetTheme}
            onChange={(t: WidgetTheme) => updateSettings((s) => ({ ...s, widgetTheme: t }))}
            options={THEME_OPTIONS}
            colors={{ track: '#EEF2F0', active: P.accent, activeInk: P.onAccent, ink: P.muted }}
          />
        </View>
      </View>

      <Text style={styles.h2}>تعديل الأوقات بالدقائق</Text>
      <View style={styles.card} testID="offsets-card">
        {PRAYER_IDS.map((id, i) => (
          <View key={id} style={[styles.row, i < PRAYER_IDS.length - 1 && styles.divider]}>
            <View>
              <Text style={styles.rowTitle}>{PRAYER_NAMES[id]}</Text>
              <Text style={styles.rowHint}>{timeOf(id)}</Text>
            </View>
            <View style={styles.stepper}>
              <Pressable
                testID={`offset-${id}-down`}
                accessibilityRole="button"
                accessibilityLabel={`تبكير ${PRAYER_NAMES[id]} دقيقة`}
                onPress={() => updateSettings((s) => withOffset(s, id, -1))}
                style={styles.stepBtn}
              >
                <Text style={styles.stepText}>−</Text>
              </Pressable>
              <Text testID={`offset-${id}`} style={[styles.value, styles.offsetValue]}>{offsetLabel(settings.offsets[id])}</Text>
              <Pressable
                testID={`offset-${id}-up`}
                accessibilityRole="button"
                accessibilityLabel={`تأخير ${PRAYER_NAMES[id]} دقيقة`}
                onPress={() => updateSettings((s) => withOffset(s, id, 1))}
                style={styles.stepBtn}
              >
                <Text style={styles.stepText}>+</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
      <Text style={styles.hint}>لو الأذان في مسجدك متأخر دقيقة عن التطبيق اضغط + مرة، ويتحدث التنبيه والودجت تلقائيًا.</Text>

      <PlacePicker
        visible={picking}
        selectedId={settings.location.placeId}
        onPick={pickPlace}
        onUseGps={refreshLocation}
        onClose={() => setPicking(false)}
      />

      <View style={styles.note}>
        <Text style={styles.noteText}>موقعك يُستخدم على جهازك فقط لحساب الأوقات، ولا يُرسل لأي خادم.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 32, gap: 8 },
  h1: { fontFamily: FONTS.bold, fontSize: 22, color: P.ink, marginBottom: 8 },
  h2: { fontFamily: FONTS.semibold, fontSize: 14, color: P.muted, marginTop: 10 },
  card: { backgroundColor: P.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, gap: 8 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#EDF1EF' },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 16, color: P.ink },
  rowHint: { fontFamily: FONTS.regular, fontSize: 12, color: P.muted },
  value: { fontFamily: FONTS.semibold, fontSize: 14, color: P.accent },
  error: { fontFamily: FONTS.regular, fontSize: 12, color: '#B42318' },
  linkBtn: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, backgroundColor: '#EEF2F0', alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONTS.bold, fontSize: 20, color: P.ink },
  muezzinPick: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minHeight: MIN_TOUCH },
  muezzinText: { flex: 1, gap: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#9AAAA3', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: P.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: P.accent },
  previewBtn: { minHeight: 36, minWidth: 64, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: P.accent, alignItems: 'center', justifyContent: 'center' },
  previewOn: { backgroundColor: P.accent },
  previewText: { fontFamily: FONTS.semibold, fontSize: 13, color: P.accent },
  previewTextOn: { color: P.onAccent },
  warn: { backgroundColor: '#FFF4E0', borderColor: '#E7B65C', borderWidth: 1, borderRadius: 16, padding: 14, gap: 6, marginBottom: 6 },
  warnTitle: { fontFamily: FONTS.bold, fontSize: 15, color: '#7A4B00' },
  warnText: { fontFamily: FONTS.regular, fontSize: 13, color: '#7A4B00', lineHeight: 21 },
  warnBtn: { minHeight: MIN_TOUCH, borderRadius: 12, backgroundColor: '#B9801A', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  warnBtnText: { fontFamily: FONTS.semibold, fontSize: 14, color: '#FFFFFF' },
  offsetValue: { minWidth: 48, textAlign: 'center' },
  hint: { fontFamily: FONTS.regular, fontSize: 12, color: P.muted, lineHeight: 20, paddingHorizontal: 4 },
  note: { backgroundColor: P.chip, borderRadius: 16, padding: 14, marginTop: 12 },
  noteText: { fontFamily: FONTS.regular, fontSize: 13, color: P.chipInk, lineHeight: 22 },
});
