/**
 * One prayer's adhan settings (a user's request, 12 Dec), opened from the gear beside the prayer
 * in settings: the alert at its time (adhan, takbir, silent) and its voice, either the unified
 * sound of every prayer, one of the muezzins, or an audio file of the phone. A test plays the
 * choice; save keeps it. The alarm before the prayer keeps its own bell.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { FAJR_ADHANS, MUEZZINS, soundBase, VOICES, type Muezzin } from '../../data/muezzins';
import { FajrLine } from './FajrLine';
import { adhanOf, unifiedAdhan, type AdhanChoice } from '../../domain/adhanSound';
import { toWesternDigits } from '../../domain/arabic';
import { IQAMA_MAX, IQAMA_STEPS } from '../../domain/iqama';
import { withAlert } from '../../domain/settings';
import type { AlertMode, PickedSound, PrayerAdhan, PrayerId } from '../../domain/types';
import { forgetSound } from '../../services/soundPick';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import type { SoundPickers } from './PreAlarmSheet';
import { Segmented } from './Segmented';

interface Props {
  /** One sheet for one prayer: its draft is taken with the first draw (PrayerSheets gives it a key). */
  readonly prayer: PrayerId;
  /** Today's time of that prayer. */
  readonly at: Date;
  readonly onClose: () => void;
  readonly pickers: Pick<SoundPickers, 'file'>;
}

interface Draft {
  readonly mode: AlertMode;
  readonly own: PrayerAdhan | null;
  /** «الإقامة»: minutes after the adhan, 0 for none. */
  readonly iqama: number;
}

