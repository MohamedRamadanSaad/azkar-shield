/**
 * «خطة ختمة جديدة» and the wird settings. A plan is set by duration (7, 15,
 * 30, 60 days or another number) or by a daily amount (juz, hizb, quarter or
 * pages), with a start date and start point. The day start, the reminder, the
 * large text and the missed-days choice apply at once, to the active plan too;
 * the plan itself only changes when a new khatma is started.
 */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PAGE_STARTS, SURAS } from '../../data/quranMeta';
import { MAX_DAYS, PRESET_DAYS, TOTAL_PAGES, addDaysToKey, newPlan, schedule, type MissedPolicy, type WirdDayStart, type WirdMode, type WirdUnit } from '../../domain/wird';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Segmented } from '../components/Segmented';
import { SectionTitle, SettingRow, SettingsCard, Stepper, SwitchRow } from '../components/SettingsKit';
import { keyDate, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS, type Tokens } from '../theme';
import { useUi } from '../useUi';
import { Primary, Secondary } from './WirdScreen';
import { tintYears } from '../components/HijriYear';
import { toWesternDigits } from '../../domain/arabic';
import { isRtl } from '../../domain/types';

type Start = { kind: 'fatiha' } | { kind: 'sura'; sura: number } | { kind: 'page'; page: number };
const UNITS: readonly WirdUnit[] = ['juz', 'hizb', 'quarter', 'page'];

interface Props {
  onStarted: () => void;
}

