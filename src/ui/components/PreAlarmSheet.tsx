/**
 * The alarm before a prayer (Mohamed, 4 Dec; design board 39): on or off, minutes before
 * (5, 10, 15, 20), the sound (the adhan, a takbir, a ringtone of the phone, an audio file),
 * how long it plays, a test, and save. Opened from the bell beside each prayer in settings.
 */
import { adhanOf, muezzinOf } from '../../domain/adhanSound';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { soundBase } from '../../data/muezzins';
import { PRE_ALARM_MINUTES, PRE_ALARM_SECONDS, PRE_ALARM_SOUNDS } from '../../domain/settings';
import type { PickedSound, PrayerId, PreAlarm, PreAlarmSound } from '../../domain/types';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon, type IconName } from './Icon';
import { Segmented } from './Segmented';

/** The pickers, injectable in tests. */
export interface SoundPickers {
  ringtone(current: PickedSound | null): Promise<PickedSound | null>;
  file(): Promise<PickedSound | null>;
}

interface Props {
  readonly prayer: PrayerId | null;
  /** Today's time of that prayer. */
  readonly at: Date;
  readonly onClose: () => void;
  readonly pickers: SoundPickers;
}

const ICON: Record<PreAlarmSound, IconName> = { adhan: 'bell', takbir: 'star', ringtone: 'music', file: 'file' };

