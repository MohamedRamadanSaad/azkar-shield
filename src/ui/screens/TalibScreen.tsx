/**
 * «طالب العلم» (Mohamed, 15 Dec, design أ with stages): the setup, then the programme as a road
 * of ten stations a stage with the test's gate at the top and the next stage locked above it;
 * memorising a hadith in three steps; the stage's review days; the test; the certificate.
 */
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type HostInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import type { HadithCategory } from '../../domain/hadith';
import {
  PASS_SHARE,
  STAGE_REVIEW_DAYS,
  STAGE_SIZE,
  buildTest,
  certNo,
  gapsOf,
  isRight,
  itemsOfStage,
  learn,
  passed,
  poolOf,
  recordTest,
  reviewed,
  stageReviewed,
  wordsOf,
  type Question,
} from '../../domain/talib';
import type { PrayerId } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { ColorTile } from '../components/ColorTile';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { CERT_H, CERT_W, TalibCertificate } from '../components/TalibCertificate';
import { hadithData } from '../hadithData';
import { physicalLeft } from '../sides';
import { opening, useTalib, type TalibHadith } from '../talibData';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';

export const TALIB_TINT = '#0B7A5A';
const PRAYERS: readonly PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const HADITH_TEXT = { fontFamily: FONTS.quranBold, writingDirection: 'rtl' } as const;

// ---------------------------------------------------------------- setup

