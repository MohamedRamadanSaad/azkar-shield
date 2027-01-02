/** Settings, alerts: each prayer's alert with its adhan and pre-alarm, sunrise, the adhan screen and vibration. */
import { Fragment, useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { prayerVibration } from '../../../../modules/prayer-vibration';
import { callerAt } from '../../../data/muezzins';
import { PRAYER_IDS } from '../../../domain/prayerTimes';
import { SILENCE_AFTER, SILENCE_LASTS } from '../../../domain/silence';
import type { PrayerId, SunriseAlert } from '../../../domain/types';
import { alarmsNow } from '../../../services/iphoneAlerts';
import { askExactAlarms, exactAlarmsAllowed } from '../../../services/notifications';
import { IPHONE_TEXT } from '../../../i18n/iphone';
import { IPHONE } from '../../../phone';
import { useOnForeground } from '../../useOnForeground';
import { AlarmBell } from '../../components/AlarmBell';
import { Icon } from '../../components/Icon';
import { adhanOf } from '../../../domain/adhanSound';
import { SectionTitle, SettingsCard, SwitchRow } from '../../components/SettingsKit';
import { Segmented } from '../../components/Segmented';
import { styles, useSettingsLook } from './look';

export function AlertsSection({ onAdhan, onAlarm }: { onAdhan: (id: PrayerId) => void; onAlarm: (id: PrayerId) => void }) {
  const { settings, snapshot, updateSettings, t, f, lang, c, card, row, divider, title, hint, h2, seg, besideTitle, timeOf } = useSettingsLook();
  /** «أذان، علي أحمد ملا»: the prayer's alert and, for the adhan, its voice. */
  const alertSummary = (id: PrayerId) => {
    const mode = t.settings.modes[settings.alerts[id]];
    if (settings.alerts[id] !== 'adhan') return mode;
    const a = adhanOf(settings, id);
    if (a.kind === 'file') return `${mode}${t.common.comma}${a.file.name || t.settings.adhanFile}`;
    const caller = callerAt(a.muezzin, id);
    // «أذان فجر يوم نصر أكتوبر» says adhan already: not «أذان، أذان…».
    return caller.fajrOnly ? caller.name[lang] : `${mode}${t.common.comma}${caller.name[lang]}`;
  };
  // Android 14+ asks the user before an app shows over the lock screen; checked again on return.
  const [fullScreen, setFullScreen] = useState(() => prayerVibration.canFullScreen());
  const [maySilence, setMaySilence] = useState(() => prayerVibration.canSilence());
  const [exact, setExact] = useState(true);
  useEffect(() => void exactAlarmsAllowed().then(setExact), []);
  useOnForeground(() => {
    void exactAlarmsAllowed().then(setExact);
    setFullScreen(prayerVibration.canFullScreen());
    setMaySilence(prayerVibration.canSilence());
  });
  const silence = settings.silence;
  // «السنن الرواتب بعد الأذان» (Mohamed, 13 Dec, restored 20 Dec).
  const rawatib = (
    <SwitchRow
      tokens={c}
      title={t.sunnah.settingsShow}
      hint={t.sunnah.settingsHint}
      value={settings.rawatib}
      onChange={(v) => updateSettings((s) => ({ ...s, rawatib: v }))}
      testID="rawatib-on"
      last
    />
  );
  // A vibration alone is Android's: an iPhone gives an app none while it is closed.
  const sunriseModes: readonly SunriseAlert[] = IPHONE ? ['notify', 'silent'] : ['notify', 'vibrate', 'silent'];
  const sunriseBeside = besideTitle(sunriseModes.map((m) => t.settings.sunriseModes[m]));
  return (
    <>
      <Text style={h2}>{t.settings.alerts}</Text>
      <View style={card}>
        {PRAYER_IDS.map((id) => (
          <Fragment key={id}>
          <View style={[row, divider, styles.rowLines]}>
            <View style={styles.grow}>
              <Text style={title}>{t.prayers[id]}</Text>
              <Text style={hint}>{settings.preAlarms[id].on ? `${timeOf(id)}${t.common.comma}${t.settings.preAlarm.summary(f.num(settings.preAlarms[id].minutes))}` : timeOf(id)}</Text>
              <Text testID={`alert-summary-${id}`} numberOfLines={2} style={[hint, { color: c.accent }]}>
                {alertSummary(id)}
              </Text>
              {settings.iqama[id] ? <Text testID={`iqama-summary-${id}`} style={hint}>{t.settings.iqama.summary(f.num(settings.iqama[id]))}</Text> : null}
            </View>
            <Pressable
              testID={`adhan-settings-${id}`}
              accessibilityRole="button"
              accessibilityLabel={t.settings.prayerAdhan.gearA11y(t.prayers[id])}
              accessibilityHint={alertSummary(id)}
              onPress={() => onAdhan(id)}
              style={[styles.bell, { borderWidth: 1, borderColor: c.line }]}
            >
              <Icon name="settings" size={19} color={c.accent} />
            </Pressable>
            <AlarmBell
              on={settings.preAlarms[id].on}
              onPress={() => onAlarm(id)}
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
                value={IPHONE && settings.sunrise.alert === 'vibrate' ? 'silent' : settings.sunrise.alert}
                onChange={(alert: SunriseAlert) => updateSettings((s) => ({ ...s, sunrise: { ...s.sunrise, alert } }))}
                options={sunriseModes.map((m) => ({ value: m, label: t.settings.sunriseModes[m] }))}
                colors={seg}
                fill={!sunriseBeside}
              />
            </View>
          ) : null}
          </Fragment>
        ))}
      </View>
      <Text style={[styles.hint, { color: c.muted }]}>{t.settings.notifyHint}</Text>
      {IPHONE ? <IphoneAlerts /> : null}
      {IPHONE ? null : <>

      {/* The next prayer, said once midway between two prayers (Mohamed, 27 Dec). */}
      <SectionTitle tokens={c}>{t.settings.nextPrayer.title}</SectionTitle>
      <SettingsCard tokens={c}>
        <SwitchRow
          tokens={c}
          title={t.settings.nextPrayer.show}
          hint={t.settings.nextPrayer.hint}
          value={settings.nextPrayerNote}
          onChange={(v) => updateSettings((s) => ({ ...s, nextPrayerNote: v }))}
          testID="next-prayer-note-on"
          last
        />
      </SettingsCard>

      {/* «خدمة الأذان» (Mohamed, 26 Dec), off unless chosen since 27 Dec: for the phones that close the app. */}
      <SectionTitle tokens={c}>{t.settings.adhanService.title}</SectionTitle>
      <SettingsCard tokens={c}>
        <SwitchRow
          tokens={c}
          title={t.settings.adhanService.show}
          hint={t.settings.adhanService.hint}
          value={settings.adhanAwake}
          onChange={(v) => {
            updateSettings((s) => ({ ...s, adhanAwake: v }));
            if (v && !exact) void askExactAlarms().then(setExact);
          }}
          testID="adhan-service-on"
          last={!settings.adhanAwake || exact}
        />
        {settings.adhanAwake && !exact ? (
          <View testID="adhan-service-allow" style={[styles.allowRow, { borderTopColor: c.line }]}>
            <Text style={[styles.hint, styles.grow, { color: c.ink }]}>{t.settings.adhanService.allow}</Text>
            <Pressable testID="adhan-service-allow-button" accessibilityRole="button" onPress={() => void askExactAlarms().then(setExact)} style={[styles.allowBtn, { borderColor: c.accent }]}>
              <Text style={[styles.allowText, { color: c.accent }]}>{t.settings.adhanScreenAllowButton}</Text>
            </Pressable>
          </View>
        ) : null}
      </SettingsCard>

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
        />
        {settings.adhanScreen && !fullScreen ? (
          <View testID="adhan-screen-allow" style={[styles.allowRow, { borderTopColor: c.line }]}>
            <Text style={[styles.hint, styles.grow, { color: c.ink }]}>{t.settings.adhanScreenAllow}</Text>
            <Pressable testID="adhan-screen-allow-button" accessibilityRole="button" onPress={() => prayerVibration.openFullScreenSettings()} style={[styles.allowBtn, { borderColor: c.accent }]}>
              <Text style={[styles.allowText, { color: c.accent }]}>{t.settings.adhanScreenAllowButton}</Text>
            </Pressable>
          </View>
        ) : null}
        {rawatib}
      </SettingsCard>

      {/* «صامت وقت الصلاة» (Mohamed, 25 Dec): silent after the adhan, then as the phone was. */}
      <SectionTitle tokens={c}>{t.settings.silence.title}</SectionTitle>
      <SettingsCard tokens={c}>
        <SwitchRow
          tokens={c}
          title={t.settings.silence.show}
          hint={t.settings.silence.hint}
          value={silence.on}
          onChange={(on) => {
            updateSettings((s) => ({ ...s, silence: { ...s.silence, on } }));
            if (on && !prayerVibration.canSilence()) prayerVibration.openSilenceSettings();
          }}
          testID="silence-on"
          last={!silence.on}
        />
        {silence.on && !maySilence ? (
          <View testID="silence-allow" style={[styles.allowRow, { borderTopColor: c.line }]}>
            <Text style={[styles.hint, styles.grow, { color: c.ink }]}>{t.settings.silence.allow}</Text>
            <Pressable testID="silence-allow-button" accessibilityRole="button" onPress={() => prayerVibration.openSilenceSettings()} style={[styles.allowBtn, { borderColor: c.accent }]}>
              <Text style={[styles.allowText, { color: c.accent }]}>{t.settings.adhanScreenAllowButton}</Text>
            </Pressable>
          </View>
        ) : null}
        {silence.on
          ? (['after', 'lasts'] as const).map((k) => (
              <View key={k} style={[row, k === 'after' && divider, styles.rowStack]}>
                <Text style={title}>{t.settings.silence[k]}</Text>
                <Segmented
                  testID={`silence-${k}`}
                  label={t.settings.silence[k]}
                  value={String(silence[k])}
                  onChange={(v) => updateSettings((s) => ({ ...s, silence: { ...s.silence, [k]: Number(v) } }))}
                  options={(k === 'after' ? SILENCE_AFTER : SILENCE_LASTS).map((n) => ({ value: String(n), label: f.num(n) }))}
                  colors={seg}
                  fill
                />
              </View>
            ))
          : null}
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
      </>}
      {IPHONE ? <SettingsCard tokens={c}>{rawatib}</SettingsCard> : null}
    </>
  );
}