export function WirdSetupScreen({ onStarted }: Props) {
  const { settings, updateSettings, wirdDayNow, clock: readClock } = useApp();
  const { t, f, tokens: c, rtl, lang } = useUi();
  const w = settings.wird;
  const plan = w.plan;
  const [byDays, setByDays] = useState(true);
  const [days, setDays] = useState(30);
  const [other, setOther] = useState(false);
  const [unit, setUnit] = useState<WirdUnit>('page');
  const [amount, setAmount] = useState(20);
  const [tomorrow, setTomorrow] = useState(false);
  const [start, setStart] = useState<Start>({ kind: 'fatiha' });
  const [missed, setMissed] = useState<MissedPolicy>(plan?.missed ?? 'spread');
  const [picking, setPicking] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const day = wirdDayNow();
  const startDate = tomorrow ? addDaysToKey(day, 1) : day;
  const startAyah = start.kind === 'fatiha' ? 0 : start.kind === 'sura' ? SURAS[start.sura - 1].start : PAGE_STARTS[start.page - 1];
  const mode: WirdMode = byDays ? { kind: 'days', days } : { kind: 'amount', unit, amount };
  const n = useMemo(() => schedule({ startAyah, mode }).length, [startAyah, byDays, days, unit, amount]); // eslint-disable-line react-hooks/exhaustive-deps
  const date = (key: string) => f.gregorianFull(keyDate(key));
  const maxAmount = unit === 'page' ? TOTAL_PAGES : unit === 'juz' ? 30 : unit === 'hizb' ? 60 : 240;
  const setWird = (change: (x: typeof w) => typeof w) => updateSettings((s) => ({ ...s, wird: change(s.wird) }));
  const setMissedAll = (m: MissedPolicy) => {
    setMissed(m);
    if (plan) setWird((x) => (x.plan ? { ...x, plan: { ...x.plan, missed: m } } : x));
  };
  const minute = w.reminder.minute;
  const clock = f.clock(new Date(2026, 0, 1, Math.floor(minute / 60), minute % 60));
  const moveReminder = (d: number) => setWird((x) => ({ ...x, reminder: { ...x.reminder, minute: (x.reminder.minute + d + 1440) % 1440 } }));

  const begin = () => {
    const p = newPlan({ startDate, startAyah, mode, missed, now: readClock().getTime() });
    setWird((x) => ({ ...x, plan: p }));
    onStarted();
  };

  const chip = (label: string, selected: boolean, onPress: () => void, testID: string) => (
    <Pressable key={testID} testID={testID} accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, { backgroundColor: selected ? c.accent : c.bg }]}>
      <Text style={[styles.chipText, { color: selected ? c.onAccent : c.ink }]}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView testID="wird-setup" contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Text style={[styles.sub, { color: c.muted }]}>{t.wird.setup.sub}</Text>

      {plan ? (
        <>
          <SectionTitle tokens={c}>{t.wird.settings}</SectionTitle>
          <Common c={c} t={t} seg={seg} w={w} missed={missed} setMissed={setMissedAll} setWird={setWird} clock={clock} moveReminder={moveReminder} />
        </>
      ) : null}

      <SectionTitle tokens={c}>{t.wird.setup.title}</SectionTitle>
      {plan ? <Text style={[styles.warn, { color: c.muted, borderColor: c.line }]}>{t.wird.setup.replaceWarn}</Text> : null}
      <SettingsCard tokens={c}>
        <View style={styles.block}>
          <Segmented testID="wird-mode" label={t.wird.setup.title} fill value={byDays ? 'days' : 'amount'} onChange={(v) => setByDays(v === 'days')} colors={seg} options={[{ value: 'days', label: t.wird.setup.byDays }, { value: 'amount', label: t.wird.setup.byAmount }]} />
        </View>
        {byDays ? (
          <View style={styles.block}>
            <Text style={[styles.label, { color: c.ink }]}>{t.wird.setup.finishIn}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {PRESET_DAYS.map((d) => chip(f.days(d), !other && days === d, () => (setOther(false), setDays(d)), `wird-days-${d}`))}
              {chip(t.wird.setup.other, other, () => setOther(true), 'wird-days-other')}
            </View>
            {other ? (
              <Stepper tokens={c} testID="wird-days" value={f.days(days)} downLabel={t.wird.setup.fewer} upLabel={t.wird.setup.more} onDown={() => setDays((d) => Math.max(1, d - 1))} onUp={() => setDays((d) => Math.min(MAX_DAYS, d + 1))} />
            ) : null}
          </View>
        ) : (
          <View style={styles.block}>
            <Text style={[styles.label, { color: c.ink }]}>{t.wird.setup.readEach}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {UNITS.map((u) => chip(t.wird.setup.unit(u), unit === u, () => (setUnit(u), setAmount(u === 'page' ? 20 : 1)), `wird-unit-${u}`))}
            </View>
            <Stepper tokens={c} testID="wird-amount" value={t.wird.setup.amountValue(unit, amount)} downLabel={t.wird.setup.fewer} upLabel={t.wird.setup.more} onDown={() => setAmount((a) => Math.max(1, a - 1))} onUp={() => setAmount((a) => Math.min(maxAmount, a + 1))} />
          </View>
        )}
        <Text testID="wird-summary" style={[styles.summary, { color: c.accent, backgroundColor: c.accentSoft }]}>
          {tintYears(t.wird.setup.summary(t.wird.setup.dailyAbout(TOTAL_PAGES / n), date(startDate), date(addDaysToKey(startDate, n - 1))), lang, c.hijriYear)}
        </Text>
      </SettingsCard>

      <SettingsCard tokens={c}>
        <SettingRow tokens={c} title={t.wird.setup.startDate}>
          <Segmented testID="wird-start-date" label={t.wird.setup.startDate} compact value={tomorrow ? 'tomorrow' : 'today'} onChange={(v) => setTomorrow(v === 'tomorrow')} colors={seg} options={[{ value: 'today', label: t.wird.setup.startToday }, { value: 'tomorrow', label: t.wird.setup.startTomorrow }]} />
        </SettingRow>
        <View style={styles.block}>
          <Text style={[styles.label, { color: c.ink }]}>{t.wird.setup.startPoint}</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {chip(t.wird.setup.fromFatiha, start.kind === 'fatiha', () => setStart({ kind: 'fatiha' }), 'wird-from-fatiha')}
            {chip(start.kind === 'sura' ? suraName(start.sura, lang) : t.wird.setup.fromSura, start.kind === 'sura', () => setPicking(true), 'wird-from-sura')}
            {chip(t.wird.setup.fromPage, start.kind === 'page', () => setStart({ kind: 'page', page: start.kind === 'page' ? start.page : 1 }), 'wird-from-page')}
          </View>
          {start.kind === 'page' ? (
            <View style={styles.pageRow}>
              <Text style={[styles.label, { color: c.muted }]}>{t.wird.setup.pagePrompt(start.page)}</Text>
              <TextInput
                testID="wird-page"
                accessibilityLabel={t.wird.setup.fromPage}
                keyboardType="number-pad"
                defaultValue={String(start.page)}
                onChangeText={(v) => {
                  const p = Number(toWesternDigits(v));
                  if (Number.isInteger(p) && p >= 1 && p <= TOTAL_PAGES) setStart({ kind: 'page', page: p });
                }}
                style={[styles.input, { color: c.ink, borderColor: c.line, backgroundColor: c.bg }]}
              />
            </View>
          ) : null}
        </View>
      </SettingsCard>

      {!plan ? <Common c={c} t={t} seg={seg} w={w} missed={missed} setMissed={setMissedAll} setWird={setWird} clock={clock} moveReminder={moveReminder} /> : null}

      <Primary c={c} label={t.wird.setup.start} onPress={begin} testID="wird-begin" />
      {plan ? (
        confirmEnd ? (
          <View style={[styles.confirm, { borderColor: c.line }]}>
            <Text style={[styles.label, { color: c.ink }]}>{t.wird.setup.endConfirm}</Text>
            <View style={styles.chips}>
              {chip(t.wird.setup.yes, false, () => (setWird((x) => ({ ...x, plan: null })), setConfirmEnd(false)), 'wird-end-yes')}
              {chip(t.wird.setup.no, false, () => setConfirmEnd(false), 'wird-end-no')}
            </View>
          </View>
        ) : (
          <Secondary c={c} label={t.wird.setup.endPlan} onPress={() => setConfirmEnd(true)} testID="wird-end" />
        )
      ) : null}

      <BottomSheet visible={picking} onClose={() => setPicking(false)} background={c.card} rtl={rtl} maxHeight="80%" testID="wird-sura-sheet">
        <Text style={[styles.label, { color: c.ink }]}>{t.wird.setup.pickSura}</Text>
        <FlatList
          data={SURAS}
          keyExtractor={(_, i) => String(i)}
          renderItem={({ item, index }) => (
            <Pressable
              testID={`wird-sura-${index + 1}`}
              onPress={() => {
                setStart({ kind: 'sura', sura: index + 1 });
                setPicking(false);
              }}
              style={[styles.suraRow, { borderBottomColor: c.line }]}
            >
              <Text style={[styles.suraNo, { color: c.muted }]}>{f.num(index + 1)}</Text>
              <Text style={[styles.suraName, { color: c.ink }]}>{isRtl(lang) ? item.name : `${item.tname}  ${item.name}`}</Text>
            </Pressable>
          )}
        />
      </BottomSheet>
    </ScrollView>
  );
}