/** Chooses the chapters, how many a day, the reminders and the name; starts or saves. */
export function TalibSetup({ onDone, editing = false }: { onDone: () => void; editing?: boolean }) {
  const { t, f, tokens: c, lang } = useUi();
  const { settings, updateSettings } = useApp();
  const s = settings.talib;
  const data = hadithData(lang);
  const [chapters, setChapters] = useState<readonly number[]>(s.chapters.length ? s.chapters : [5]);
  const [perDay, setPerDay] = useState(s.perDay);
  const [remind, setRemind] = useState<readonly PrayerId[]>(s.remind);
  const [name, setName] = useState(s.name);
  const [gender, setGender] = useState(s.gender);
  const [open, setOpen] = useState<number | null>(null);
  const done = useMemo(() => new Set(s.items.map((i) => i.id)), [s.items]);
  const poolSize = useMemo(() => poolOf(data.index, chapters, done).length, [data, chapters, done]);
  const title = (cat: HadithCategory) => data.tr?.categoryTitles[cat.id] || cat.title;
  const toggle = (id: number) => setChapters((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const count = (id: number) => poolOf(data.index, [id], new Set()).length;

  return (
    <ScrollView testID="talib-setup" contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {editing ? null : (
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[styles.body, { color: c.ink }]}>{t.talib.intro}</Text>
        </View>
      )}
      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.chapters}</Text>
      <Text style={[styles.hint, { color: c.muted }]}>{t.talib.chaptersHint}</Text>
      {data.roots.map((r) => {
        const kids = (data.index.children.get(r.id) ?? []).filter((k) => count(k.id) > 0);
        const n = count(r.id);
        if (!n) return null;
        const on = chapters.includes(r.id);
        return (
          <View key={r.id} style={[styles.chapter, { backgroundColor: c.card, borderColor: on ? c.accent : c.line }]}>
            <View style={styles.row}>
              <Pressable testID={`talib-chapter-${r.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(r.id)} style={[styles.row, styles.grow]}>
                <View style={[styles.check, { borderColor: on ? c.accent : c.muted, backgroundColor: on ? c.accent : 'transparent' }]}>{on ? <Icon name="check" size={14} color={c.onAccent} strokeWidth={3} /> : null}</View>
                <View style={styles.grow}>
                  <Text style={[styles.label, { color: c.ink }]}>{title(r)}</Text>
                  <Text style={[styles.small, { color: c.muted }]}>{t.talib.hadiths(n, f.num(n))}</Text>
                </View>
              </Pressable>
              {kids.length ? (
                <Pressable testID={`talib-chapter-more-${r.id}`} accessibilityRole="button" accessibilityLabel={title(r)} accessibilityState={{ expanded: open === r.id }} onPress={() => setOpen(open === r.id ? null : r.id)} style={styles.iconBtn}>
                  <Icon name={open === r.id ? 'up' : 'down'} size={18} color={c.muted} />
                </Pressable>
              ) : null}
            </View>
            {open === r.id ? (
              <View style={styles.chips}>
                {kids.map((k) => {
                  const kOn = chapters.includes(k.id) || on;
                  return (
                    <Pressable key={k.id} testID={`talib-chapter-${k.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: kOn, disabled: on }} disabled={on} onPress={() => toggle(k.id)} style={[styles.chip, { backgroundColor: kOn ? c.accentSoft : c.bg, borderColor: kOn ? c.accent : c.line }]}>
                      {/* The count in a badge of its own: a number in brackets at the end of the line is cut on the phone. */}
                      <View style={styles.chipRow}>
                        <Text style={[styles.chipText, { color: kOn ? c.accent : c.ink }]}>{title(k)}</Text>
                        <View style={[styles.badge, { backgroundColor: kOn ? c.accent : c.chip }]}>
                          <Text maxFontSizeMultiplier={1.2} style={[styles.badgeText, { color: kOn ? c.onAccent : c.muted }]}>{f.num(count(k.id))}</Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        );
      })}
      <Text testID="talib-pool" style={[styles.hint, { color: poolSize ? c.accent : '#B3261E' }]}>{poolSize ? t.talib.poolCount(f.num(poolSize)) : t.talib.poolEmpty}</Text>

      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.perDay}</Text>
      <Segmented
        testID="talib-perday"
        fill
        label={t.talib.perDay}
        value={String(perDay) as '1' | '2' | '3'}
        onChange={(v) => setPerDay(Number(v))}
        options={(['1', '2', '3'] as const).map((v) => ({ value: v, label: f.num(Number(v)) }))}
        colors={{ track: c.track, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
      />

      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.remind}</Text>
      <View style={styles.chips}>
        {PRAYERS.map((p) => {
          const on = remind.includes(p);
          return (
            <Pressable key={p} testID={`talib-remind-${p}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setRemind((x) => (on ? x.filter((y) => y !== p) : PRAYERS.filter((y) => y === p || x.includes(y))))} style={[styles.chip, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.line }]}>
              <Text style={[styles.chipText, { color: on ? c.onAccent : c.ink }]}>{t.prayers[p]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.hint, { color: c.muted }]}>{t.talib.remindHint}</Text>

      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.name}</Text>
      <TextInput testID="talib-name" value={name} onChangeText={setName} maxLength={60} placeholder={t.talib.namePlaceholder} placeholderTextColor={c.muted} accessibilityLabel={t.talib.name} style={[styles.input, { color: c.ink, backgroundColor: c.card, borderColor: c.line }]} />
      <GenderPick value={gender} onChange={setGender} />

      <Pressable
        testID="talib-start"
        accessibilityRole="button"
        accessibilityState={{ disabled: !poolSize }}
        disabled={!poolSize}
        onPress={() => {
          updateSettings((x) => ({ ...x, talib: { ...x.talib, on: true, chapters, perDay, remind, name: name.trim(), gender } }));
          onDone();
        }}
        style={[styles.btn, { backgroundColor: poolSize ? c.accent : c.chip }]}
      >
        <Text style={[styles.btnText, { color: poolSize ? c.onAccent : c.muted }]}>{editing ? t.talib.save : t.talib.start}</Text>
      </Pressable>
      {editing && s.on ? (
        <Pressable testID="talib-stop" accessibilityRole="button" accessibilityHint={t.talib.stopConfirm} onPress={() => { updateSettings((x) => ({ ...x, talib: { ...x.talib, on: false } })); onDone(); }} style={styles.link}>
          <Text style={[styles.linkText, { color: c.muted }]}>{t.talib.stop}</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

/** «طالب / طالبة»: how the certificate speaks of the student. */
function GenderPick({ value, onChange }: { value: 'm' | 'f'; onChange: (g: 'm' | 'f') => void }) {
  const { t, tokens: c } = useUi();
  return (
    <Segmented
      testID="talib-gender"
      fill
      label={t.talib.gender}
      value={value}
      onChange={onChange}
      options={[
        { value: 'm', label: t.talib.genderM },
        { value: 'f', label: t.talib.genderF },
      ]}
      colors={{ track: c.track, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
    />
  );
}

// ---------------------------------------------------------------- the road

interface HomeProps {
  readonly onStudy: (mode: 'new' | 'review' | 'stage', ids?: readonly number[]) => void;
  readonly onTest: () => void;
  readonly onCert: (stage: number) => void;
  readonly onSetup: () => void;
}

/** The programme: today's card, then the stage's road with its test gate and the next stage locked. */
export function TalibScreen(p: HomeProps) {
  const { settings } = useApp();
  if (!settings.talib.on) return <TalibSetup onDone={() => undefined} />;
  return <TalibRoad {...p} />;
}

function TalibRoad({ onStudy, onTest, onCert }: HomeProps) {
  const { t, f, tokens: c, rtl } = useUi();
  const v = useTalib();
  const { s, phase, stage, stageItems, nextNew, due } = v;
  const total = STAGE_SIZE;
  const need = Math.ceil(total * PASS_SHARE);

  const today = (() => {
    if (phase.kind === 'test')
      return (
        <View testID="talib-today-test" style={[styles.card, { backgroundColor: '#FCF1D9', borderColor: '#E2B84C' }]}>
          <Text style={[styles.h2, { color: '#5A3E00' }]}>{t.talib.testOpen(v.stageTitle(stage))}</Text>
          <Text style={[styles.body, { color: '#5A3E00' }]}>{t.talib.testHint(f.num(need), f.num(total))}</Text>
          <Pressable testID="talib-test-start" accessibilityRole="button" onPress={onTest} style={[styles.btn, { backgroundColor: '#8A5A00' }]}>
            <Text style={[styles.btnText, { color: '#FFFFFF' }]}>{t.talib.testStart}</Text>
          </Pressable>
        </View>
      );
    if (phase.kind === 'retry')
      return (
        <View testID="talib-today-retry" style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[styles.body, { color: c.ink }]}>{t.talib.retry}</Text>
        </View>
      );
    if (phase.kind === 'review') {
      const doneToday = (s.stageReviews[String(stage)] ?? []).includes(v.today);
      return (
        <View testID="talib-today-stage" style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[styles.h2, { color: c.ink }]}>{t.talib.stageReview(f.num(Math.min(phase.done + (doneToday ? 0 : 1), STAGE_REVIEW_DAYS)), f.num(STAGE_REVIEW_DAYS))}</Text>
          <Text style={[styles.body, { color: c.muted }]}>{doneToday ? t.talib.stageReviewDoneToday : t.talib.stageReviewHint}</Text>
          {doneToday ? null : (
            <Pressable testID="talib-stage-review" accessibilityRole="button" onPress={() => onStudy('stage')} style={[styles.btn, { backgroundColor: c.accent }]}>
              <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.stageReviewStart}</Text>
            </Pressable>
          )}
        </View>
      );
    }
    if (nextNew.length)
      return (
        <View testID="talib-today-new" style={[styles.card, styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={styles.grow}>
            <Text style={[styles.small, { color: c.muted }]}>{`${t.talib.today}${rtl ? '، ' : ', '}${t.talib.hadithOf(f.num(stageItems.length + 1), f.num(total))}`}</Text>
            <Text testID="talib-opening-arabic" style={[styles.hadithLine, HADITH_TEXT, { color: c.ink }]}>{`«${opening(nextNew[0].matn, 48)}»`}</Text>
          </View>
          <Pressable testID="talib-begin" accessibilityRole="button" onPress={() => onStudy('new')} style={[styles.btnSmall, { backgroundColor: c.accent }]}>
            <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.begin}</Text>
          </Pressable>
        </View>
      );
    return (
      <View testID="talib-today-done" style={[styles.card, { backgroundColor: c.accentSoft, borderColor: c.accentSoft }]}>
        <Text style={[styles.body, { color: c.ink }]}>{t.talib.doneToday}</Text>
        {v.ahead ? (
          // The day's number is done, the stage still has room: learning ahead is the student's choice.
          <Pressable testID="talib-ahead" accessibilityRole="button" onPress={() => onStudy('new', [v.ahead!.h.id])} style={[styles.btn, { backgroundColor: c.accent }]}>
            <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.learnAhead}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  })();

  return (
    <ScrollView testID="talib-road" contentContainerStyle={styles.page}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Text style={[styles.small, styles.grow, { color: c.muted }]}>{v.stageTitle(stage)}</Text>
        {s.certs.length ? (
          <Pressable testID="talib-certs" accessibilityRole="button" onPress={() => onCert(s.certs[s.certs.length - 1].stage)} style={[styles.pill, { backgroundColor: c.card, borderColor: c.line }]}>
            <Icon name="star" size={14} color="#B8862A" fill="#E2B84C" />
            <Text style={[styles.pillText, { color: c.ink }]}>{t.talib.certs(f.num(s.certs.length))}</Text>
          </Pressable>
        ) : null}
      </View>
      {today}
      {due.length && phase.kind !== 'review' ? (
        <View testID="talib-today-review" style={[styles.card, styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[styles.label, styles.grow, { color: c.ink }]}>{t.talib.reviewToday(f.num(due.length))}</Text>
          <Pressable testID="talib-review" accessibilityRole="button" onPress={() => onStudy('review')} style={[styles.btnSmall, { backgroundColor: c.accentSoft }]}>
            <Text style={[styles.btnText, { color: c.accent }]}>{t.talib.review}</Text>
          </Pressable>
        </View>
      ) : null}
      <Road stage={stage} items={stageItems} gate={phase.kind === 'test' ? 'open' : 'locked'} onStation={(id) => onStudy('review', [id])} />
    </ScrollView>
  );
}

const STEP_H = 58;

/** The stage's road, bottom to top: ten stations, the test's gate, and the next stage locked. */
function Road({ stage, items, gate, onStation }: { stage: number; items: readonly TalibHadith[]; gate: 'open' | 'locked'; onStation: (id: number) => void }) {
  const { t, f, tokens: c, rtl } = useUi();
  const { width } = useWindowDimensions();
  const w = Math.min(width - 32, 520);
  const v = useTalib();
  const top = 110;
  const pts = Array.from({ length: STAGE_SIZE }, (_, i) => ({ x: w / 2 + Math.sin(i * 0.9) * (w * 0.28), y: top + (STAGE_SIZE - 1 - i) * STEP_H + 20 }));
  const h = top + STAGE_SIZE * STEP_H + 30;
  const d = [{ x: w / 2, y: 40 }, ...[...pts].reverse()].map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  return (
    <View testID="talib-path" style={{ width: w, height: h, alignSelf: 'center' }}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Path d={d} fill="none" stroke={c.line} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      <View style={[styles.band, { top: 0 }]}>
        <Text style={[styles.bandText, { color: c.muted }]}>{v.stageTitle(stage + 1)}</Text>
        <View style={[styles.bandLine, { backgroundColor: c.line }]} />
      </View>
      <View testID="talib-gate" style={[styles.gate, { top: 26, backgroundColor: gate === 'open' ? '#F3D27A' : c.chip, borderColor: gate === 'open' ? '#B8912F' : c.line }]}>
        <Icon name={gate === 'open' ? 'star' : 'contents'} size={14} color={gate === 'open' ? '#3E2E05' : c.muted} />
        <Text style={[styles.gateText, { color: gate === 'open' ? '#3E2E05' : c.muted }]}>{gate === 'open' ? t.talib.testOpen(t.talib.stage(stage)) : `${t.talib.testOpen(t.talib.stage(stage))}${rtl ? '، ' : ', '}${t.talib.locked}`}</Text>
      </View>
      {pts.map((p, i) => {
        const item = items[i];
        const now = i === items.length;
        const label = item ? t.talib.station(f.num(i + 1), opening(item.matn, 40)) : t.talib.stationNext(f.num(i + 1));
        return (
          <Pressable
            key={i}
            testID={`talib-station-${i + 1}`}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: !item }}
            disabled={!item}
            onPress={() => item && onStation(item.h.id)}
            style={[
              styles.station,
              physicalLeft(rtl, p.x - 20),
              { top: p.y - 20, backgroundColor: item ? c.accentSoft : now ? c.accent : c.card, borderColor: item || now ? c.accent : c.line },
            ]}
          >
            <Text maxFontSizeMultiplier={1.2} style={[styles.stationText, { color: item ? c.accent : now ? c.onAccent : c.muted }]}>{f.num(i + 1)}</Text>
          </Pressable>
        );
      })}
      <View style={[styles.band, { top: h - 22 }]}>
        <Text style={[styles.bandText, { color: c.accent }]}>{v.stageTitle(stage)}</Text>
        <View style={[styles.bandLine, { backgroundColor: c.line }]} />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- memorising

/** The arrow pointing back: right in Arabic, left otherwise. */
const rtlArrow = (rtl: boolean) => (rtl ? '→' : '←');

/** The hadith in its words, some of them hidden (bars) or blanks. */
function HadithWords({ matn, hidden, blanks, filled }: { matn: string; hidden?: boolean; blanks?: readonly number[]; filled?: readonly number[] }) {
  const { tokens: c } = useUi();
  const words = wordsOf(matn);
  if (hidden)
    return (
      <View testID="talib-hidden-arabic" accessibilityLabel="…" style={styles.bars}>
        {words.map((w, i) => (
          <View key={i} style={[styles.bar, { width: 10 + w.length * 7, backgroundColor: c.chip }]} />
        ))}
      </View>
    );
  return (
    <Text testID="talib-text-arabic" style={[styles.hadith, HADITH_TEXT, { color: c.ink }]}>
      {'«'}
      {words.map((w, i) => {
        const blank = blanks?.includes(i) && !filled?.includes(i);
        return (
          // A blank shows dots, never the word (Mohamed, 16 Dec: «نقاط زي ما اتفقنا»).
          <Text key={i} style={blank ? { color: c.accent } : filled?.includes(i) ? { color: c.accent } : undefined}>
            {`${blank ? '……' : w}${i < words.length - 1 ? ' ' : ''}`}
          </Text>
        );
      })}
      {'»'}
    </Text>
  );
}

/** Memorising or reviewing, hadith after hadith: read it three times, fill its gaps, recite it hidden. */
export function TalibStudy({ mode, ids, onDone }: { mode: 'new' | 'review' | 'stage'; ids?: readonly number[]; onDone: () => void }) {
  const { t, f, tokens: c, rtl } = useUi();
  const v = useTalib();
  // The queue is fixed when the screen opens, so it does not shift as the hadiths are marked.
  const [queue] = useState<readonly TalibHadith[]>(() =>
    ids ? ids.map((id) => v.byId(id)).filter((x): x is TalibHadith => !!x) : mode === 'new' ? v.nextNew : mode === 'review' ? v.due : v.stageItems,
  );
  const [at, setAt] = useState(0);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [reads, setReads] = useState(0);
  const [filled, setFilled] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);
  const [shown, setShown] = useState(false);
  const cur = queue[at];
  const gaps = useMemo(() => (cur ? gapsOf(cur.matn) : []), [cur]);
  const words = useMemo(() => (cur ? wordsOf(cur.matn) : []), [cur]);
  // The words to place, in an order of their own (not the hadith's), the same on every redraw.
  const chips = useMemo(() => [...gaps].sort((a, b) => (words[a] < words[b] ? -1 : words[a] > words[b] ? 1 : a - b)), [gaps, words]);

  if (mode === 'stage') return <StageReview queue={queue} onDone={onDone} />;
  if (!cur) return null;
  const nextHadith = () => {
    if (at + 1 >= queue.length) onDone();
    else {
      setAt(at + 1);
      setStep(0);
      setReads(0);
      setFilled([]);
      setShown(false);
    }
  };
  const steps = [t.talib.steps.read, t.talib.steps.fill, t.talib.steps.recite];
  const goTo = (i: 0 | 1 | 2) => {
    setStep(i);
    setShown(false);
    setWrong(false);
    if (i <= 1) setFilled([]);
    if (i === 0) setReads(0);
  };

  return (
    <ScrollView testID="talib-study" contentContainerStyle={styles.page}>
      <Text style={[styles.small, { color: c.muted }]}>{t.talib.hadithOf(f.num(at + 1), f.num(queue.length))}</Text>
      <View style={styles.steps}>
        {steps.map((x, i) => (
          // A step already done can be opened again, to read once more before reciting (Mohamed, 16 Dec).
          <Pressable
            key={x}
            testID={`talib-step-${i}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === step, disabled: i > step }}
            disabled={i >= step}
            onPress={() => goTo(i as 0 | 1 | 2)}
            style={[styles.step, { backgroundColor: i < step ? c.accentSoft : i === step ? c.accent : c.chip }]}
          >
            <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.stepText, { color: i < step ? c.accent : i === step ? c.onAccent : c.muted }]}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
        <Text testID="talib-lead-arabic" style={[styles.small, { color: c.muted }]}>{cur.h.text.slice(0, cur.h.text.indexOf('«')).trim()}</Text>
        <HadithWords matn={cur.matn} hidden={step === 2 && !shown} blanks={step === 1 ? gaps : undefined} filled={filled} />
        <Text testID="talib-source-arabic" style={[styles.small, { color: c.muted }]}>{`${cur.h.attribution}${cur.h.grade ? ` (${cur.h.grade})` : ''}`}</Text>
        {cur.tr && step === 0 ? <Text style={[styles.body, { color: c.muted }]}>{cur.tr}</Text> : null}
      </View>

      {step === 0 ? (
        <Pressable
          testID="talib-read"
          accessibilityRole="button"
          onPress={() => {
            if (reads + 1 >= 3) {
              setReads(3);
              setStep(1);
            } else setReads(reads + 1);
          }}
          accessibilityLabel={`${t.talib.readOnce}، ${t.talib.readCount(f.num(reads + 1))}`}
          style={[styles.btn, { backgroundColor: c.accent }]}
        >
          <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.readOnce}</Text>
          {/* Three dots fill with the readings, no number in brackets (cut on the phone). */}
          <View testID="talib-read-dots" style={styles.dots}>
            {[0, 1, 2].map((k) => (
              <View key={k} style={[styles.dot, { borderColor: c.onAccent, backgroundColor: k < reads ? c.onAccent : 'transparent' }]} />
            ))}
          </View>
        </Pressable>
      ) : null}
      {step > 0 ? (
        <Pressable testID="talib-step-back" accessibilityRole="button" onPress={() => goTo((step - 1) as 0 | 1)} style={styles.link}>
          <Text style={[styles.linkText, { color: c.accent }]}>{`${rtlArrow(rtl)} ${t.talib.back}`}</Text>
        </Pressable>
      ) : null}

      {step === 1 ? (
        <>
          <Text style={[styles.label, { color: wrong ? '#B3261E' : c.ink }]}>{wrong ? t.talib.fillWrong : t.talib.fillHint}</Text>
          <View style={styles.chips}>
            {chips.filter((i) => !filled.includes(i)).map((i) => (
              <Pressable
                key={i}
                testID={`talib-gap-${i}`}
                accessibilityRole="button"
                onPress={() => {
                  const next = gaps.find((g) => !filled.includes(g));
                  if (next !== undefined && words[next] === words[i]) {
                    const nf = [...filled, next];
                    setFilled(nf);
                    setWrong(false);
                    if (nf.length === gaps.length) setStep(2);
                  } else setWrong(true);
                }}
                style={[styles.chip, { backgroundColor: c.accentSoft, borderColor: c.accent }]}
              >
                <Text testID="talib-word-arabic" style={[styles.wordChip, HADITH_TEXT, { color: c.ink }]}>{words[i]}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Text style={[styles.label, { color: c.ink }]}>{t.talib.reciteHint}</Text>
          {shown ? null : (
            <Pressable testID="talib-reveal" accessibilityRole="button" onPress={() => setShown(true)} style={[styles.btn, { backgroundColor: c.chip }]}>
              <Text style={[styles.btnText, { color: c.ink }]}>{t.talib.reveal}</Text>
            </Pressable>
          )}
          {shown ? (
            <View style={styles.row}>
              <Pressable
                testID="talib-memorised"
                accessibilityRole="button"
                onPress={() => {
                  v.update((x) => (mode === 'new' ? learn(x, cur.h.id, v.today) : reviewed(x, cur.h.id, v.today)));
                  nextHadith();
                }}
                style={[styles.btn, styles.grow, { backgroundColor: c.accent }]}
              >
                <Text style={[styles.btnText, { color: c.onAccent }]}>{mode === 'new' ? t.talib.memorised : t.talib.reviewed}</Text>
              </Pressable>
              {mode === 'new' ? (
                <Pressable testID="talib-later" accessibilityRole="button" onPress={nextHadith} style={[styles.btn, styles.grow, { backgroundColor: c.chip }]}>
                  <Text style={[styles.btnText, { color: c.ink }]}>{t.talib.later}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

/** The whole stage's review: each hadith hidden, revealed one by one, then «راجعتها كلها». */
function StageReview({ queue, onDone }: { queue: readonly TalibHadith[]; onDone: () => void }) {
  const { t, f, tokens: c } = useUi();
  const v = useTalib();
  const [shown, setShown] = useState<number[]>([]);
  return (
    <ScrollView testID="talib-stage" contentContainerStyle={styles.page}>
      <Text style={[styles.body, { color: c.muted }]}>{t.talib.reciteHint}</Text>
      {queue.map((q, i) => (
        <Pressable key={q.h.id} testID={`talib-stage-item-${i + 1}`} accessibilityRole="button" accessibilityLabel={t.talib.hadithOf(f.num(i + 1), f.num(queue.length))} onPress={() => setShown((x) => (x.includes(i) ? x : [...x, i]))} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[styles.small, { color: c.accent }]}>{t.talib.hadithOf(f.num(i + 1), f.num(queue.length))}</Text>
          <HadithWords matn={q.matn} hidden={!shown.includes(i)} />
        </Pressable>
      ))}
      <Pressable
        testID="talib-stage-done"
        accessibilityRole="button"
        accessibilityState={{ disabled: shown.length < queue.length }}
        disabled={shown.length < queue.length}
        onPress={() => {
          v.update((x) => stageReviewed(x, v.today));
          onDone();
        }}
        style={[styles.btn, { backgroundColor: shown.length < queue.length ? c.chip : c.accent }]}
      >
        <Text style={[styles.btnText, { color: shown.length < queue.length ? c.muted : c.onAccent }]}>{t.talib.stageReviewFinish}</Text>
      </Pressable>
    </ScrollView>
  );
}

// ---------------------------------------------------------------- the test

export function TalibTest({ onCert, onDone }: { onCert: (stage: number) => void; onDone: () => void }) {
  const { t, f, tokens: c } = useUi();
  const v = useTalib();
  const { clock } = useApp();
  // The stage being tested, kept: once passed, the programme moves on to the next one.
  const [stage] = useState(v.stage);
  const [questions] = useState<Question[]>(() => buildTest(v.stageItems.map((x) => ({ id: x.h.id, matn: x.matn })), stage * 1000 + v.s.attempts.length + 7));
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<(string | number[])[]>([]);
  const [choice, setChoice] = useState<string | null>(null);
  const [order, setOrder] = useState<number[]>([]);
  const [result, setResult] = useState<{ score: number; wrong: number[] } | null>(null);
  const q = questions[at];
  const total = questions.length;

  if (result) {
    const ok = passed({ score: result.score, total });
    const need = Math.ceil(total * PASS_SHARE);
    return (
      <ScrollView testID="talib-result" contentContainerStyle={[styles.page, { alignItems: 'center' }]}>
        <View style={[styles.medal, { backgroundColor: ok ? '#F3D27A' : c.chip, borderColor: ok ? '#B8912F' : c.line }]}>
          <Text testID="talib-score" style={[styles.medalText, { color: ok ? '#3E2E05' : c.ink }]}>{t.talib.score(f.num(result.score), f.num(total))}</Text>
        </View>
        <Text accessibilityRole="header" style={[styles.h1, { color: c.ink }]}>{ok ? t.talib.passTitle : t.talib.failTitle}</Text>
        {ok ? (
          <>
            <Text style={[styles.body, styles.center, { color: c.muted }]}>{t.talib.medal(v.stageTitle(stage))}</Text>
            {result.wrong.length ? <Text style={[styles.body, styles.center, { color: c.muted }]}>{t.talib.missed(f.num(result.wrong.length))}</Text> : null}
            <Pressable testID="talib-show-cert" accessibilityRole="button" onPress={() => onCert(stage)} style={[styles.btn, styles.stretch, { backgroundColor: c.accent }]}>
              <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.showCert}</Text>
            </Pressable>
          </>
        ) : (
          <Text style={[styles.body, styles.center, { color: c.muted }]}>{t.talib.failBody(f.num(need), f.num(total))}</Text>
        )}
        {result.wrong.length ? (
          // What was missed, in full, so the wrong word or ending chosen is not what stays in memory.
          <View testID="talib-corrections" style={[styles.stretch, { gap: 10 }]}>
            <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.correctTitle}</Text>
            {result.wrong.map((id) => {
              const x = v.byId(id);
              return x ? (
                <View key={id} testID={`talib-correct-${id}`} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
                  <Text testID="talib-lead-arabic" style={[styles.small, { color: c.muted }]}>{x.h.text.slice(0, x.h.text.indexOf('«')).trim()}</Text>
                  <HadithWords matn={x.matn} />
                  <Text testID="talib-source-arabic" style={[styles.small, { color: c.muted }]}>{`${x.h.attribution}${x.h.grade ? ` (${x.h.grade})` : ''}`}</Text>
                </View>
              ) : null;
            })}
          </View>
        ) : null}
        <Pressable testID="talib-back-road" accessibilityRole="button" onPress={onDone} style={[styles.btn, styles.stretch, { backgroundColor: c.chip }]}>
          <Text style={[styles.btnText, { color: c.ink }]}>{ok ? t.talib.nextStage(t.talib.stage(stage + 1)) : t.talib.backToPath}</Text>
        </Pressable>
      </ScrollView>
    );
  }
  if (!q) return null;
  const ready = q.kind === 'order' ? order.length === q.parts.length : choice !== null;
  const submit = () => {
    const ans = q.kind === 'order' ? order : (choice as string);
    const all = [...answers, ans];
    if (at + 1 < total) {
      setAnswers(all);
      setAt(at + 1);
      setChoice(null);
      setOrder([]);
      return;
    }
    const wrong = questions.filter((qq, i) => !isRight(qq, all[i])).map((qq) => qq.id);
    const score = total - wrong.length;
    v.update((x) => recordTest(x, score, total, wrong, v.today, certNo(clock().getTime())));
    setResult({ score, wrong });
  };
  const option = (text: string, i: number) => (
    <Pressable key={i} testID={`talib-opt-${i}`} accessibilityRole="radio" accessibilityState={{ checked: choice === text }} onPress={() => setChoice(text)} style={[styles.opt, { backgroundColor: choice === text ? c.accentSoft : c.card, borderColor: choice === text ? c.accent : c.line }]}>
      <Text testID="talib-option-arabic" style={[styles.optText, HADITH_TEXT, { color: choice === text ? c.accent : c.ink }]}>{text}</Text>
    </Pressable>
  );

  return (
    <ScrollView testID="talib-test" contentContainerStyle={styles.page}>
      <Text style={[styles.small, { color: c.muted }]}>{t.talib.question(f.num(at + 1), f.num(total))}</Text>
      <View style={styles.progress}>
        {questions.map((_, i) => (
          <View key={i} style={[styles.progressStep, { backgroundColor: i < at ? c.accent : c.chip }]} />
        ))}
      </View>
      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.q[q.kind]}</Text>
      {q.kind === 'fill' ? (
        <>
          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
            <Text testID="talib-q-text-arabic" style={[styles.hadith, HADITH_TEXT, { color: c.ink }]}>
              {`«${q.before ? `${q.before} ` : ''}`}
              {/* The blank stays a blank: a chosen word is marked on its option, never written into the hadith. */}
              <Text style={{ color: c.accent }}>{'……'}</Text>
              {`${q.after ? ` ${q.after}` : ''}»`}
            </Text>
          </View>
          {q.options.map(option)}
        </>
      ) : null}
      {q.kind === 'rest' ? (
        <>
          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
            <Text testID="talib-q-text-arabic" style={[styles.hadith, HADITH_TEXT, { color: c.ink }]}>{`«${q.start} …»`}</Text>
          </View>
          {q.options.map(option)}
        </>
      ) : null}
      {q.kind === 'order' ? (
        <>
          <Text style={[styles.small, { color: c.muted }]}>{t.talib.orderHint}</Text>
          {q.parts.map((_, k) => (
            <View key={k} testID={`talib-slot-${k}`} style={[styles.slot, { borderColor: order[k] !== undefined ? c.accent : c.line, backgroundColor: c.card }]}>
              <Text testID="talib-option-arabic" style={[styles.optText, HADITH_TEXT, { color: c.ink }]}>{order[k] !== undefined ? q.parts[order[k]] : ' '}</Text>
            </View>
          ))}
          <View style={styles.chips}>
            {q.shuffled
              .filter((k) => !order.includes(k))
              .map((k) => (
                <Pressable key={k} testID={`talib-part-${k}`} accessibilityRole="button" onPress={() => setOrder([...order, k])} style={[styles.chip, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
                  <Text testID="talib-word-arabic" style={[styles.wordChip, HADITH_TEXT, { color: c.ink }]}>{q.parts[k]}</Text>
                </Pressable>
              ))}
          </View>
          {order.length ? (
            <Pressable testID="talib-undo" accessibilityRole="button" onPress={() => setOrder(order.slice(0, -1))} style={styles.link}>
              <Text style={[styles.linkText, { color: c.accent }]}>{t.talib.undo}</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
      <Pressable testID="talib-next" accessibilityRole="button" accessibilityState={{ disabled: !ready }} disabled={!ready} onPress={submit} style={[styles.btn, { backgroundColor: ready ? c.accent : c.chip }]}>
        <Text style={[styles.btnText, { color: ready ? c.onAccent : c.muted }]}>{at + 1 < total ? t.talib.next : t.talib.finish}</Text>
      </Pressable>
    </ScrollView>
  );
}

// ---------------------------------------------------------------- the certificate

export function TalibCert({ stage }: { stage: number }) {
  const { t, tokens: c } = useUi();
  const v = useTalib();
  const { width } = useWindowDimensions();
  const ref = useRef<HostInstance>(null);
  const cert = v.s.certs.find((x) => x.stage === stage);
  const [name, setName] = useState(v.s.name);
  const [busy, setBusy] = useState(false);
  if (!cert) return <Text style={[styles.body, styles.page, { color: c.muted }]}>{t.talib.noCerts}</Text>;
  const hadiths = itemsOfStage(v.s, stage).map((i) => v.byId(i.id)).filter((x): x is TalibHadith => !!x).map((x) => opening(x.matn, 34));
  const [y, m, d] = cert.day.split('-').map(Number);
  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await captureRef(ref as never, { format: 'png', quality: 1, width: CERT_W, height: CERT_H, result: 'tmpfile' });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t.talib.shareCert });
    } catch {
      // Nothing to tell: the share sheet was closed or the phone has none.
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScrollView testID="talib-cert" contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View testID="talib-cert-arabic" style={[styles.certFrame, { borderColor: c.line }]}>
        <TalibCertificate ref={ref} testID="talib-certificate" width={Math.min(width - 32, 560)} name={name.trim()} gender={v.s.gender} stage={stage} hadiths={hadiths} date={new Date(y, m - 1, d)} score={cert.score} total={cert.total} no={cert.no} />
      </View>
      <Text style={[styles.label, { color: c.ink }]}>{t.talib.certName}</Text>
      <TextInput
        testID="talib-cert-name"
        value={name}
        onChangeText={setName}
        onEndEditing={() => v.update((x) => ({ ...x, name: name.trim() }))}
        maxLength={60}
        placeholder={t.talib.namePlaceholder}
        placeholderTextColor={c.muted}
        accessibilityLabel={t.talib.certName}
        style={[styles.input, { color: c.ink, backgroundColor: c.card, borderColor: c.line }]}
      />
      <GenderPick value={v.s.gender} onChange={(g) => v.update((x) => ({ ...x, gender: g }))} />
      <Text testID="talib-share-hint" style={[styles.hint, styles.center, { color: c.muted }]}>{t.talib.shareHint}</Text>
      <Pressable
        testID="talib-share"
        accessibilityRole="button"
        onPress={() => {
          v.update((x) => ({ ...x, name: name.trim() }));
          void share();
        }}
        style={[styles.btn, { backgroundColor: c.accent }]}
      >
        <Icon name="share" size={18} color={c.onAccent} />
        <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.shareCert}</Text>
      </Pressable>
    </ScrollView>
  );
}

// ---------------------------------------------------------------- the reminder inside the app

/**
 * Once a day, when the app opens on home with today's hadith (or reviews) waiting, a sheet with
 * its opening and «ابدأ الحفظ» (Mohamed: a reminder on the screen; inside the app, as Android
 * keeps pop-ups over other apps for apps that hold a special permission).
 */
export function TalibPopup({ onStart }: { onStart: (mode: 'new' | 'review') => void }) {
  const { t, tokens: c, rtl } = useUi();
  const v = useTalib();
  const item = v.phase.kind === 'learn' && v.nextNew[0] ? v.nextNew[0] : v.due[0];
  const mode = v.phase.kind === 'learn' && v.nextNew[0] ? 'new' : 'review';
  const close = () => v.update((x) => ({ ...x, popupDay: v.today }));
  if (!item) return null;
  return (
    <BottomSheet visible onClose={close} background={c.card} rtl={rtl} testID="talib-popup">
      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{mode === 'new' ? t.talib.popupTitle : t.talib.notifReview}</Text>
      <Text testID="talib-opening-arabic" style={[styles.hadithLine, HADITH_TEXT, { color: c.ink }]}>{`«${opening(item.matn, 90)}»`}</Text>
      <View style={styles.row}>
        <Pressable
          testID="talib-popup-start"
          accessibilityRole="button"
          onPress={() => {
            close();
            onStart(mode);
          }}
          style={[styles.btn, styles.grow, { backgroundColor: c.accent }]}
        >
          <Text style={[styles.btnText, { color: c.onAccent }]}>{mode === 'new' ? t.talib.popupStart : t.talib.review}</Text>
        </Pressable>
        <Pressable testID="talib-popup-later" accessibilityRole="button" onPress={close} style={[styles.btn, styles.grow, { backgroundColor: c.chip }]}>
          <Text style={[styles.btnText, { color: c.ink }]}>{t.talib.popupLater}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------- the tile in «الأحاديث»

/** The programme's tile above the topics: where the student is, or what it is. */
export function TalibTile({ onPress }: { onPress: () => void }) {
  const { t, f, tokens: c, rtl } = useUi();
  const { settings } = useApp();
  const s = settings.talib;
  const stage = s.certs.length + 1;
  const done = Math.min(STAGE_SIZE, Math.max(0, s.items.length - (stage - 1) * STAGE_SIZE));
  const names = t.talib.stageNames;
  const sub = s.on ? t.talib.tileStage(`${t.talib.stage(stage)}${rtl ? '، ' : ', '}${names[Math.min(stage, names.length) - 1]}`, f.num(done)) : t.talib.tileSub;
  return (
    <Pressable testID="hadith-talib" accessibilityRole="button" accessibilityLabel={`${t.talib.title}${rtl ? '، ' : ', '}${sub}`} onPress={onPress} style={[styles.tile, { backgroundColor: c.card, borderColor: c.line }]}>
      <ColorTile icon="hadith" color={TALIB_TINT} size={44} iconSize={24} />
      <View style={styles.grow}>
        <Text style={[styles.label, { color: c.ink }]}>{t.talib.title}</Text>
        <Text testID="hadith-talib-sub" style={[styles.small, { color: s.on ? c.accent : c.muted }]}>{sub}</Text>
        {s.on ? (
          <View style={[styles.tileBar, { backgroundColor: c.chip }]}>
            <View style={{ width: `${(done / STAGE_SIZE) * 100}%`, height: '100%', backgroundColor: c.accent, borderRadius: 3 }} />
          </View>
        ) : null}
      </View>
      <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
  card: { borderRadius: RADIUS.card, borderWidth: 1, padding: 14, gap: 8 },
  h1: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 32, textAlign: 'center' },
  h2: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  body: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23 },
  hint: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20 },
  label: { fontFamily: FONTS.semibold, fontSize: 14.5, lineHeight: 22 },
  small: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  hadith: { fontSize: 22, lineHeight: 44 },
  hadithLine: { fontSize: 17, lineHeight: 30 },
  chapter: { borderRadius: 16, borderWidth: 1.5, paddingVertical: 6, paddingHorizontal: 10, gap: 6 },
  check: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TOUCH - 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20, flexShrink: 1 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11.5, lineHeight: 16 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  wordChip: { fontSize: 19, lineHeight: 32 },
  input: { minHeight: MIN_TOUCH + 4, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 12, fontFamily: FONTS.semibold, fontSize: 16 },
  btn: { minHeight: MIN_TOUCH + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, flexDirection: 'row', gap: 8 },
  btnSmall: { minHeight: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
  link: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: FONTS.semibold, fontSize: 14 },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH - 6, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1 },
  pillText: { fontFamily: FONTS.semibold, fontSize: 12.5 },
  band: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  bandText: { fontFamily: FONTS.bold, fontSize: 12 },
  bandLine: { flex: 1, height: 1 },
  gate: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 2, maxWidth: '92%' },
  gateText: { fontFamily: FONTS.bold, fontSize: 12.5, flexShrink: 1 },
  station: { position: 'absolute', width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stationText: { fontFamily: FONTS.bold, fontSize: 13 },
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  stepText: { fontFamily: FONTS.bold, fontSize: 12, textAlign: 'center' },
  bars: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 8 },
  bar: { height: 14, borderRadius: 7 },
  opt: { minHeight: MIN_TOUCH + 4, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center' },
  optText: { fontSize: 19, lineHeight: 32 },
  slot: { minHeight: MIN_TOUCH + 4, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 6, justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: 4 },
  progressStep: { flex: 1, height: 6, borderRadius: 3 },
  medal: { width: 120, height: 120, borderRadius: 60, borderWidth: 3, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  medalText: { fontFamily: FONTS.bold, fontSize: 24 },
  certFrame: { alignSelf: 'center', borderWidth: 1, borderRadius: 4, overflow: 'hidden' },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, padding: 12, minHeight: 72 },
  tileBar: { height: 6, borderRadius: 3, marginTop: 6, overflow: 'hidden' },
});