/** What an iPhone's notifications can do, and «الأذان كمنبّه» where its system has alarms for apps (iOS 26 and later). */
function IphoneAlerts() {
  const { settings, updateSettings, lang, c } = useSettingsLook();
  const w = IPHONE_TEXT[lang];
  const [state, setState] = useState(() => prayerVibration.alarmsState());
  useOnForeground(() => setState(prayerVibration.alarmsState()));
  return (
    <>
      <Text testID="iphone-limits" style={[styles.hint, { color: c.muted }]}>{w.limits}</Text>
      {state === 'none' ? null : (
        <>
          <SectionTitle tokens={c}>{w.alarm.title}</SectionTitle>
          <SettingsCard tokens={c}>
            <SwitchRow
              tokens={c}
              title={w.alarm.show}
              hint={settings.adhanAwake && state === 'on' && alarmsNow.failed ? w.alarm.failed : w.alarm.hint}
              value={settings.adhanAwake && state === 'on'}
              onChange={(v) => {
                if (!v || state === 'on') return updateSettings((s) => ({ ...s, adhanAwake: v }));
                if (state === 'off') return void Linking.openSettings().catch(() => undefined);
                // Saved after he answers: the alerts are written again with every change.
                void prayerVibration.askAlarms().then((ok) => {
                  setState(ok ? 'on' : 'off');
                  if (ok) updateSettings((s) => ({ ...s, adhanAwake: true }));
                });
              }}
              testID="adhan-alarm-on"
              last={state !== 'off'}
            />
            {state === 'off' ? (
              <View testID="adhan-alarm-off" style={[styles.allowRow, { borderTopColor: c.line }]}>
                <Text style={[styles.hint, styles.grow, { color: c.ink }]}>{w.alarm.off}</Text>
              </View>
            ) : null}
          </SettingsCard>
        </>
      )}
    </>
  );
}
