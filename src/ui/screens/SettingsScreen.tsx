/**
 * Settings: general (language, appearance, colour theme), prayer alerts, the
 * adhan voice, reminders, location and calculation, minute adjustments,
 * widget look and reading size.
 */
import { Fragment, useEffect, useState } from 'react';
import { AppState as RNAppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { MUEZZINS } from '../../data/muezzins';
import type { Place } from '../../data/places';
import { METHODS, PRAYER_IDS, computeDayTimes } from '../../domain/prayerTimes';
import { ADHAN_SECONDS, WIDGET_FONT, cleanWidgetFont, withOffset } from '../../domain/settings';
import { forgetSound, pickAudioFile, pickRingtone } from '../../services/soundPick';
import { fmt } from '../../i18n/format';
import type { Appearance, CalcMethod, DeviceLocation, MuezzinId, PrayerId, SunriseAlert, WidgetTheme } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { ExactAlarmWarning, type ExactAlarmControl } from '../components/ExactAlarmWarning';
import { AdhanCheckCard, type AdhanCheckDeps } from '../components/AdhanCheckCard';
import { TestToolsCard, type TestToolsDeps } from '../components/TestToolsCard';
import { useTestBuild } from '../useTestBuild';
import { TONE_LINES, star8 } from '../components/AppBackground';
import Svg, { Path } from 'react-native-svg';
import { BACKGROUND_TONES } from '../../domain/types';
import { installedBuild } from '../../services/appUpdate';
import VERSION from '../../../version.json';
import { AzkarSettingsPanel } from '../components/AzkarSettingsPanel';
import { AlarmBell } from '../components/AlarmBell';
import { LanguageTiles } from '../components/LanguageTiles';
import { MethodPicker } from '../components/MethodPicker';
import { PlacePicker } from '../components/PlacePicker';
import { Icon } from '../components/Icon';
import { PreAlarmSheet, type SoundPickers } from '../components/PreAlarmSheet';
import { PrayerAdhanSheet } from '../components/PrayerAdhanSheet';
import { adhanOf } from '../../domain/adhanSound';
import { SectionTitle, SettingsCard, SwitchRow } from '../components/SettingsKit';
import { Segmented } from '../components/Segmented';
import { THEMES, themeName } from '../themes';
import { FONTS, MIN_TOUCH, RADIUS, softCard } from '../theme';
import { useScreenSize } from '../useScreen';
import { locationLabel, useUi } from '../useUi';

/** Android exact-alarm permission: without it the adhan can ring minutes late. */
export type { ExactAlarmControl } from '../components/ExactAlarmWarning';

interface Props {
  onRequestLocation: () => Promise<DeviceLocation | null>;
  onPreviewAdhan: (id: MuezzinId) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
  /** «فحص الأذان»'s checks and actions (tests pass their own). */
  adhanCheck?: AdhanCheckDeps;
  /** Tests: shows «أدوات التجربة» with these, whatever the build. */
  testTools?: TestToolsDeps;
  /** The ringtone and file pickers (tests pass their own). */
  pickers?: SoundPickers;
}

const DEFAULT_PICKERS: SoundPickers = { ringtone: pickRingtone, file: pickAudioFile };

export function SettingsScreen({ onRequestLocation, onPreviewAdhan, onStopPreview, exactAlarms, adhanCheck, testTools, pickers = DEFAULT_PICKERS }: Props) {
  const testBuild = useTestBuild();
  const { settings, snapshot, updateSettings } = useApp();
  const { t, f, lang, tokens: c } = useUi();
  // Three theme cards a row, two on narrow phones so the names keep one line.
  const { width: screenW, fontScale } = useScreenSize();
  const themeW = screenW < 340 ? '48%' : '31%';
  const [playing, setPlaying] = useState<MuezzinId | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pickingMethod, setPickingMethod] = useState(false);
  const [alarmFor, setAlarmFor] = useState<PrayerId | null>(null);
  const [adhanFor, setAdhanFor] = useState<PrayerId | null>(null);
  /** «أذان، علي أحمد ملا»: the prayer's alert and, for the adhan, its voice. */
  const alertSummary = (id: PrayerId) => {
    const mode = t.settings.modes[settings.alerts[id]];
    if (settings.alerts[id] !== 'adhan') return mode;
    const a = adhanOf(settings, id);
    const voice = a.kind === 'file' ? a.file.name || t.settings.adhanFile : (MUEZZINS.find((m) => m.id === a.muezzin)?.name[lang] ?? '');
    return `${mode}${t.common.comma}${voice}`;
  };
  const todayTimes = computeDayTimes(new Date(), settings.location, settings.offsets, settings.method);
  const pickAdhanFile = async () => {
    const picked = await pickers.file();
    if (!picked) return;
    forgetSound(settings.adhanFile);
    updateSettings((s) => ({ ...s, adhanSource: 'file', adhanFile: picked }));
  };
  /**
   * A row's choices sit beside its title when they fit, else under it at full
   * width (long French or German labels on a narrow phone). About 7.5 dp per
   * character at 13 sp, 26 dp of padding per choice, 96 dp for the title.
   */
  const besideTitle = (labels: readonly string[]) => labels.join('').length * 7.5 * fontScale + labels.length * 26 + 96 <= screenW - 72;
  const methodAngles = (id: CalcMethod) => {
    const m = METHODS.find((x) => x.id === id)!;
    return t.settings.methodAngles(m.fajr, m.isha, m.ishaMinutes);
  };

  useEffect(() => () => onStopPreview(), [onStopPreview]);
  // Android 14+ asks the user before an app shows over the lock screen; checked again on return.
  const [fullScreen, setFullScreen] = useState(() => prayerVibration.canFullScreen());
  useEffect(() => {
    const sub = RNAppState.addEventListener?.('change', (st) => st === 'active' && setFullScreen(prayerVibration.canFullScreen()));
    return () => sub?.remove();
  }, []);

  const togglePreview = (id: MuezzinId) => {
    if (playing === id) {
      onStopPreview();
      setPlaying(null);
    } else {
      onPreviewAdhan(id);
      setPlaying(id);
    }
  };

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
    updateSettings((s) => ({ ...s, location: { latitude: p.latitude, longitude: p.longitude, label: p.name, placeId: p.id }, method: p.method }));
  };

  const timeOf = (id: (typeof PRAYER_IDS)[number]) => snapshot.prayers.find((p) => p.id === id)?.time ?? '';
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const card = [softCard(c, 20), styles.card];
  const row = styles.row;
  const divider = { borderBottomWidth: 1, borderBottomColor: c.line };
  const title = [styles.rowTitle, { color: c.ink }];
  const hint = [styles.rowHint, { color: c.muted }];
  const h2 = [styles.h2, { color: c.muted }];
  const stepBtn = [styles.stepBtn, { backgroundColor: c.bg }];
  const stepText = [styles.stepText, { color: c.ink }];

  const sunriseBeside = besideTitle((['notify', 'vibrate', 'silent'] as const).map((m) => t.settings.sunriseModes[m]));

  return (
    <ScrollView style={{ backgroundColor: 'transparent' }} contentContainerStyle={styles.content} testID="settings-screen">
      <ExactAlarmWarning control={exactAlarms} />

      <Text style={h2}>{t.settings.general}</Text>
      <View style={card}>
        {/* The language: one tile per language, its flag above its own name. */}
        <View style={[styles.langBlock, divider]}>
          <Text style={title}>{t.settings.language}</Text>
          <LanguageTiles value={settings.language} onPick={(language) => updateSettings((s) => ({ ...s, language }))} tokens={c} label={t.settings.language} />
        </View>
        <View style={[row, divider]}>
          <Text style={title}>{t.settings.appearance}</Text>
          <Segmented
            testID="appearance"
            label={t.settings.appearance}
            compact
            value={settings.appearance}
            onChange={(v: Appearance) => updateSettings((s) => ({ ...s, appearance: v }))}
            options={[{ value: 'light', label: t.settings.light }, { value: 'dark', label: t.settings.dark }]}
            colors={seg}
          />
        </View>
        <View style={styles.themeBlock}>
          <Text style={title}>{t.settings.theme}</Text>
          <View style={styles.themes} accessibilityRole="radiogroup" accessibilityLabel={t.settings.theme}>
            {THEMES.map((th) => {
              const selected = settings.themeId === th.id;
              return (
                <Pressable
                  key={th.id}
                  testID={`theme-${th.id}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={themeName(th, lang)}
                  onPress={() => updateSettings((s) => ({ ...s, themeId: th.id }))}
                  style={[styles.theme, { width: themeW, borderColor: selected ? c.accent : c.line, backgroundColor: selected ? c.accentSoft : 'transparent' }]}
                >
                  <View style={styles.swatches}>
                    {th.swatch.map((col) => (
                      <View key={col} style={[styles.swatch, { backgroundColor: col }]} />
                    ))}
                  </View>
                  <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={[styles.themeName, { color: c.ink }]}>{themeName(th, lang)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {/* The background pattern's colour (Mohamed, 16 Dec), or none. */}
        <View style={[styles.themeBlock, styles.toneBlock]}>
          <Text style={title}>{t.settings.bgTone}</Text>
          <View style={styles.tones} accessibilityRole="radiogroup" accessibilityLabel={t.settings.bgTone}>
            {BACKGROUND_TONES.map((tone) => {
              const selected = settings.backgroundTone === tone;
              const line = tone === 'off' ? null : c.mode === 'dark' ? TONE_LINES[tone].night : TONE_LINES[tone].day;
              return (
                <Pressable
                  key={tone}
                  testID={`bg-tone-${tone}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t.settings.bgTones[tone]}
                  onPress={() => updateSettings((s) => ({ ...s, backgroundTone: tone }))}
                  style={[styles.tone, { borderColor: selected ? c.accent : c.line, backgroundColor: c.bg }]}
                >
                  {line ? (
                    <Svg width={26} height={26} viewBox="0 0 64 64">
                      <Path d={star8(32, 32, 22)} fill="none" stroke={line} strokeWidth={4} />
                    </Svg>
                  ) : (
                    <Text style={[styles.toneOff, { color: c.muted }]}>{t.settings.bgTones.off}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <Text style={h2}>{t.settings.alerts}</Text>
      <View style={card}>
        {PRAYER_IDS.map((id) => (
          <Fragment key={id}>
          <View style={[row, divider]}>
            <View style={styles.grow}>
              <Text style={title}>{t.prayers[id]}</Text>
              <Text style={hint}>{settings.preAlarms[id].on ? `${timeOf(id)}${t.common.comma}${t.settings.preAlarm.summary(f.num(settings.preAlarms[id].minutes))}` : timeOf(id)}</Text>
              <Text testID={`alert-summary-${id}`} numberOfLines={2} style={[hint, { color: c.accent }]}>
                {alertSummary(id)}
              </Text>
            </View>
            <Pressable
              testID={`adhan-settings-${id}`}
              accessibilityRole="button"
              accessibilityLabel={t.settings.prayerAdhan.gearA11y(t.prayers[id])}
              accessibilityHint={alertSummary(id)}
              onPress={() => setAdhanFor(id)}
              style={[styles.bell, { borderWidth: 1, borderColor: c.line }]}
            >
              <Icon name="settings" size={19} color={c.accent} />
            </Pressable>
            <AlarmBell
              on={settings.preAlarms[id].on}
              onPress={() => setAlarmFor(id)}
              label={t.settings.preAlarm.bellA11y(t.prayers[id])}
              testID={`pre-alarm-${id}`}
            />
          </View>
          {id === 'fajr' ? (
            // Sunrise is not a prayer: no adhan, only a takbir, a vibration or nothing.
            <View style={[row, divider, !sunriseBeside && styles.rowStack]} testID="sunrise-row">
              <View style={!sunriseBeside && styles.stackHead}>
                <Text style={title}>{t.settings.sunrise}</Text>
                <Text style={hint}>{snapshot.sunrise.time}</Text>
              </View>
              <Segmented
                testID="alert-sunrise"
                label={t.settings.modeA11y(t.settings.sunrise)}
                value={settings.sunrise.alert}
                onChange={(alert: SunriseAlert) => updateSettings((s) => ({ ...s, sunrise: { ...s.sunrise, alert } }))}
                options={(['notify', 'vibrate', 'silent'] as const).map((m) => ({ value: m, label: t.settings.sunriseModes[m] }))}
                colors={seg}
                fill={!sunriseBeside}
              />
            </View>
          ) : null}
          </Fragment>
        ))}
      </View>
      <Text style={[styles.hint, { color: c.muted }]}>{t.settings.notifyHint}</Text>

      {/* «إظهار شاشة الأذان» (Mohamed, 13 Dec): the adhan screen by itself at each adhan. */}
      <SectionTitle tokens={c}>{t.settings.adhanScreen}</SectionTitle>
      <SettingsCard tokens={c}>
        <SwitchRow
          tokens={c}
          title={t.settings.adhanScreenShow}
          hint={t.settings.adhanScreenHint}
          value={settings.adhanScreen}
          onChange={(v) => {
            updateSettings((s) => ({ ...s, adhanScreen: v }));
            if (v && !prayerVibration.canFullScreen()) prayerVibration.openFullScreenSettings();
          }}
          testID="adhan-screen-on"
          last={!(settings.adhanScreen && !fullScreen)}
        />
        {settings.adhanScreen && !fullScreen ? (
          <View testID="adhan-screen-allow" style={[styles.allowRow, { borderTopColor: c.line }]}>
            <Text style={[styles.hint, styles.grow, { color: c.ink }]}>{t.settings.adhanScreenAllow}</Text>
            <Pressable testID="adhan-screen-allow-button" accessibilityRole="button" onPress={() => prayerVibration.openFullScreenSettings()} style={[styles.allowBtn, { borderColor: c.accent }]}>
              <Text style={[styles.allowText, { color: c.accent }]}>{t.settings.adhanScreenAllowButton}</Text>
            </Pressable>
          </View>
        ) : null}
      </SettingsCard>

      <SectionTitle tokens={c}>{t.settings.vibration}</SectionTitle>
      <SettingsCard tokens={c}>
        <SwitchRow
          tokens={c}
          title={t.settings.vibrateAdhan}
          hint={t.settings.vibrateAdhanHint}
          value={settings.vibration.adhan}
          onChange={(v) => updateSettings((s) => ({ ...s, vibration: { ...s.vibration, adhan: v } }))}
          testID="vibrate-adhan"
        />
        <SwitchRow
          tokens={c}
          title={t.settings.vibrateNotifications}
          hint={t.settings.vibrateNotificationsHint}
          value={settings.vibration.notifications}
          onChange={(v) => updateSettings((s) => ({ ...s, vibration: { ...s.vibration, notifications: v } }))}
          testID="vibrate-notifications"
          last
        />
      </SettingsCard>

      <Text style={h2}>{t.settings.muezzin}</Text>
      <View style={card}>
        {MUEZZINS.map((m, i) => {
          const selected = settings.muezzin === m.id && settings.adhanSource !== 'file';
          const isPlaying = playing === m.id;
          return (
            <View key={m.id} style={[row, i < MUEZZINS.length - 1 && divider]}>
              <Pressable
                testID={`muezzin-${m.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${m.name[lang]}${t.common.comma}${m.place[lang]}`}
                onPress={() => updateSettings((s) => ({ ...s, muezzin: m.id, adhanSource: 'muezzin' }))}
                style={styles.muezzinPick}
              >
                <View style={[styles.radio, { borderColor: selected ? c.accent : c.muted }]}>{selected ? <View style={[styles.radioDot, { backgroundColor: c.accent }]} /> : null}</View>
                <View style={styles.grow}>
                  <Text style={title}>{m.name[lang]}</Text>
                  <Text style={hint}>{m.place[lang]}</Text>
                </View>
              </Pressable>
              <Pressable
                testID={`preview-${m.id}`}
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? t.settings.stopA11y(m.name[lang]) : t.settings.previewA11y(m.name[lang])}
                onPress={() => togglePreview(m.id)}
                style={[styles.previewBtn, { borderColor: c.accent }, isPlaying && { backgroundColor: c.accent }]}
              >
                <Text style={[styles.previewText, { color: isPlaying ? c.onAccent : c.accent }]}>{isPlaying ? t.settings.stop : t.settings.preview}</Text>
              </Pressable>
            </View>
          );
        })}
        <View style={row}>
          <Pressable
            testID="adhan-file"
            accessibilityRole="radio"
            accessibilityState={{ selected: settings.adhanSource === 'file' }}
            accessibilityLabel={t.settings.adhanFile}
            onPress={() => (settings.adhanFile ? updateSettings((s) => ({ ...s, adhanSource: 'file' })) : void pickAdhanFile())}
            style={styles.muezzinPick}
          >
            <View style={[styles.radio, { borderColor: settings.adhanSource === 'file' ? c.accent : c.muted }]}>{settings.adhanSource === 'file' ? <View style={[styles.radioDot, { backgroundColor: c.accent }]} /> : null}</View>
            <View style={styles.grow}>
              <Text style={title}>{t.settings.adhanFile}</Text>
              <Text numberOfLines={1} ellipsizeMode="middle" adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.1} style={hint}>
                {settings.adhanFile ? settings.adhanFile.name || t.settings.adhanFileHint : t.settings.preAlarm.notPicked}
              </Text>
            </View>
          </Pressable>
          <Pressable testID="adhan-file-pick" accessibilityRole="button" accessibilityLabel={t.settings.adhanFilePick} onPress={() => void pickAdhanFile()} style={[styles.previewBtn, { borderColor: c.accent }]}>
            <Text style={[styles.previewText, { color: c.accent }]}>{t.settings.adhanFilePick}</Text>
          </Pressable>
        </View>
      </View>
      <View style={card}>
        <View style={[row, styles.rowStack]}>
          <View style={styles.durationHead}>
            <Text style={title}>{t.settings.adhanDuration}</Text>
            <Text style={hint}>{t.settings.adhanDurationHint}</Text>
          </View>
          <Segmented testID="adhan-seconds" label={t.settings.adhanDuration} value={String(settings.adhanSeconds)} onChange={(v) => updateSettings((s) => ({ ...s, adhanSeconds: Number(v) }))} options={ADHAN_SECONDS.map((n) => ({ value: String(n), label: t.settings.preAlarm.seconds(n) }))} colors={seg} fill />
        </View>
      </View>
      <PrayerAdhanSheet prayer={adhanFor} at={adhanFor ? todayTimes[adhanFor] : new Date()} onClose={() => setAdhanFor(null)} pickers={pickers} />
      <PreAlarmSheet prayer={alarmFor} at={alarmFor ? todayTimes[alarmFor] : new Date()} onClose={() => setAlarmFor(null)} pickers={pickers} />

      <AzkarSettingsPanel withKahf />

      <Text style={h2}>{t.settings.location}</Text>
      <View style={card}>
        <View style={[row, divider]}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.location}</Text>
            <Text testID="location-label" style={hint}>{locationLabel(settings)}</Text>
            {locError ? <Text testID="location-error" style={styles.error}>{t.settings.locationError}</Text> : null}
          </View>
          <Pressable testID="choose-place" accessibilityRole="button" onPress={() => setPicking(true)} style={styles.linkBtn}>
            <Text style={[styles.value, { color: c.accent }]}>{t.settings.choose}</Text>
          </Pressable>
          <Pressable testID="refresh-location" accessibilityRole="button" onPress={refreshLocation} disabled={locating} style={styles.linkBtn}>
            <Text style={[styles.value, { color: c.accent }]}>{locating ? t.settings.locating : t.settings.gps}</Text>
          </Pressable>
        </View>
        <SwitchRow
          tokens={c}
          title={t.settings.weather}
          hint={t.settings.weatherHint}
          value={settings.showWeather}
          onChange={(v) => updateSettings((s) => ({ ...s, showWeather: v }))}
          testID="show-weather"
        />
        <View style={[row, divider, styles.rowTall]}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.method}</Text>
            <Text testID="method-name" style={hint}>{t.methodsLong[settings.method]}</Text>
            <Text testID="method-angles" style={hint}>{methodAngles(settings.method)}</Text>
          </View>
          <Pressable testID="method" accessibilityRole="button" accessibilityLabel={t.settings.methodPick} onPress={() => setPickingMethod(true)} style={styles.linkBtn}>
            <Text style={[styles.value, { color: c.accent }]}>{t.settings.choose}</Text>
          </Pressable>
        </View>
        <View style={row}>
          <Text style={title}>{t.settings.fontSize}</Text>
          <View style={styles.stepper}>
            <Pressable testID="font-down" accessibilityRole="button" accessibilityLabel={t.settings.smaller} onPress={() => updateSettings((s) => ({ ...s, fontSize: Math.max(16, s.fontSize - 2) }))} style={stepBtn}>
              <Text style={stepText}>−</Text>
            </Pressable>
            <Text testID="font-size" style={[styles.value, { color: c.accent }]}>{f.num(settings.fontSize)}</Text>
            <Pressable testID="font-up" accessibilityRole="button" accessibilityLabel={t.settings.larger} onPress={() => updateSettings((s) => ({ ...s, fontSize: Math.min(34, s.fontSize + 2) }))} style={stepBtn}>
              <Text style={stepText}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <Text style={h2}>{t.settings.offsets}</Text>
      <View style={card} testID="offsets-card">
        {PRAYER_IDS.map((id, i) => (
          <View key={id} style={[row, i < PRAYER_IDS.length - 1 && divider]}>
            <View>
              <Text style={title}>{t.prayers[id]}</Text>
              <Text style={hint}>{timeOf(id)}</Text>
            </View>
            <View style={styles.stepper}>
              <Pressable testID={`offset-${id}-down`} accessibilityRole="button" accessibilityLabel={t.settings.earlier(t.prayers[id])} onPress={() => updateSettings((s) => withOffset(s, id, -1))} style={stepBtn}>
                <Text style={stepText}>−</Text>
              </Pressable>
              <Text testID={`offset-${id}`} style={[styles.value, styles.offsetValue, { color: c.accent }]}>{t.settings.minutes(settings.offsets[id])}</Text>
              <Pressable testID={`offset-${id}-up`} accessibilityRole="button" accessibilityLabel={t.settings.later(t.prayers[id])} onPress={() => updateSettings((s) => withOffset(s, id, 1))} style={stepBtn}>
                <Text style={stepText}>+</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
      <Text style={[styles.hint, { color: c.muted }]}>{t.settings.offsetsHint}</Text>

      <Text style={h2}>{t.settings.widget}</Text>
      <View style={card}>
        <View style={row}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.widgetColor}</Text>
            <Text style={hint}>{t.settings.widgetHint}</Text>
          </View>
          <Segmented
            testID="widget-theme"
            label={t.settings.widgetColor}
            compact
            value={settings.widgetTheme}
            onChange={(v: WidgetTheme) => updateSettings((s) => ({ ...s, widgetTheme: v }))}
            options={[{ value: 'dark', label: t.settings.dark }, { value: 'light', label: t.settings.light }]}
            colors={seg}
          />
        </View>
        <View style={[row, divider]}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.widgetFont}</Text>
            <Text style={hint}>{t.settings.widgetFontHint}</Text>
          </View>
          <View style={styles.stepper}>
            <Pressable
              testID="widget-font-down"
              accessibilityRole="button"
              accessibilityLabel={t.settings.widgetFontDown}
              disabled={settings.widgetFont <= WIDGET_FONT.min}
              onPress={() => updateSettings((s) => ({ ...s, widgetFont: cleanWidgetFont(s.widgetFont - WIDGET_FONT.step) }))}
              style={[stepBtn, settings.widgetFont <= WIDGET_FONT.min && styles.stepOff]}
            >
              <Text style={stepText}>−</Text>
            </Pressable>
            <Text testID="widget-font" style={[styles.value, styles.offsetValue, { color: c.accent }]}>{fmt(lang).percent(Math.round(settings.widgetFont * 100))}</Text>
            <Pressable
              testID="widget-font-up"
              accessibilityRole="button"
              accessibilityLabel={t.settings.widgetFontUp}
              disabled={settings.widgetFont >= WIDGET_FONT.max}
              onPress={() => updateSettings((s) => ({ ...s, widgetFont: cleanWidgetFont(s.widgetFont + WIDGET_FONT.step) }))}
              style={[stepBtn, settings.widgetFont >= WIDGET_FONT.max && styles.stepOff]}
            >
              <Text style={stepText}>+</Text>
            </Pressable>
          </View>
        </View>
        <SwitchRow
          tokens={c}
          title={t.settings.sunriseInWidget}
          value={settings.sunrise.showInWidget}
          onChange={(v) => updateSettings((s) => ({ ...s, sunrise: { ...s.sunrise, showInWidget: v } }))}
          testID="sunrise-in-widget"
          last
        />
      </View>

      <MethodPicker
        visible={pickingMethod}
        value={settings.method}
        onPick={(m) => {
          updateSettings((s) => ({ ...s, method: m }));
          setPickingMethod(false);
        }}
        onClose={() => setPickingMethod(false)}
        tokens={c}
        t={t}
        lang={lang}
      />
      <PlacePicker visible={picking} selectedId={settings.location.placeId} onPick={pickPlace} onUseGps={refreshLocation} onClose={() => setPicking(false)} tokens={c} t={t} lang={lang} />

      {/* At the end, small and folded (Mohamed, 16 Dec): the details open on a tap. */}
      <AdhanCheckCard settings={settings} reschedule={() => updateSettings((s) => ({ ...s }))} deps={adhanCheck} />
      {testBuild || testTools ? <TestToolsCard deps={testTools} /> : null}
      <Text style={[styles.hint, { color: c.muted }]}>{t.settings.note}</Text>
      <View style={styles.links}>
        <Pressable testID="official-website" accessibilityRole="link" onPress={() => Linking.openURL(WEBSITE_URL).catch(() => undefined)} style={styles.privacyLink}>
          <Text style={[styles.privacyText, { color: c.accent }]}>{t.settings.website}</Text>
        </Pressable>
        <Text style={[styles.linkDot, { color: c.muted }]}>·</Text>
        <Pressable testID="privacy-policy" accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined)} style={styles.privacyLink}>
          <Text style={[styles.privacyText, { color: c.accent }]}>{t.settings.privacy}</Text>
        </Pressable>
      </View>
      {/* Which build this is (Mohamed, 16 Dec: the store shows only «1.2.7» for every test build). */}
      <Text testID="app-version" style={[styles.version, { color: c.muted }]}>
        {t.settings.version(VERSION.name.split('.').map((n) => f.num(Number(n))).join(lang === 'ar' ? '٫' : '.'), installedBuild() === null ? null : f.num(installedBuild()!))}
      </Text>
    </ScrollView>
  );
}

