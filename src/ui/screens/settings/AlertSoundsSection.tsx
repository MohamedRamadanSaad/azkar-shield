/**
 * «أصوات مقترحة للتنبيهات» (Mohamed, 25 Dec), under the prayers' alerts: each sound the app suggests,
 * to hear, and to use for the alarm before any prayer or for the morning and evening azkar reminder.
 * Tapping one turns that alarm on with this sound; tapping it again puts the alarm back as it was.
 */
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { prayerVibration } from '../../../../modules/prayer-vibration';
import { ALERT_SOUNDS, type AlertSound } from '../../../data/alertSounds';
import { DEFAULT_PRE_ALARM } from '../../../domain/settings';
import { PRAYER_IDS } from '../../../domain/prayerTimes';
import type { AlertSoundId, AzkarReminder, PrayerId, PreAlarm, SessionKind } from '../../../domain/types';
import { FONTS, MIN_TOUCH } from '../../theme';
import { SectionTitle, SettingsCard } from '../../components/SettingsKit';
import { styles, useSettingsLook } from './look';

export function AlertSoundsSection() {
  const { settings, updateSettings, t, lang, c, title, hint } = useSettingsLook();
  const A = t.settings.alertSounds;
  const [playing, setPlaying] = useState<AlertSoundId | null>(null);
  // What each alarm was before a sound was put on it here, to put back while the page is open.
  const before = useRef<{ pre: Partial<Record<PrayerId, PreAlarm>>; azkar: Partial<Record<SessionKind, AzkarReminder>> }>({ pre: {}, azkar: {} });

  // The button goes back to «استماع» when the sound ends by itself.
  useEffect(() => {
    if (!playing) return;
    const watch = setInterval(() => {
      if (!prayerVibration.playingAlarm()) setPlaying(null);
    }, 1500);
    return () => clearInterval(watch);
  }, [playing]);
  useEffect(() => () => prayerVibration.stopSound(), []);

  const listen = (a: AlertSound) => {
    prayerVibration.stopSound();
    if (playing === a.id) return setPlaying(null);
    prayerVibration.playSound({ kind: 'raw', source: a.raw, seconds: 0, title: a.title[lang], body: a.from[lang] });
    setPlaying(a.id);
  };
  const togglePrayer = (id: PrayerId, a: AlertSound) => {
    const pre = settings.preAlarms[id];
    const on = pre.on && pre.sound === 'suggested' && pre.suggested === a.id;
    if (!on) before.current.pre[id] = pre;
    // Not put on here since the page opened: the alarm goes off, back to the takbir.
    const next: PreAlarm = on ? (before.current.pre[id] ?? { ...DEFAULT_PRE_ALARM, minutes: pre.minutes, pick: pre.pick }) : { ...pre, on: true, sound: 'suggested', suggested: a.id };
    updateSettings((s) => ({ ...s, preAlarms: { ...s.preAlarms, [id]: next } }));
  };
  const toggleAzkar = (kind: SessionKind, a: AlertSound) => {
    const r = settings.reminders[kind];
    const on = r.on && r.sound === a.id;
    if (!on) before.current.azkar[kind] = r;
    // Not put on here since the page opened: the reminder stays, with the phone's own sound.
    const next: AzkarReminder = on ? (before.current.azkar[kind] ?? { on: r.on, anchor: r.anchor, minutes: r.minutes }) : { ...r, on: true, sound: a.id };
    updateSettings((s) => ({ ...s, reminders: { ...s.reminders, [kind]: next } }));
  };

  return (
    <>
      <SectionTitle tokens={c}>{A.title}</SectionTitle>
      {ALERT_SOUNDS.map((a) => {
        const name = a.title[lang];
        const chips = [
          ...PRAYER_IDS.map((id) => ({ key: id, label: A.before(t.prayers[id]), on: settings.preAlarms[id].on && settings.preAlarms[id].sound === 'suggested' && settings.preAlarms[id].suggested === a.id, press: () => togglePrayer(id, a) })),
          ...(['m', 'e'] as const).map((k) => ({ key: `azkar-${k}`, label: t.azkarTitle[k], on: settings.reminders[k].on && settings.reminders[k].sound === a.id, press: () => toggleAzkar(k, a) })),
        ];
        return (
          <SettingsCard key={a.id} tokens={c} testID={`alert-sound-${a.id}`}>
            <View style={styles.row}>
              <View style={styles.grow}>
                <Text style={title}>{name}</Text>
                <Text style={[hint, own.hint]}>{a.from[lang]}</Text>
              </View>
              <Pressable
                testID={`alert-sound-play-${a.id}`}
                accessibilityRole="button"
                accessibilityLabel={playing === a.id ? t.settings.stopA11y(name) : t.settings.previewA11y(name)}
                onPress={() => listen(a)}
                style={[styles.previewBtn, { borderColor: c.accent }, playing === a.id && { backgroundColor: c.accent }]}
              >
                <Text style={[styles.previewText, { color: playing === a.id ? c.onAccent : c.accent }]}>{playing === a.id ? t.settings.stop : t.settings.preview}</Text>
              </Pressable>
            </View>
            <View style={[own.use, { borderTopColor: c.line }]}>
              <Text style={[hint, own.hint]}>{A.use}</Text>
              <View style={own.chips}>
                {chips.map((x) => (
                  <Pressable
                    key={x.key}
                    testID={`alert-sound-${a.id}-${x.key}`}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: x.on }}
                    accessibilityLabel={A.useA11y(name, x.label)}
                    onPress={x.press}
                    style={[own.chip, { backgroundColor: x.on ? c.accent : c.bg }]}
                  >
                    <Text style={[own.chipText, { color: x.on ? c.onAccent : c.ink }]}>{x.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </SettingsCard>
        );
      })}
      <Text style={[styles.hint, { color: c.muted }]}>{A.note}</Text>
    </>
  );
}

const own = StyleSheet.create({
  use: { borderTopWidth: 1, paddingTop: 10, paddingBottom: 12, gap: 8 },
  hint: { lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
