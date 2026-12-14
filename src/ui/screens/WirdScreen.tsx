/**
 * «ورد الختمة»: today's portion of the active khatma plan, its progress and
 * the «فاتك» banner when days were missed; with no plan, a card to start one;
 * once the khatma is finished, the completion page with the (still empty)
 * place for دعاء الختم and the history. The portion is cut by domain/wird on
 * the pages of the Madinah mushaf and always ends at an ayah end.
 */
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { addDaysToKey, applyRead, nextPortion, todayOf, type MissedPolicy, type Portion } from '../../domain/wird';
import { useApp } from '../../state/AppState';
import { Chevron } from '../components/Chevron';
import { Icon, type IconName } from '../components/Icon';
import { portionLabels, keyDate, refLabel } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS, softCard, type Tokens } from '../theme';
import { useUi } from '../useUi';
import { tintYears } from '../components/HijriYear';

interface Props {
  /** Opens the reader on a portion (to mark it read at the end), or at an ayah. */
  onRead: (portion: Portion | null, at?: number) => void;
  onSetup: () => void;
  onNotes: () => void;
  onSources: () => void;
}

export function WirdScreen({ onRead, onSetup, onNotes, onSources }: Props) {
  const { settings, updateSettings, wirdDayNow } = useApp();
  const { t, f, tokens: c, rtl, lang } = useUi();
  const w = settings.wird;
  const plan = w.plan;
  const day = wirdDayNow();
  const today = useMemo(() => (plan ? todayOf(plan, day) : null), [plan, day]);
  const date = (key: string) => f.gregorianFull(keyDate(key));
  const reminder = w.reminder.on ? f.clock(new Date(2026, 0, 1, Math.floor(w.reminder.minute / 60), w.reminder.minute % 60)) : t.wird.off;

  const rows = (
    <View style={[softCard(c, 20), styles.list]}>
      <Row c={c} rtl={rtl} icon="bookmark" title={t.wird.notes} onPress={onNotes} testID="wird-notes" />
      <Row c={c} rtl={rtl} icon="history" title={t.wird.khatmas} value={t.wird.khatmaCount(w.history.length)} testID="wird-khatmas" />
      <Row c={c} rtl={rtl} icon="scroll" title={t.sources.title} onPress={onSources} testID="wird-sources" />
      <Row c={c} rtl={rtl} icon="settings" title={t.wird.settings} value={plan ? reminder : undefined} onPress={onSetup} testID="wird-settings" last />
    </View>
  );

  if (!plan || !today) {
    return (
      <ScrollView testID="wird-screen" contentContainerStyle={styles.body}>
        <View style={[softCard(c), styles.empty]}>
          <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}>
            <Icon name="quran" size={34} color={c.accent} />
          </View>
          <Text style={[styles.h1, { color: c.ink }]}>{t.wird.empty.title}</Text>
          <Text style={[styles.p, { color: c.muted }]}>{t.wird.empty.body}</Text>
          <Primary c={c} label={t.wird.empty.start} onPress={onSetup} testID="wird-start" />
        </View>
        {rows}
      </ScrollView>
    );
  }

  if (today.finished) {
    const last = w.history[w.history.length - 1];
    return (
      <ScrollView testID="wird-screen" contentContainerStyle={styles.body}>
        <View testID="wird-done" style={[softCard(c), styles.empty]}>
          <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}>
            <Icon name="check" size={34} color={c.accent} strokeWidth={2.4} />
          </View>
          <Text style={[styles.h1, { color: c.ink }]}>{t.wird.done.title}</Text>
          <Text style={[styles.accept, { color: c.accent }]}>{t.wird.done.accept}</Text>
          {last ? <Text style={[styles.p, { color: c.muted }]}>{tintYears(t.wird.done.line(w.history.length, last.days, date(last.started), date(last.finished)), lang, c.hijriYear)}</Text> : null}
          <View testID="wird-dua-slot" style={[styles.slot, { borderColor: c.line }]}>
            <Text style={[styles.slotTitle, { color: c.ink }]}>{t.wird.done.duaSlot}</Text>
            <Text style={[styles.small, { color: c.muted }]}>{t.wird.done.duaPending}</Text>
          </View>
          <Primary c={c} label={t.wird.done.again} onPress={onSetup} testID="wird-again" />
        </View>
        {w.history.length ? (
          <View style={[softCard(c, 20), styles.list]}>
            <Text style={[styles.section, { color: c.muted }]}>{t.wird.done.history}</Text>
            {[...w.history].reverse().slice(0, 20).map((h, i) => (
              <View key={`${h.finished}-${i}`} style={[styles.histRow, { borderTopColor: c.line }]}>
                <Text style={[styles.rowTitle, { color: c.ink }]}>{tintYears(t.wird.range(date(h.started), date(h.finished)), lang, c.hijriYear)}</Text>
                <Text style={[styles.small, { color: c.muted }]}>{t.wird.done.historyLine(h.days)}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {rows}
      </ScrollView>
    );
  }

  const { info, from, to } = portionLabels(plan.startAyah, today.portion, t, lang);
  const span = t.wird.span(plan.mode, today.days);
  const pct = f.percent(today.progress * 100);
  const showMissed = today.missedDays > 0 && today.missedDays > plan.missedSeen && !today.done;
  const answer = (missed: MissedPolicy) =>
    updateSettings((s) => (s.wird.plan ? { ...s, wird: { ...s.wird, plan: { ...s.wird.plan, missed, missedSeen: today.missedDays } } } : s));
  const markDone = () => updateSettings((s) => ({ ...s, wird: applyRead(s.wird, today.portion, day) }));
  const bookmarkIn = plan.bookmark !== null && info.ayahs.includes(plan.bookmark) && plan.bookmark !== info.ayahs[0] ? plan.bookmark : null;
  const next = today.done ? nextPortion(plan, plan.read) : null;
  // What extending would do, for the banner's hint.
  const extendEnd = addDaysToKey(day, Math.max(0, today.days - today.day + today.missedDays));

  return (
    <ScrollView testID="wird-screen" contentContainerStyle={styles.body}>
      <Text testID="wird-plan-line" style={[styles.sub, { color: c.muted }]}>
        {tintYears(t.wird.planLine(span, date(plan.startDate)), lang, c.hijriYear)}
      </Text>

      {showMissed ? (
        <View testID="wird-missed" style={[styles.missed, { backgroundColor: c.card, borderColor: c.accent }]}>
          <Text style={[styles.rowTitle, { color: c.ink }]}>{t.wird.missedTitle(today.missedDays)}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{t.wird.missedBody}</Text>
          <Choice c={c} title={t.wird.spread} hint={t.wird.spreadHint(date(today.endDate))} selected={plan.missed === 'spread'} onPress={() => answer('spread')} testID="wird-spread" />
          <Choice c={c} title={t.wird.extend} hint={t.wird.extendHint(today.missedDays, date(extendEnd))} selected={plan.missed === 'extend'} onPress={() => answer('extend')} testID="wird-extend" />
        </View>
      ) : null}

      <View style={[softCard(c), styles.progressCard]}>
        <View style={styles.between}>
          <Text testID="wird-day" style={[styles.rowTitle, { color: c.ink }]}>{t.wird.dayOf(today.day, today.days)}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{tintYears(t.wird.endsOn(date(today.endDate)), lang, c.hijriYear)}</Text>
        </View>
        <View style={[styles.track, { backgroundColor: c.track }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(today.progress * 100) }}>
          <View style={[styles.fill, { backgroundColor: c.accent, width: `${Math.max(2, today.progress * 100)}%` }]} />
        </View>
        <Text testID="wird-progress" style={[styles.small, { color: c.muted }]}>{t.wird.progress(pct)}</Text>
      </View>

      <View testID="wird-today" style={[softCard(c), styles.today]}>
        <View style={styles.between}>
          <Text style={[styles.h2, { color: c.ink }]}>{t.wird.today}</Text>
          <View style={[styles.chip, { backgroundColor: c.accentSoft }]}>
            <Text style={[styles.chipText, { color: c.accent }]}>{t.wird.juz(info.juz)}</Text>
          </View>
        </View>
        <Text style={[styles.small, { color: c.muted }]}>{t.wird.pages(info.pages)}</Text>
        <Endpoint c={c} label={t.wird.from} value={from} testID="wird-from" />
        <Endpoint c={c} label={t.wird.to} value={to} testID="wird-to" />
        <View style={styles.chips}>
          {[t.wird.pagesRange(info.fromPage, info.toPage), t.wird.juzChip(info.juz), t.wird.hizb(info.hizb)].map((x) => (
            <View key={x} style={[styles.chip, { backgroundColor: c.bg }]}>
              <Text style={[styles.chipText, { color: c.muted }]}>{x}</Text>
            </View>
          ))}
        </View>
        {today.done ? (
          <>
            <View testID="wird-done-today" style={[styles.doneRow, { backgroundColor: c.accentSoft }]}>
              <Icon name="check" size={18} color={c.accent} strokeWidth={2.4} />
              <Text style={[styles.rowTitle, { color: c.accent, flexShrink: 1 }]}>{today.ahead ? t.wird.ahead : t.wird.doneToday}</Text>
            </View>
            {next ? <Secondary c={c} label={t.wird.readNext} onPress={() => onRead(next)} testID="wird-read-next" /> : null}
          </>
        ) : (
          <>
            <Primary c={c} label={bookmarkIn !== null ? t.wird.continueAt(refLabel(bookmarkIn, t, lang)) : t.wird.read} onPress={() => onRead(today.portion, bookmarkIn ?? undefined)} testID="wird-read" />
            <Secondary c={c} label={t.wird.markRead} onPress={markDone} testID="wird-mark" />
          </>
        )}
      </View>

      {rows}
    </ScrollView>
  );
}

function Endpoint({ c, label, value, testID }: { c: Tokens; label: string; value: string; testID: string }) {
  return (
    <View style={styles.endpoint}>
      <Text style={[styles.endLabel, { color: c.muted }]}>{label}</Text>
      <Text testID={testID} style={[styles.rowTitle, { color: c.ink, flexShrink: 1 }]}>
        {value}
      </Text>
    </View>
  );
}

function Choice({ c, title, hint, selected, onPress, testID }: { c: Tokens; title: string; hint: string; selected: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.choice, { borderColor: selected ? c.accent : c.line, backgroundColor: selected ? c.accentSoft : 'transparent' }]}>
      <Text style={[styles.rowTitle, { color: c.ink }]}>{title}</Text>
      <Text style={[styles.small, { color: c.muted }]}>{hint}</Text>
    </Pressable>
  );
}

export function Primary({ c, label, onPress, testID }: { c: Tokens; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[styles.btn, { backgroundColor: c.accent }]}>
      <Text style={[styles.btnText, { color: c.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

export function Secondary({ c, label, onPress, testID }: { c: Tokens; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[styles.btn, { backgroundColor: c.bg }]}>
      <Text style={[styles.btnText, { color: c.ink }]}>{label}</Text>
    </Pressable>
  );
}

function Row({ c, rtl, icon, title, value, onPress, testID, last }: { c: Tokens; rtl: boolean; icon: IconName; title: string; value?: string; onPress?: () => void; testID: string; last?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <Icon name={icon} size={20} color={c.accent} />
      <Text style={[styles.rowTitle, { color: c.ink, flex: 1 }]}>{title}</Text>
      {value ? <Text style={[styles.small, { color: c.muted }]}>{value}</Text> : null}
      {onPress ? <Chevron direction={rtl ? 'left' : 'right'} color={c.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 32, gap: 12 },
  sub: { fontFamily: FONTS.medium, fontSize: 13 },
  empty: { padding: 20, gap: 12, alignItems: 'center' },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  h1: { fontFamily: FONTS.bold, fontSize: 20, textAlign: 'center' },
  h2: { fontFamily: FONTS.bold, fontSize: 17 },
  p: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22, textAlign: 'center' },
  accept: { fontFamily: FONTS.quran, fontSize: 20 },
  slot: { alignSelf: 'stretch', borderWidth: 1.5, borderStyle: 'dashed', borderRadius: RADIUS.control, padding: 14, gap: 4 },
  slotTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  small: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19 },
  section: { fontFamily: FONTS.semibold, fontSize: 13, paddingVertical: 10 },
  histRow: { borderTopWidth: 1, paddingVertical: 10, gap: 2 },
  list: { paddingHorizontal: 14, paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  missed: { borderWidth: 1.5, borderRadius: 20, padding: 14, gap: 8 },
  choice: { borderWidth: 1.5, borderRadius: RADIUS.control, padding: 12, gap: 2 },
  progressCard: { padding: 16, gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  today: { padding: 16, gap: 10 },
  endpoint: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  endLabel: { fontFamily: FONTS.medium, fontSize: 12.5, minWidth: 28 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontFamily: FONTS.semibold, fontSize: 12 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: RADIUS.control, padding: 12 },
  btn: { minHeight: MIN_TOUCH + 4, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, alignSelf: 'stretch' },
  btnText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
});