/** Public privacy policy (Arabic and English), also linked from the store listing. */
export const PRIVACY_POLICY_URL = 'https://gist.github.com/MohamedRamadanSaad/ca339557d5f8d63f6f490a996f904c54';

/** The app's official page on سبيل المؤمنين. */
export const WEBSITE_URL = 'https://sabil-elmomneen.org/apps/muslim-shield';
/** The app's Facebook page (Mohamed, 17 Dec). */
export const FACEBOOK_URL = 'https://www.facebook.com/share/1CvLGZcuZm/';

const styles = StyleSheet.create({
  toneBlock: { paddingTop: 4 },
  tones: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tone: { minWidth: 42, height: 42, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  toneOff: { fontFamily: FONTS.semibold, fontSize: 12 },
  allowRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth },
  // Outlined, radius 14: the same as the other «allow» buttons in settings (design أ, 13 Dec).
  allowBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, justifyContent: 'center' },
  allowText: { fontFamily: FONTS.semibold, fontSize: 14 },
  langBlock: { paddingVertical: 14, gap: 10 },
  // A row with a title and two hint lines.
  rowTall: { paddingVertical: 10 },
  // Title and time on one line, the choices under them at full width.
  rowStack: { flexDirection: 'column', alignItems: 'stretch', paddingVertical: 10 },
  stackHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 10 },
  linkDot: { fontFamily: FONTS.semibold, fontSize: 14 },
  privacyLink: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  version: { fontFamily: FONTS.regular, fontSize: 12, textAlign: 'center', marginTop: 2, writingDirection: 'auto' },
  privacyText: { fontFamily: FONTS.semibold, fontSize: 14, textDecorationLine: 'underline' },
  content: { padding: 20, paddingTop: 8, paddingBottom: 40, gap: 10 },
  h2: { fontFamily: FONTS.semibold, fontSize: 14, marginTop: 10 },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, gap: 8 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  rowHint: { fontFamily: FONTS.regular, fontSize: 12 },
  grow: { flex: 1, gap: 2 },
  topDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  value: { fontFamily: FONTS.semibold, fontSize: 14 },
  error: { fontFamily: FONTS.regular, fontSize: 12, color: '#B3261E' },
  linkBtn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepOff: { opacity: 0.35 },
  stepBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONTS.bold, fontSize: 20 },
  offsetValue: { minWidth: 56, textAlign: 'center' },
  bell: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginStart: 6 },
  durationHead: { marginBottom: 10 },
  muezzinPick: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minHeight: MIN_TOUCH, paddingVertical: 8 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  previewBtn: { minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  previewText: { fontFamily: FONTS.semibold, fontSize: 13 },
  themeBlock: { paddingVertical: 12, gap: 10 },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  theme: { borderRadius: 14, borderWidth: 1.5, padding: 8, gap: 6, alignItems: 'center' },
  swatches: { flexDirection: 'row', gap: 4 },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' },
  themeName: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 21, textAlign: 'center' },
  hint: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 20, paddingHorizontal: 4 },
});
