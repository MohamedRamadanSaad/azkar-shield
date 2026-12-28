/**
 * Putting a chosen clip on an alarm (Mohamed, 28 Dec: «لازم في وقت محدد… هل تستبدل المنبه الحالي»), in three steps:
 * the alarms, each with what it is now; the time of the one he taps; and, when another sound is on it already, a
 * question before it is replaced. They are the same alarms as the bell beside each prayer and the azkar's settings.
 */
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { alertSound } from '../../data/alertSounds';
import { reminderAt } from '../../domain/azkarTime';
import { clipWords, type Clip } from '../../domain/clips';
import { PRAYER_IDS, computeDayTimes } from '../../domain/prayerTimes';
import { DEFAULT_PRE_ALARM, REMINDER_MINUTES } from '../../domain/settings';
import type { AzkarReminder, PrayerId, PreAlarm, ReminderAnchor, SessionKind } from '../../domain/types';
import { comma } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { useBackStep } from '../backSteps';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { PreMinutes } from '../components/PreMinutes';
import { Segmented } from '../components/Segmented';
import { Stepper } from '../components/SettingsKit';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';

/** An alarm in words: when it is, on the clock today, and with what sound. */
export function useAlarmWords() {
  const { now, settings } = useApp();
  const { t, f, lang } = useUi();
  const times = computeDayTimes(now, settings.location, settings.offsets, settings.method, settings.asr);
  const nameOf = (id: string | undefined): string | null => {
    const kept = settings.clips.find((x) => x.id === id);
    return kept ? clipWords(kept, lang).name : (alertSound(id)?.title[lang] ?? null);
  };
  const say = (when: string, clock: string, sound: string) => [when, clock, sound].join(comma(lang));
  const prayer = (id: PrayerId, a: PreAlarm = settings.preAlarms[id], clip?: string) => {
    const clock = f.clock(new Date(times[id].getTime() - a.minutes * 60_000));
    const sound = clip ?? (a.sound === 'suggested' ? nameOf(a.suggested) : a.pick && (a.sound === 'ringtone' || a.sound === 'file') ? a.pick.name : null) ?? t.settings.preAlarm.sounds[a.sound];
    return { at: times[id], clock, line: say(t.settings.preAlarm.summary(f.num(a.minutes)), clock, sound) };
  };
  const azkar = (kind: SessionKind, r: AzkarReminder = settings.reminders[kind], clip?: string) => {
    const clock = f.clock(reminderAt(kind, times, r));
    return { clock, line: say(t.settings.reminderWhen(kind, r.anchor, r.minutes), clock, clip ?? nameOf(r.sound) ?? t.clips.phoneSound) };
  };
  return { prayer, azkar };
}

type Target = { readonly on: 'prayer'; readonly id: PrayerId } | { readonly on: 'azkar'; readonly id: SessionKind };
interface Draft {
  readonly to: Target;
  readonly minutes: number;
  readonly anchor: ReminderAnchor;
  /** The question «هل تستبدل المنبّه الحالي؟» is up. */
  readonly asking: boolean;
}

interface Props {
  readonly clip: Clip;
  readonly getting: boolean;
  readonly failed: boolean;
  /** Brings the clip to the phone; null when it could not come. */
  readonly get: (c: Clip) => Promise<unknown>;
  readonly onClose: () => void;
}