export function PrayerAdhanSheet({ prayer, at, onClose, pickers }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, lang, rtl, tokens: c } = useUi();
  // The draft is taken when the sheet opens; later setting changes come through save.
  const saved = settings.iqama[prayer];
  const [draft, setDraft] = useState<Draft>(() => ({ mode: settings.alerts[prayer], own: settings.prayerAdhan[prayer], iqama: saved }));
  const [playing, setPlaying] = useState<'adhan' | 'iqama' | null>(null);
  /** «رقم آخر»: what he writes, while its box is open. */
  const [typed, setTyped] = useState<string | null>(() => (saved && !IQAMA_STEPS.some((n) => n === saved) ? f.num(saved) : null));
  /** The file picked for this prayer, kept while another choice is tried. */
  const [file, setFile] = useState<PickedSound | null>(() => (draft.own?.source === 'file' ? draft.own.file : null));
  useEffect(() => () => prayerVibration.stopSound(), []);

  const s = t.settings.prayerAdhan;
  const name = t.prayers[prayer];
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const choiceName = (a: AdhanChoice) =>
    a.kind === 'file' ? a.file.name || t.settings.adhanFile : (MUEZZINS.find((m) => m.id === a.muezzin)?.name[lang] ?? '');
  const chooseFile = (picked: PickedSound) => {
    setFile(picked);
    setDraft({ ...draft, own: { source: 'file', file: picked } });
  };
  const pickFile = async () => {
    const picked = await pickers.file();
    if (picked) chooseFile(picked);
  };
  // The adhan is heard to its end (Mohamed, 1 Jan 2027); then the button is «تجربة» again.
  useEffect(() => {
    if (playing !== 'adhan') return;
    let began = false;
    const look = setInterval(() => {
      const on = prayerVibration.playingAlarm() !== null;
      if (began && !on) setPlaying(null);
      began ||= on;
    }, 1000);
    return () => clearInterval(look);
  }, [playing]);
  const stop = () => {
    prayerVibration.stopSound();
    setPlaying(null);
  };
  const testIqama = () => {
    stop();
    prayerVibration.playSound({ kind: 'raw', source: '', seconds: 0, title: t.notif.iqamaTitle(name), body: t.notif.iqamaBody, quiet: 'buzz' });
  };
  const test = () => {
    if (playing) return stop();
    const a = adhanOf({ ...settings, prayerAdhan: { ...settings.prayerAdhan, [prayer]: draft.own } }, prayer);
    const source = a.kind === 'file' ? { kind: 'uri' as const, source: a.file.uri } : { kind: 'raw' as const, source: soundBase(a.muezzin, prayer, 'adhan') };
    prayerVibration.playSound({ ...source, seconds: 0, title: s.title(name), body: f.clock(at) });
    setPlaying('adhan');
  };
  const save = () => {
    prayerVibration.stopSound();
    const before = settings.prayerAdhan[prayer];
    if (before?.source === 'file' && (draft.own?.source !== 'file' || draft.own.file.uri !== before.file.uri)) forgetSound(before.file);
    updateSettings((cur) => ({ ...withAlert(cur, prayer, draft.mode), prayerAdhan: { ...cur.prayerAdhan, [prayer]: draft.own }, iqama: { ...cur.iqama, [prayer]: draft.iqama } }));
    onClose();
  };

  const option = (testID: string, selected: boolean, title: string, hint: string, onPress: () => void, side?: ReactNode) => (
    <Pressable
      key={testID}
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, { borderColor: selected ? c.accent : c.line, backgroundColor: selected ? c.accentSoft : c.card, borderWidth: selected ? 2 : 1 }]}
    >
      <View style={[styles.radio, { borderColor: selected ? c.accent : c.muted }]}>{selected ? <View style={[styles.radioDot, { backgroundColor: c.accent }]} /> : null}</View>
      <View style={styles.grow}>
        <Text style={[styles.choiceTitle, { color: c.ink }]}>{title}</Text>
        <Text numberOfLines={2} ellipsizeMode="middle" style={[styles.hint, { color: c.muted }]}>
          {hint}
        </Text>
      </View>
      {side}
    </Pressable>
  );
  const voice = (m: Muezzin) =>
    option(`prayer-adhan-${m.id}`, draft.own?.source === 'muezzin' && draft.own.muezzin === m.id, m.name[lang], m.place[lang], () => setDraft({ ...draft, own: { source: 'muezzin', muezzin: m.id } }));

  const q = t.settings.iqama;
  const chip = (testID: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable key={testID} testID={testID} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} style={[styles.chip, { borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accent : c.card }]}>
      <Text style={[styles.chipText, { color: on ? c.onAccent : c.ink }]}>{label}</Text>
    </Pressable>
  );

  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} maxHeight="92%" testID="prayer-adhan-sheet">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <View>
          <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>
            {s.title(name)}
          </Text>
          <Text style={[styles.hint, { color: c.muted }]}>{s.sub(f.clock(at))}</Text>
        </View>

        <Text style={[styles.label, { color: c.muted }]}>{s.mode}</Text>
        <Segmented
          testID={`alert-${prayer}`}
          label={t.settings.modeA11y(name)}
          value={draft.mode}
          onChange={(mode: AlertMode) => setDraft({ ...draft, mode })}
          options={(['adhan', 'notify', 'silent'] as const).map((m) => ({ value: m, label: t.settings.modes[m] }))}
          colors={seg}
          fill
        />

        {/* «الإقامة» (Mohamed, 27 Dec): 5, 10, 15, 20, or a number he writes. */}
        <View testID="iqama" style={styles.iqama}>
          <Text style={[styles.choiceTitle, { color: c.ink }]}>{q.title}</Text>
          <Text style={[styles.hint, { color: c.muted }]}>{q.after}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={q.title} style={styles.chips}>
            {[0, ...IQAMA_STEPS].map((n) => chip(`iqama-${n}`, n ? f.num(n) : q.none, typed === null && draft.iqama === n, () => {
              setTyped(null);
              setDraft({ ...draft, iqama: n });
            }))}
            {chip('iqama-other', q.other, typed !== null, () => setTyped(typed ?? ''))}
          </View>
          {typed !== null ? (
            <TextInput
              testID="iqama-input"
              value={typed}
              onChangeText={(v) => {
                const n = Math.min(IQAMA_MAX, Number(toWesternDigits(v).replace(/\D/g, '') || 0));
                setTyped(n ? f.num(n) : '');
                setDraft({ ...draft, iqama: n });
              }}
              keyboardType="number-pad"
              maxLength={2}
              placeholder={q.input}
              placeholderTextColor={c.muted}
              accessibilityLabel={q.input}
              style={[styles.input, { color: c.ink, borderColor: c.line, backgroundColor: c.bg }]}
            />
          ) : null}
          {draft.iqama ? <Text testID="iqama-summary" style={[styles.choiceTitle, { color: c.accent }]}>{`${q.summary(f.num(draft.iqama))}${t.common.comma}${f.clock(new Date(at.getTime() + draft.iqama * 60_000))}`}</Text> : null}
          <Text style={[styles.hint, styles.iqamaHint, { color: c.muted }]}>{prayer === 'dhuhr' ? `${q.hint} ${q.friday}` : q.hint}</Text>
          <Pressable testID="iqama-test" accessibilityRole="button" onPress={testIqama} style={[styles.btn, styles.iqamaTest, { borderColor: c.accent }]}>
            <Icon name="bell" size={16} color={c.accent} />
            <Text style={[styles.btnText, { color: c.accent }]}>{q.test}</Text>
          </Pressable>
        </View>

        <Text style={[styles.label, { color: c.muted }]}>{s.sound}</Text>
        <Text style={[styles.note, { color: c.muted }]}>{s.soundNote}</Text>
        <View style={styles.choices}>
          {option('prayer-adhan-unified', draft.own === null, s.unified, s.unifiedHint(choiceName(unifiedAdhan(settings))), () => setDraft({ ...draft, own: null }))}
          {VOICES.map((m) => voice(m))}
          {/* The adhans that are Fajr's alone, under their line, and for Fajr only. */}
          {prayer === 'fajr' ? <FajrLine testID="prayer-adhan-fajr-line" /> : null}
          {prayer === 'fajr' ? FAJR_ADHANS.map((m) => voice(m)) : null}
          {option(
            'prayer-adhan-file',
            draft.own?.source === 'file',
            s.file,
            file ? file.name || t.settings.adhanFileHint : t.settings.preAlarm.notPicked,
            () => (file ? chooseFile(file) : void pickFile()),
            <Pressable testID="prayer-adhan-file-pick" accessibilityRole="button" accessibilityLabel={t.settings.adhanFilePick} onPress={() => void pickFile()} hitSlop={8}>
              <Text style={[styles.pick, { color: c.accent }]}>{t.settings.preAlarm.pick}</Text>
            </Pressable>,
          )}
        </View>

        <View style={styles.actions}>
          <Pressable testID="prayer-adhan-test" accessibilityRole="button" onPress={test} style={[styles.btn, { borderColor: c.accent, backgroundColor: playing === 'adhan' ? c.accent : 'transparent' }]}>
            <Icon name={playing === 'adhan' ? 'close' : 'play'} size={16} color={playing === 'adhan' ? c.onAccent : c.accent} />
            <Text style={[styles.btnText, { color: playing === 'adhan' ? c.onAccent : c.accent }]}>{playing === 'adhan' ? t.settings.preAlarm.stop : t.settings.preAlarm.test}</Text>
          </Pressable>
          <Pressable testID="prayer-adhan-save" accessibilityRole="button" onPress={save} style={[styles.btn, { backgroundColor: c.accent, borderColor: c.accent }]}>
            <Text style={[styles.btnText, { color: c.onAccent }]}>{t.settings.preAlarm.save}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10, paddingBottom: 12 },
  grow: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.bold, fontSize: 18 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 18 },
  note: { fontFamily: FONTS.regular, fontSize: 12.5 },
  label: { fontFamily: FONTS.semibold, fontSize: 13.5, marginTop: 4 },
  iqama: { gap: 6, marginTop: 4 },
  iqamaTest: { flex: 0, alignSelf: 'flex-start', paddingHorizontal: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  // Room at its end, so a line's last space never passes the sheet's edge.
  iqamaHint: { paddingEnd: 4 },
  chip: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  input: { minHeight: MIN_TOUCH + 4, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontFamily: FONTS.semibold, fontSize: 16 },
  choices: { gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 11, borderRadius: 14, minHeight: MIN_TOUCH + 4 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  choiceTitle: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  pick: { fontFamily: FONTS.semibold, fontSize: 12.5, paddingHorizontal: 4, paddingVertical: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TOUCH + 2, borderRadius: RADIUS.control, borderWidth: 1.5 },
  btnText: { fontFamily: FONTS.bold, fontSize: 15 },
});