export function PreAlarmSheet({ prayer, at, onClose, pickers }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, rtl, tokens: c } = useUi();
  const [draft, setDraft] = useState<PreAlarm | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pickError, setPickError] = useState(false);
  useEffect(() => {
    setDraft(prayer ? settings.preAlarms[prayer] : null);
    setPlaying(false);
    setPickError(false);
    // The draft is taken when the sheet opens; later setting changes come through save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prayer]);
  useEffect(() => () => prayerVibration.stopSound(), []);

  if (!prayer || !draft) return null;
  const name = t.prayers[prayer];
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const time = f.clock(at);
  const ringsAt = () => f.clock(new Date(at.getTime() - draft.minutes * 60_000));
  const needsPick = draft.sound === 'ringtone' || draft.sound === 'file';
  const sourceOf = (): { kind: 'raw' | 'uri'; source: string } => {
    if (draft.sound === 'adhan') {
      const a = adhanOf(settings, prayer ?? undefined);
      return a.kind === 'file' ? { kind: 'uri', source: a.file.uri } : { kind: 'raw', source: soundBase(a.muezzin, prayer ?? undefined, 'adhan') };
    }
    if (needsPick && draft.pick) return { kind: 'uri', source: draft.pick.uri };
    return { kind: 'raw', source: soundBase(muezzinOf(settings, prayer ?? undefined), undefined, 'short') };
  };
  const choose = async (sound: PreAlarmSound) => {
    setPickError(false);
    if (sound === 'ringtone' || sound === 'file') {
      const picked = sound === 'ringtone' ? await pickers.ringtone(draft.pick) : await pickers.file();
      if (!picked) {
        if (sound === 'ringtone') setPickError(true);
        return;
      }
      setDraft({ ...draft, sound, pick: picked });
      return;
    }
    setDraft({ ...draft, sound });
  };
  const test = () => {
    if (playing) {
      prayerVibration.stopSound();
      setPlaying(false);
      return;
    }
    prayerVibration.playSound({ ...sourceOf(), seconds: draft.seconds, title: t.settings.preAlarm.title(name), body: t.notif.preBody(name, time) });
    setPlaying(true);
  };
  const save = () => {
    prayerVibration.stopSound();
    updateSettings((s) => ({ ...s, preAlarms: { ...s.preAlarms, [prayer]: draft } }));
    onClose();
  };

  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} maxHeight="92%" testID="pre-alarm-sheet">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <View style={styles.head}>
          <View style={styles.grow}>
            <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>
              {t.settings.preAlarm.title(name)}
            </Text>
            <Text style={[styles.hint, { color: c.muted }]}>{t.settings.preAlarm.sub(name, time, ringsAt())}</Text>
          </View>
          <Switch testID="pre-alarm-on" accessibilityLabel={t.settings.preAlarm.on} value={draft.on} onValueChange={(on) => setDraft({ ...draft, on })} trackColor={{ true: c.accent, false: c.line }} />
        </View>

        <Text style={[styles.label, { color: c.muted }]}>{t.settings.preAlarm.before}</Text>
        <Segmented testID="pre-alarm-minutes" label={t.settings.preAlarm.before} value={String(draft.minutes)} onChange={(v) => setDraft({ ...draft, minutes: Number(v) })} options={PRE_ALARM_MINUTES.map((m) => ({ value: String(m), label: t.settings.preAlarm.minutes(f.num(m)) }))} colors={seg} fill />

        <Text style={[styles.label, { color: c.muted }]}>{t.settings.preAlarm.sound}</Text>
        <View style={styles.choices}>
          {PRE_ALARM_SOUNDS.map((sound) => {
            const on = draft.sound === sound;
            const pickable = sound === 'ringtone' || sound === 'file';
            const sub = pickable && on && draft.pick ? draft.pick.name || t.settings.preAlarm.soundHints[sound] : t.settings.preAlarm.soundHints[sound];
            return (
              <Pressable key={sound} testID={`pre-alarm-sound-${sound}`} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => void choose(sound)} style={[styles.choice, { borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : c.card, borderWidth: on ? 2 : 1 }]}>
                <View style={[styles.choiceIcon, { backgroundColor: c.bg }]}>
                  <Icon name={ICON[sound]} size={18} color={c.accent} />
                </View>
                <View style={styles.grow}>
                  <Text style={[styles.choiceTitle, { color: c.ink }]}>{t.settings.preAlarm.sounds[sound]}</Text>
                  <Text numberOfLines={2} style={[styles.hint, { color: c.muted }]}>
                    {sub}
                  </Text>
                </View>
                {pickable ? <Text style={[styles.pick, { color: c.accent }]}>{t.settings.preAlarm.pick}</Text> : null}
              </Pressable>
            );
          })}
          {pickError ? (
            <Text testID="pre-alarm-pick-error" style={[styles.hint, { color: '#C8463B' }]}>
              {t.settings.preAlarm.noPicker}
            </Text>
          ) : null}
        </View>

        <Text style={[styles.label, { color: c.muted }]}>{t.settings.preAlarm.duration}</Text>
        <Segmented testID="pre-alarm-seconds" label={t.settings.preAlarm.duration} value={String(draft.seconds)} onChange={(v) => setDraft({ ...draft, seconds: Number(v) })} options={PRE_ALARM_SECONDS.map((n) => ({ value: String(n), label: t.settings.preAlarm.seconds(n) }))} colors={seg} fill />

        <View style={styles.actions}>
          <Pressable testID="pre-alarm-test" accessibilityRole="button" onPress={test} style={[styles.btn, { borderColor: c.accent, backgroundColor: playing ? c.accent : 'transparent' }]}>
            <Icon name={playing ? 'close' : 'play'} size={16} color={playing ? c.onAccent : c.accent} />
            <Text style={[styles.btnText, { color: playing ? c.onAccent : c.accent }]}>{playing ? t.settings.preAlarm.stop : t.settings.preAlarm.test}</Text>
          </Pressable>
          <Pressable testID="pre-alarm-save" accessibilityRole="button" onPress={save} style={[styles.btn, { backgroundColor: c.accent, borderColor: c.accent }]}>
            <Text style={[styles.btnText, { color: c.onAccent }]}>{t.settings.preAlarm.save}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10, paddingBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.bold, fontSize: 18 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 18 },
  label: { fontFamily: FONTS.semibold, fontSize: 13.5, marginTop: 4 },
  choices: { gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 11, borderRadius: 14, minHeight: MIN_TOUCH + 8 },
  choiceIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  choiceTitle: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  pick: { fontFamily: FONTS.semibold, fontSize: 12 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TOUCH + 2, borderRadius: RADIUS.control, borderWidth: 1.5 },
  btnText: { fontFamily: FONTS.bold, fontSize: 15 },
});