type Wird = ReturnType<typeof useApp>['settings']['wird'];

function Common(p: {
  c: Tokens;
  t: ReturnType<typeof useUi>['t'];
  seg: { track: string; active: string; activeInk: string; ink: string };
  w: Wird;
  missed: MissedPolicy;
  setMissed: (m: MissedPolicy) => void;
  setWird: (change: (x: Wird) => Wird) => void;
  clock: string;
  moveReminder: (d: number) => void;
}) {
  const { c, t, seg, w } = p;
  return (
    <SettingsCard tokens={c}>
      <View style={styles.block}>
        <Text style={[styles.label, { color: c.ink }]}>{t.wird.setup.missedQ}</Text>
        <Segmented testID="wird-missed-policy" label={t.wird.setup.missedQ} fill value={p.missed} onChange={p.setMissed} colors={seg} options={[{ value: 'spread', label: t.wird.setup.spreadShort }, { value: 'extend', label: t.wird.setup.extendShort }]} />
      </View>
      <View style={styles.block}>
        <Text style={[styles.label, { color: c.ink }]}>{t.wird.setup.dayStart}</Text>
        <Segmented
          testID="wird-day-start"
          label={t.wird.setup.dayStart}
          fill
          value={w.dayStart}
          onChange={(v: WirdDayStart) => p.setWird((x) => ({ ...x, dayStart: v }))}
          colors={seg}
          options={[{ value: 'fajr', label: t.wird.setup.fromFajr }, { value: 'midnight', label: t.wird.setup.fromMidnight }]}
        />
        <Text style={[styles.hint, { color: c.muted }]}>{t.wird.setup.dayStartHint}</Text>
      </View>
      <SwitchRow tokens={c} title={t.wird.reminder} value={w.reminder.on} onChange={(on) => p.setWird((x) => ({ ...x, reminder: { ...x.reminder, on } }))} testID="wird-reminder" />
      {w.reminder.on ? (
        <SettingRow tokens={c} title={t.wird.setup.reminderTime}>
          <Stepper tokens={c} testID="wird-reminder-time" value={p.clock} downLabel={t.wird.setup.earlier} upLabel={t.wird.setup.later} onDown={() => p.moveReminder(-15)} onUp={() => p.moveReminder(15)} />
        </SettingRow>
      ) : null}
      <SwitchRow tokens={c} title={t.wird.setup.large} value={w.large} onChange={(large) => p.setWird((x) => ({ ...x, large }))} testID="wird-large" last />
    </SettingsCard>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 32, gap: 10 },
  sub: { fontFamily: FONTS.medium, fontSize: 13 },
  warn: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19, borderWidth: 1, borderRadius: RADIUS.control, padding: 10 },
  block: { gap: 8, paddingVertical: 10 },
  label: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  hint: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TOUCH, borderRadius: RADIUS.control, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14 },
  summary: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 21, borderRadius: RADIUS.control, padding: 12, marginBottom: 10 },
  pageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  input: { minWidth: 90, minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 12, fontFamily: FONTS.semibold, fontSize: 16, textAlign: 'center' },
  confirm: { borderWidth: 1, borderRadius: RADIUS.control, padding: 12, gap: 10 },
  suraRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, borderBottomWidth: 1, paddingHorizontal: 4 },
  suraNo: { fontFamily: FONTS.medium, fontSize: 13, minWidth: 28, textAlign: 'center' },
  suraName: { fontFamily: FONTS.semibold, fontSize: 15, flex: 1 },
});