export function ClipAlarmSheet({ clip, getting, failed, get, onClose }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, lang, rtl, tokens: c } = useUi();
  const w = t.clips;
  const words = useAlarmWords();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(false);
  useBackStep(!!draft, () => setDraft(null));
  useBackStep(!!draft?.asking, () => setDraft((d) => d && { ...d, asking: false }));
  const clipName = clipWords(clip, lang).name;

  const stateOf = (to: Target) => {
    if (to.on === 'prayer') {
      const a = settings.preAlarms[to.id];
      return { title: t.settings.preAlarm.title(t.prayers[to.id]), on: a.on, mine: a.on && a.sound === 'suggested' && a.suggested === clip.id, line: a.on ? words.prayer(to.id).line : w.none };
    }
    const r = settings.reminders[to.id];
    return { title: t.azkarTitle[to.id], on: r.on, mine: r.on && r.sound === clip.id, line: r.on ? words.azkar(to.id).line : w.none };
  };
  const pick = (to: Target) => {
    setSaved(false);
    const r = to.on === 'azkar' ? settings.reminders[to.id] : null;
    setDraft({ to, minutes: r ? r.minutes : settings.preAlarms[to.id as PrayerId].minutes, anchor: r ? r.anchor : 'before', asking: false });
  };
  const nextOf = (d: Draft): PreAlarm | AzkarReminder =>
    d.to.on === 'prayer' ? { ...settings.preAlarms[d.to.id], on: true, minutes: d.minutes, sound: 'suggested', suggested: clip.id } : { on: true, anchor: d.anchor, minutes: d.minutes, sound: clip.id };
  const write = ({ to }: Draft, next: PreAlarm | AzkarReminder) => {
    updateSettings((s) => (to.on === 'prayer' ? { ...s, preAlarms: { ...s.preAlarms, [to.id]: next as PreAlarm } } : { ...s, reminders: { ...s.reminders, [to.id]: next as AzkarReminder } }));
    setDraft(null);
    setSaved(true);
  };
  const save = async (d: Draft) => {
    if (await get(clip)) write(d, nextOf(d));
  };
  /** The clip off this alarm: a prayer's alarm goes off, an azkar reminder stays with the phone's own sound. */
  const remove = (d: Draft) => {
    if (d.to.on === 'prayer') return write(d, { ...DEFAULT_PRE_ALARM, minutes: settings.preAlarms[d.to.id].minutes, pick: settings.preAlarms[d.to.id].pick });
    const { on, anchor, minutes } = settings.reminders[d.to.id];
    write(d, { on, anchor, minutes });
  };

  const button = (id: string, label: string, press: () => void, kind: 'main' | 'line' = 'line') => (
    <Pressable testID={id} accessibilityRole="button" accessibilityState={{ busy: kind === 'main' && getting }} disabled={getting} onPress={press} style={[styles.btn, { borderColor: c.accent, backgroundColor: kind === 'main' ? c.accent : 'transparent' }]}>
      {kind === 'main' && getting ? <ActivityIndicator color={c.onAccent} /> : <Text style={[styles.btnText, { color: kind === 'main' ? c.onAccent : c.accent }]}>{label}</Text>}
    </Pressable>
  );
  const line = (label: string, text: string, id: string, strong = false) => (
    <View style={[styles.box, { backgroundColor: strong ? c.accentSoft : c.bg }]}>
      <Text style={[styles.small, { color: c.muted }]}>{label}</Text>
      <Text testID={id} style={[styles.now, { color: c.ink }]}>{text}</Text>
    </View>
  );

  const alarms = () => (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{clipName}</Text>
      <Text style={[styles.small, { color: saved ? c.accent : c.muted }]}>{saved ? w.saved : w.pick}</Text>
      {[...PRAYER_IDS.map((id): Target => ({ on: 'prayer', id })), ...(['m', 'e'] as const).map((id): Target => ({ on: 'azkar', id }))].map((to) => {
        const s = stateOf(to);
        const key = to.on === 'azkar' ? `azkar-${to.id}` : to.id;
        return (
          <Pressable key={key} testID={`clip-to-${key}`} accessibilityRole="button" onPress={() => pick(to)} style={[styles.row, { borderTopColor: c.line }]}>
            <View style={styles.grow}>
              <Text style={[styles.rowText, { color: s.mine ? c.accent : c.ink }]}>{s.title}</Text>
              <Text testID={`clip-now-${key}`} style={[styles.small, { color: s.mine ? c.accent : c.muted }]}>{s.line}</Text>
            </View>
            <Icon name={s.mine ? 'check' : rtl ? 'chevronLeft' : 'chevronRight'} size={20} color={s.mine ? c.accent : c.muted} />
          </Pressable>
        );
      })}
      <Text style={[styles.small, { color: c.muted }]}>{w.note}</Text>
      {button('clip-sheet-done', w.done, onClose, 'main')}
    </>
  );

  const time = (d: Draft) => {
    const s = stateOf(d.to);
    const next = nextOf(d);
    const rings = d.to.on === 'prayer' ? words.prayer(d.to.id, next as PreAlarm) : words.azkar(d.to.id, next as AzkarReminder);
    const shift = (by: number) => setDraft({ ...d, minutes: Math.max(REMINDER_MINUTES.min, Math.min(REMINDER_MINUTES.max, d.minutes + by)) });
    return (
      <>
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{s.title}</Text>
        <Text testID="clip-rings" style={[styles.now, { color: c.ink }]}>
          {d.to.on === 'prayer' ? t.settings.preAlarm.sub(t.prayers[d.to.id], f.clock(words.prayer(d.to.id).at), rings.clock) : [t.settings.reminderWhen(d.to.id, d.anchor, d.minutes), rings.clock].join(comma(lang))}
        </Text>
        {d.to.on === 'prayer' ? (
          <PreMinutes minutes={d.minutes} onChange={(minutes) => setDraft((x) => x && { ...x, minutes })} />
        ) : (
          <View style={styles.when}>
            <Segmented
              testID="clip-anchor"
              label={t.settings.reminderWhen(d.to.id, d.anchor, d.minutes)}
              compact
              value={d.anchor}
              onChange={(anchor: ReminderAnchor) => setDraft({ ...d, anchor })}
              options={(['after', 'before'] as const).map((a) => ({ value: a, label: t.settings.anchors[a] }))}
              colors={{ track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
            />
            <Stepper tokens={c} testID="clip-minutes" value={f.num(d.minutes)} onDown={() => shift(-5)} onUp={() => shift(5)} downLabel={t.settings.fewerMinutes} upLabel={t.settings.moreMinutes} />
          </View>
        )}
        {line(w.current, s.line, 'clip-current')}
        {failed ? <Text accessibilityRole="alert" style={[styles.small, { color: c.ink }]}>{w.failed}</Text> : null}
        {/* Another sound is on this alarm: he is asked before it goes. */}
        {button('clip-ok', w.ok, () => (s.on && !s.mine ? setDraft({ ...d, asking: true }) : void save(d)), 'main')}
        {s.mine ? button('clip-remove', d.to.on === 'prayer' ? w.stop : w.phoneBack, () => remove(d)) : null}
        {button('clip-back', w.back, () => setDraft(null))}
      </>
    );
  };

  const question = (d: Draft) => {
    const next = nextOf(d);
    return (
      <>
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{w.replace}</Text>
        <Text style={[styles.small, { color: c.muted }]}>{stateOf(d.to).title}</Text>
        {line(w.current, stateOf(d.to).line, 'clip-old')}
        {line(w.next, d.to.on === 'prayer' ? words.prayer(d.to.id, next as PreAlarm, clipName).line : words.azkar(d.to.id, next as AzkarReminder, clipName).line, 'clip-new', true)}
        {failed ? <Text accessibilityRole="alert" style={[styles.small, { color: c.ink }]}>{w.failed}</Text> : null}
        {button('clip-replace', w.replaceYes, () => void save(d), 'main')}
        {button('clip-keep', w.keep, () => setDraft(null))}
      </>
    );
  };

  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} maxHeight="92%" testID="clip-sheet">
      <ScrollView key={draft ? (draft.asking ? 'ask' : 'time') : 'alarms'} keyboardShouldPersistTaps="handled" contentContainerStyle={draft ? styles.step : styles.list}>
        {!draft ? alarms() : draft.asking ? question(draft) : time(draft)}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 4, paddingBottom: 8 },
  step: { gap: 10, paddingBottom: 8 },
  grow: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 28 },
  small: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  now: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  rowText: { fontFamily: FONTS.semibold, fontSize: 15.5, lineHeight: 24 },
  when: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  box: { borderRadius: 14, padding: 12, gap: 2 },
  btn: { minHeight: MIN_TOUCH + 2, borderRadius: RADIUS.control, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnText: { fontFamily: FONTS.bold, fontSize: 15 },
});
