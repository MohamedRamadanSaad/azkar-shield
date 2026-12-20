/**
 * «طالب العلم» (Mohamed, 15 Dec, design أ with stages): the setup, then the programme as a road
 * of ten stations a stage with the test's gate at the top and the next stage locked above it;
 * memorising a hadith in three steps; the stage's review days; the test; the certificate.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type HostInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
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
  recordTest,
  reviewed,
  stageReviewed,
  wordsOf,
  type Question,
} from '../../domain/talib';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { SECTION_COLORS } from '../components/ColorTile';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { CERT_H, CERT_W, TalibCertificate } from '../components/TalibCertificate';
import { hadithData } from '../hadithData';
import { physicalLeft } from '../sides';
import { ayahOf } from '../../domain/talibSources';
import type { TalibState } from '../../domain/talib';
import { opening, suraAyaOf, useTalib, useVerseChoices, type TalibEntry, type TalibHadith, type VerseOption } from '../talibData';
import { ARABIC_TEXT, ayahMark, tafsirCredit } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { TalibChooser } from './TalibChooser';

export const TALIB_TINT = '#0B7A5A';
const HADITH_TEXT = { fontFamily: FONTS.quranBold, writingDirection: 'rtl' } as const;

// ---------------------------------------------------------------- setup

/** Choosing what to learn, then the settings (TalibChooser, Mohamed 16 Dec design أ). */
export function TalibSetup({ onDone, editing = false }: { onDone: () => void; editing?: boolean }) {
  return <TalibChooser onDone={onDone} editing={editing} />;
}

/**
 * «فضل طلب العلم» (Mohamed, 16 Dec): Abu ad-Darda's hadith from the encyclopedia (6267, حسن),
 * up to «حتى الحيتان في الماء», with its translation outside Arabic.
 */
export function TalibVirtue() {
  const { t, tokens: c, lang } = useUi();
  const data = hadithData(lang);
  const h = data.index.byId.get(VIRTUE_ID);
  if (!h) return null;
  const q = h.text.indexOf('«');
  const end = h.text.indexOf('الماء', q);
  const words = end > q ? `${h.text.slice(q + 1, end + 'الماء'.length)}…` : h.text.slice(q + 1, h.text.indexOf('»', q));
  const tr = data.tr?.hadiths[VIRTUE_ID]?.text;
  // Three sentences, as far as the Arabic shown (Islamic review, 16 Dec), closed with «…» and the
  // quotation mark it opened.
  const cut = tr ? tr.split(/(?<=[.!])\s+/).slice(0, 3).join(' ').replace(/[.!]$/, '') : '';
  const opened = (cut.match(/"/g) ?? []).length % 2 === 1 ? '"' : (cut.match(/«/g) ?? []).length > (cut.match(/»/g) ?? []).length ? '\u00a0»' : (cut.match(/“/g) ?? []).length > (cut.match(/”/g) ?? []).length ? '”' : (cut.match(/„/g) ?? []).length > (cut.match(/“/g) ?? []).length ? '“' : '';
  const trCut = cut ? `${cut}…${opened}` : '';
  return (
    <View testID="talib-virtue" style={[styles.card, { backgroundColor: c.mode === 'dark' ? '#1C2A22' : '#EEF7F1', borderColor: c.mode === 'dark' ? '#2E4A3A' : '#CFE6D8' }]}>
      <View style={styles.row}>
        <Icon name="star" size={16} color="#B8862A" fill="#E2B84C" />
        <Text accessibilityRole="header" style={[styles.label, { color: TALIB_TINT }]}>{t.talib.virtueTitle}</Text>
      </View>
      <Text testID="talib-virtue-lead-arabic" style={[styles.small, { color: c.muted }]}>{h.text.slice(0, q).trim()}</Text>
      <Text testID="talib-virtue-arabic" style={[styles.hadithLine, HADITH_TEXT, { color: c.ink }]}>{`«${words}»`}</Text>
      <Text testID="talib-virtue-source-arabic" style={[styles.small, { color: c.muted }]}>{`${h.attribution} (${h.grade})`}</Text>
      {lang !== 'ar' && trCut ? <Text style={[styles.body, { color: c.muted }]}>{trCut}</Text> : null}
    </View>
  );
}
const VIRTUE_ID = 6267;

/** «طالب / طالبة»: how the certificate speaks of the student. */
export function GenderPick({ value, onChange }: { value: 'm' | 'f'; onChange: (g: 'm' | 'f') => void }) {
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
  const { settings, updateSettings } = useApp();
  const [guide, setGuide] = useState(false);
  // The guide first, once (Mohamed, 16 Dec: «دليل في الأول»), and again from the road's link.
  if (!settings.talib.guided || guide)
    return (
      <TalibGuide
        onDone={() => {
          setGuide(false);
          if (!settings.talib.guided) updateSettings((x) => ({ ...x, talib: { ...x.talib, guided: true } }));
        }}
      />
    );
  if (!settings.talib.on) return <TalibSetup onDone={() => undefined} />;
  return <TalibRoad {...p} onGuide={() => setGuide(true)} />;
}

const GUIDE_ICONS = ['contents', 'quran', 'history', 'star'] as const;

/** «كيف يعمل البرنامج؟»: the virtue of seeking knowledge, then four steps, one page each. */
export function TalibGuide({ onDone }: { onDone: () => void }) {
  const { t, f, tokens: c } = useUi();
  const [page, setPage] = useState(0);
  const pages = t.talib.guide.length + 1;
  const last = page === pages - 1;
  return (
    <ScrollView testID="talib-guide" contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={[styles.h1, { color: c.ink }]}>{t.talib.guideTitle}</Text>
      <View style={[styles.row, styles.guideDots]}>
        {Array.from({ length: pages }, (_, i) => (
          <View key={i} style={[styles.guideDot, { backgroundColor: i === page ? c.accent : c.chip, width: i === page ? 22 : 8 }]} />
        ))}
      </View>
      {page === 0 ? (
        <TalibVirtue />
      ) : (
        <View testID={`talib-guide-${page}`} style={[styles.card, styles.guideCard, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={[styles.guideIcon, { backgroundColor: TALIB_TINT }]}>
            <Icon name={GUIDE_ICONS[page - 1]} size={30} color="#FFFFFF" />
          </View>
          <View style={[styles.guideNum, { backgroundColor: c.accentSoft }]}>
            <Text maxFontSizeMultiplier={1.2} style={[styles.badgeText, { color: c.accent }]}>{f.num(page)}</Text>
          </View>
          <Text style={[styles.h2, styles.center, { color: c.ink }]}>{t.talib.guide[page - 1][0]}</Text>
          <Text style={[styles.body, styles.center, { color: c.muted }]}>{t.talib.guide[page - 1][1]}</Text>
        </View>
      )}
      <Pressable testID="talib-guide-next" accessibilityRole="button" onPress={() => (last ? onDone() : setPage(page + 1))} style={[styles.btn, { backgroundColor: c.accent }]}>
        <Text style={[styles.btnText, { color: c.onAccent }]}>{last ? t.talib.guideStart : t.talib.guideNext}</Text>
      </Pressable>
    </ScrollView>
  );
}

function TalibRoad({ onStudy, onTest, onCert, onGuide }: HomeProps & { onGuide: () => void }) {
  const { t, f, tokens: c, rtl } = useUi();
  const v = useTalib();
  const { s, phase, stage, stageItems, nextNew, due } = v;
  const total = STAGE_SIZE;
  const need = Math.ceil(total * PASS_SHARE);
  // the road's end: the certificate it leads to, shown locked (Mohamed, 16 Dec)
  const [peek, setPeek] = useState(false);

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
            <Text style={[styles.small, { color: c.muted }]}>{`${t.talib.today}${rtl ? '، ' : ', '}${t.talib.lessonOf(f.num(stageItems.length + 1), f.num(total))}`}</Text>
            {/* A verse by its place only (never cut, never in a hadith's quotes); a hadith by its opening. */}
            {nextNew[0].kind === 'quran' ? (
              <Text testID="talib-opening-ref" style={[styles.label, { color: SECTION_COLORS.quran }]}>{nextNew[0].lead}</Text>
            ) : (
              <Text testID="talib-opening-arabic" style={[styles.hadithLine, HADITH_TEXT, { color: c.ink }]}>{`«${opening(nextNew[0].matn, 48)}»`}</Text>
            )}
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
          <Pressable testID="talib-ahead" accessibilityRole="button" onPress={() => onStudy('new', [v.ahead!.id])} style={[styles.btn, { backgroundColor: c.accent }]}>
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
      <Road
        stage={stage}
        items={stageItems}
        gate={phase.kind === 'test' ? 'open' : 'locked'}
        onStation={(id) => onStudy('review', [id])}
        onGate={() => (phase.kind === 'test' ? onTest() : setPeek(true))}
      />
      {peek ? <CertPeek stage={stage} items={stageItems} onClose={() => setPeek(false)} /> : null}
      <TalibVirtue />
      <Pressable testID="talib-guide-open" accessibilityRole="button" onPress={onGuide} style={styles.link}>
        <Text style={[styles.linkText, { color: c.accent }]}>{t.talib.guideOpen}</Text>
      </Pressable>
    </ScrollView>
  );
}

const STEP_H = 58;

/** The stage's road, bottom to top: ten stations, the test's gate, and the next stage locked. */
function Road({ stage, items, gate, onStation, onGate }: { stage: number; items: readonly TalibHadith[]; gate: 'open' | 'locked'; onStation: (id: number) => void; onGate: () => void }) {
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
      <Pressable testID="talib-gate" accessibilityRole="button" onPress={onGate} style={[styles.gate, { top: 26, backgroundColor: gate === 'open' ? '#F3D27A' : c.chip, borderColor: gate === 'open' ? '#B8912F' : c.line }]}>
        <Icon name={gate === 'open' ? 'star' : 'contents'} size={14} color={gate === 'open' ? '#3E2E05' : c.muted} />
        <Text style={[styles.gateText, { color: gate === 'open' ? '#3E2E05' : c.muted }]}>{gate === 'open' ? t.talib.testOpen(t.talib.stage(stage)) : `${t.talib.testOpen(t.talib.stage(stage))}${rtl ? '، ' : ', '}${t.talib.locked}`}</Text>
      </Pressable>
      {pts.map((p, i) => {
        const item = items[i];
        const now = i === items.length;
        const label = item ? t.talib.station(f.num(i + 1), item.kind === 'quran' ? item.lead : opening(item.matn, 40)) : t.talib.stationNext(f.num(i + 1));
        return (
          <Pressable
            key={i}
            testID={`talib-station-${i + 1}`}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: !item }}
            disabled={!item}
            onPress={() => item && onStation(item.id)}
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
function HadithWords({ matn, hidden, blanks, filled, verse }: { matn: string; hidden?: boolean; blanks?: readonly number[]; filled?: readonly number[]; verse?: boolean }) {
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
      {verse ? '﴿' : '«'}
      {words.map((w, i) => {
        const blank = blanks?.includes(i) && !filled?.includes(i);
        return (
          // A blank shows dots, never the word (Mohamed, 16 Dec: «نقاط زي ما اتفقنا»).
          <Text key={i} style={blank ? { color: c.accent } : filled?.includes(i) ? { color: c.accent } : undefined}>
            {`${blank ? '……' : w}${i < words.length - 1 ? ' ' : ''}`}
          </Text>
        );
      })}
      {verse ? '﴾' : '»'}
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
  // Looked up again on each draw: a verse's text and tafsir arrive a moment after the screen opens.
  const cur = queue[at] ? (v.byId(queue[at].id) ?? queue[at]) : undefined;
  const matn = cur?.matn ?? '';
  const gaps = useMemo(() => gapsOf(matn), [matn]);
  const words = useMemo(() => wordsOf(matn), [matn]);
  // The words to place, in an order of their own (not the hadith's), the same on every redraw.
  const chips = useMemo(() => [...gaps].sort((a, b) => (words[a] < words[b] ? -1 : words[a] > words[b] ? 1 : a - b)), [gaps, words]);

  // Nothing left to study (today's lesson already done, the page reached again): leave at once
  // rather than show an empty page under the program's title (Mohamed, 20 Dec).
  const empty = mode !== 'stage' && queue.length === 0;
  useEffect(() => {
    if (empty) onDone();
  }, [empty]); // eslint-disable-line react-hooks/exhaustive-deps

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
  if (cur.kind === 'quran')
    return (
      <VerseStudy
        key={cur.id}
        entry={cur}
        count={t.talib.lessonOf(f.num(at + 1), f.num(queue.length))}
        isNew={mode === 'new'}
        onLearnt={() => {
          v.update((x) => (mode === 'new' ? learn(x, cur.id, v.today) : reviewed(x, cur.id, v.today)));
          nextHadith();
        }}
        onLater={nextHadith}
      />
    );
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
            <Text numberOfLines={3} maxFontSizeMultiplier={1.2} style={[styles.stepText, { color: i < step ? c.accent : i === step ? c.onAccent : c.muted }]}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
        <Text testID="talib-lead-arabic" style={[styles.small, { color: c.muted }]}>{cur.lead}</Text>
        <HadithWords matn={cur.matn} hidden={step === 2 && !shown} blanks={step === 1 ? gaps : undefined} filled={filled} />
        <Text testID="talib-source-arabic" style={[styles.small, { color: c.muted }]}>{cur.source}</Text>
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
                  v.update((x) => (mode === 'new' ? learn(x, cur.id, v.today) : reviewed(x, cur.id, v.today)));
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

/** A Quran lesson's verses, whole, in the King Fahd Complex font, each with its number's mark. */
export function VerseBlock({ entry, size = 23 }: { entry: TalibEntry; size?: number }) {
  const { tokens: c } = useUi();
  return (
    <Text testID="talib-verse-arabic" accessibilityLanguage="ar" style={[styles.verse, ARABIC_TEXT, { color: c.ink, fontSize: size, lineHeight: size * 2 }]}>
      {(entry.verses ?? []).map((v, k) => (
        <Text key={v.g}>
          {`${k ? ' ' : ''}${v.text}`}
          <Text style={{ color: SECTION_COLORS.quran }}>{ayahMark(v.aya)}</Text>
        </Text>
      ))}
    </Text>
  );
}

/** A verse offered as a choice: whole, with its mark and its place under it. */
function VerseChoice({ o, picked, tint, disabled, onPress, testID }: { o: VerseOption; picked: boolean; tint: string; disabled: boolean; onPress: () => void; testID: string }) {
  const { tokens: c } = useUi();
  const { aya } = suraAyaOf(o.g);
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: picked, disabled }} disabled={disabled} onPress={onPress} style={[styles.opt, { backgroundColor: picked ? c.accentSoft : c.card, borderColor: tint }]}>
      <Text testID="talib-option-arabic" style={[styles.verse, ARABIC_TEXT, { color: c.ink, fontSize: 20, lineHeight: 40 }]}>
        {o.text}
        <Text style={{ color: SECTION_COLORS.quran }}>{ayahMark(aya)}</Text>
      </Text>
      <Text style={[styles.small, { color: c.muted }]}>{o.ref}</Text>
    </Pressable>
  );
}

/**
 * A Quran lesson (Mohamed, 16 Dec: «القرآن الكريم وتفسيره»): the verses التفسير الميسر explains
 * together, read, then understood from that tafsir, then checked: the tafsir in full, and which of
 * three whole verses it explains (Islamic review: never a cut tafsir, never another verse's
 * meaning given as this one's).
 */
function VerseStudy({ entry, count, isNew, onLearnt, onLater }: { entry: TalibEntry; count: string; isNew: boolean; onLearnt: () => void; onLater: () => void }) {
  const { t, tokens: c, rtl, lang } = useUi();
  const g = ayahOf(entry.id);
  const choices = useVerseChoices([g]);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [choice, setChoice] = useState<number | null>(null);
  const options = useMemo(() => {
    const list = choices?.get(g) ?? [];
    if (list.length < 3) return null;
    // The right one's place does not move between redraws, nor is it always first.
    const at = g % 3;
    const rest = list.slice(1, 3);
    return [...rest.slice(0, at), list[0], ...rest.slice(at)];
  }, [choices, g]);
  const steps = [t.talib.verseSteps.read, t.talib.verseSteps.understand, t.talib.verseSteps.check];
  const right = choice !== null && choice === g;
  const tafsirCard = (
    <View testID="talib-tafsir" style={[styles.card, { backgroundColor: c.mode === 'dark' ? '#16281F' : '#EEF7F1', borderColor: c.mode === 'dark' ? '#2E4A3A' : '#CFE6D8' }]}>
      <View style={styles.row}>
        <Icon name="quran" size={16} color={SECTION_COLORS.quran} />
        <Text style={[styles.label, { color: SECTION_COLORS.quran }]}>{t.talib.tafsirTitle}</Text>
      </View>
      <Text testID="talib-tafsir-arabic" style={[styles.body, { color: c.ink, writingDirection: 'rtl' }]}>{entry.tafsir}</Text>
      <Text testID="talib-tafsir-credit" style={[styles.credit, { color: c.muted }]}>{tafsirCredit('muyassar', t, lang).text}</Text>
    </View>
  );
  if (!entry.verses?.length)
    return (
      <View testID="talib-verse-loading" style={styles.page}>
        <Text style={[styles.body, { color: c.muted }]}>{t.talib.loading}</Text>
      </View>
    );
  return (
    <ScrollView testID="talib-verse" contentContainerStyle={styles.page}>
      <Text style={[styles.small, { color: c.muted }]}>{count}</Text>
      <View style={styles.steps}>
        {steps.map((x, i) => (
          <Pressable
            key={x}
            testID={`talib-step-${i}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === step, disabled: i >= step }}
            disabled={i >= step}
            onPress={() => {
              setStep(i as 0 | 1 | 2);
              setChoice(null);
            }}
            style={[styles.step, { backgroundColor: i < step ? c.accentSoft : i === step ? c.accent : c.chip }]}
          >
            <Text numberOfLines={3} maxFontSizeMultiplier={1.2} style={[styles.stepText, { color: i < step ? c.accent : i === step ? c.onAccent : c.muted }]}>{x}</Text>
          </Pressable>
        ))}
      </View>
      {step < 2 ? (
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text testID="talib-lead-arabic" style={[styles.small, { color: SECTION_COLORS.quran }]}>{entry.lead}</Text>
          <VerseBlock entry={entry} />
        </View>
      ) : null}
      {step >= 1 ? tafsirCard : null}
      {step > 0 ? (
        <Pressable testID="talib-step-back" accessibilityRole="button" onPress={() => { setStep((step - 1) as 0 | 1); setChoice(null); }} style={styles.link}>
          <Text style={[styles.linkText, { color: c.accent }]}>{`${rtlArrow(rtl)} ${t.talib.back}`}</Text>
        </Pressable>
      ) : null}
      {step === 0 ? (
        <Pressable testID="talib-verse-read" accessibilityRole="button" onPress={() => setStep(1)} style={[styles.btn, { backgroundColor: c.accent }]}>
          <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.readVerse}</Text>
        </Pressable>
      ) : null}
      {step === 1 ? (
        <Pressable testID="talib-verse-understood" accessibilityRole="button" onPress={() => setStep(2)} style={[styles.btn, { backgroundColor: c.accent }]}>
          <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.understood}</Text>
        </Pressable>
      ) : null}
      {step === 2 ? (
        <>
          <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.q.meaning}</Text>
          {options ? (
            options.map((o, i) => {
              const picked = choice === o.g;
              const tint = picked ? (o.g === g ? SECTION_COLORS.quran : '#B3261E') : c.line;
              return <VerseChoice key={o.g} testID={`talib-meaning-${i}`} o={o} picked={picked} tint={tint} disabled={right} onPress={() => setChoice(o.g)} />;
            })
          ) : (
            <Text style={[styles.body, { color: c.muted }]}>{t.talib.loading}</Text>
          )}
          {choice !== null ? (
            <Text testID="talib-check-result" style={[styles.label, { color: right ? SECTION_COLORS.quran : '#B3261E' }]}>{right ? t.talib.checkRight : t.talib.checkWrong}</Text>
          ) : null}
          {choice !== null && !right ? (
            <Pressable testID="talib-reread-tafsir" accessibilityRole="button" onPress={() => { setStep(1); setChoice(null); }} style={[styles.btn, { backgroundColor: c.chip }]}>
              <Text style={[styles.btnText, { color: c.ink }]}>{t.talib.verseSteps.understand}</Text>
            </Pressable>
          ) : null}
          {right ? (
            <View style={styles.row}>
              <Pressable testID="talib-memorised" accessibilityRole="button" onPress={onLearnt} style={[styles.btn, styles.grow, { backgroundColor: c.accent }]}>
                <Text style={[styles.btnText, { color: c.onAccent }]}>{isNew ? t.talib.understoodDone : t.talib.reviewed}</Text>
              </Pressable>
              {isNew ? (
                <Pressable testID="talib-later" accessibilityRole="button" onPress={onLater} style={[styles.btn, styles.grow, { backgroundColor: c.chip }]}>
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
        <Pressable key={q.id} testID={`talib-stage-item-${i + 1}`} accessibilityRole="button" accessibilityLabel={t.talib.lessonOf(f.num(i + 1), f.num(queue.length))} onPress={() => setShown((x) => (x.includes(i) ? x : [...x, i]))} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[styles.small, { color: c.accent }]}>{t.talib.lessonOf(f.num(i + 1), f.num(queue.length))}</Text>
          {q.kind === 'quran' ? (
            // A verse stays shown; what is recalled is its meaning, revealed on a tap.
            <>
              <Text style={[styles.small, { color: SECTION_COLORS.quran }]}>{q.lead}</Text>
              <VerseBlock entry={q} size={20} />
              {shown.includes(i) ? <Text testID="talib-tafsir-arabic" style={[styles.body, { color: c.muted, writingDirection: 'rtl' }]}>{q.tafsir}</Text> : <Text style={[styles.small, { color: c.muted }]}>{t.talib.recallMeaning}</Text>}
            </>
          ) : (
            <HadithWords matn={q.matn} hidden={!shown.includes(i)} />
          )}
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
  const { t, f, tokens: c, lang } = useUi();
  const v = useTalib();
  const { clock } = useApp();
  // The stage being tested, kept: once passed, the programme moves on to the next one.
  const [stage] = useState(v.stage);
  // A verse is asked about its meaning: the test waits until the verses and their tafsir are in.
  const [verseGs] = useState(() => v.stageItems.filter((x) => x.kind === 'quran').map((x) => ayahOf(x.id)));
  const choices = useVerseChoices(verseGs);
  const ready = !!choices && v.stageItems.every((x) => x.kind !== 'quran' || (x.verses?.length && x.tafsir));
  const optionOf = useMemo(() => new Map([...(choices?.values() ?? [])].flat().map((o) => [String(o.g), o])), [choices]);
  const questions = useMemo<Question[]>(
    () =>
      ready
        ? buildTest(
            v.stageItems.map((x) => (x.kind === 'quran' ? { id: x.id, matn: x.matn, tafsir: x.tafsir ?? '', choices: (choices.get(ayahOf(x.id)) ?? []).map((o) => o.g) } : { id: x.id, matn: x.matn })),
            stage * 1000 + v.s.attempts.length + 7,
          )
        : [],
    [ready], // eslint-disable-line react-hooks/exhaustive-deps
  );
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
                  <Text testID="talib-lead-arabic" style={[styles.small, { color: c.muted }]}>{x.lead}</Text>
                  {x.kind === 'quran' ? <VerseBlock entry={x} size={20} /> : <HadithWords matn={x.matn} />}
                  {x.kind === 'quran' && x.tafsir ? <Text testID="talib-tafsir-arabic" style={[styles.body, { color: c.muted, writingDirection: 'rtl' }]}>{x.tafsir}</Text> : null}
                  <Text testID="talib-source-arabic" style={[styles.small, { color: c.muted }]}>{x.source}</Text>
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
  if (!ready)
    return (
      <View testID="talib-test-loading" style={styles.page}>
        <Text style={[styles.body, { color: c.muted }]}>{t.talib.loading}</Text>
      </View>
    );
  if (!q) return null;
  const canGo = q.kind === 'order' ? order.length === q.parts.length : choice !== null;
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
      {q.kind === 'meaning' ? (
        <>
          <View style={[styles.card, { backgroundColor: c.mode === 'dark' ? '#16281F' : '#EEF7F1', borderColor: c.mode === 'dark' ? '#2E4A3A' : '#CFE6D8' }]}>
            <Text style={[styles.label, { color: SECTION_COLORS.quran }]}>{t.talib.tafsirTitle}</Text>
            <Text testID="talib-q-text-arabic" style={[styles.body, { color: c.ink, writingDirection: 'rtl' }]}>{q.tafsir}</Text>
            <Text style={[styles.credit, { color: c.muted }]}>{tafsirCredit('muyassar', t, lang).text}</Text>
          </View>
          {q.options.map((m, i) => {
            const o = optionOf.get(m);
            return o ? <VerseChoice key={m} testID={`talib-opt-${i}`} o={o} picked={choice === m} tint={choice === m ? c.accent : c.line} disabled={false} onPress={() => setChoice(m)} /> : null;
          })}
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
      <Pressable testID="talib-next" accessibilityRole="button" accessibilityState={{ disabled: !canGo }} disabled={!canGo} onPress={submit} style={[styles.btn, { backgroundColor: canGo ? c.accent : c.chip }]}>
        <Text style={[styles.btnText, { color: canGo ? c.onAccent : c.muted }]}>{at + 1 < total ? t.talib.next : t.talib.finish}</Text>
      </Pressable>
    </ScrollView>
  );
}

/**
 * «سؤال بعد الصلاة» (Mohamed, 16 Dec): the notification's question, opened on the answer pressed
 * there (`pick`), or to be answered here when the notification itself was tapped.
 */
export function TalibQuiz({ pick, onRoad }: { pick: number; onRoad: () => void }) {
  const { t, tokens: c } = useUi();
  const v = useTalib();
  const q = v.s.quizCue;
  const [choice, setChoice] = useState<string | null>(q && pick >= 0 ? (q.options[pick] ?? null) : null);
  if (!q) return <Text style={[styles.body, styles.page, { color: c.muted }]}>{t.talib.loading}</Text>;
  const full = choice !== null ? v.byId(q.id) : null;
  const right = choice === q.answer;
  return (
    <ScrollView testID="talib-quiz-screen" contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.quizTitle}</Text>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
        <Text testID="talib-quiz-text-arabic" style={[styles.hadith, HADITH_TEXT, { color: c.ink }]}>{`«${q.text}»`}</Text>
      </View>
      {q.options.map((o, i) => {
        const mine = choice === o;
        const border = choice === null ? c.line : o === q.answer ? SECTION_COLORS.quran : mine ? '#B3261E' : c.line;
        return (
          <Pressable key={i} testID={`talib-quiz-opt-${i}`} accessibilityRole="radio" accessibilityState={{ checked: mine, disabled: choice !== null }} disabled={choice !== null} onPress={() => setChoice(o)} style={[styles.opt, { backgroundColor: mine ? c.accentSoft : c.card, borderColor: border, borderWidth: choice !== null && (mine || o === q.answer) ? 2 : 1 }]}>
            <Text testID="talib-option-arabic" style={[styles.optText, HADITH_TEXT, { color: c.ink }]}>{o}</Text>
          </Pressable>
        );
      })}
      {choice !== null ? (
        <>
          <View testID="talib-quiz-result" style={[styles.card, styles.row, { backgroundColor: right ? '#E8F5EC' : '#FDECEA', borderColor: right ? '#9BD3AE' : '#F2B8B5' }]}>
            <Icon name={right ? 'check' : 'close'} size={20} color={right ? SECTION_COLORS.quran : '#B3261E'} strokeWidth={3} />
            <Text style={[styles.label, styles.grow, { color: right ? '#14532D' : '#7F1D1D' }]}>{right ? t.talib.quizRight : t.talib.quizWrong}</Text>
          </View>
          {full ? (
            // The hadith in full, so the wrong word chosen is not what stays in memory.
            <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
              <Text testID="talib-lead-arabic" style={[styles.small, { color: c.muted }]}>{full.lead}</Text>
              <HadithWords matn={full.matn} />
              <Text testID="talib-source-arabic" style={[styles.small, { color: c.muted }]}>{full.source}</Text>
            </View>
          ) : null}
          <Pressable testID="talib-quiz-road" accessibilityRole="button" onPress={onRoad} style={[styles.btn, { backgroundColor: c.accent }]}>
            <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.title}</Text>
          </Pressable>
        </>
      ) : null}
    </ScrollView>
  );
}

// ---------------------------------------------------------------- the certificate

/**
 * The certificate at the end of the road, before it is earned (Mohamed, 16 Dec): the real one
 * with this stage and the lessons taken so far, under a veil and a lock. No share or save here;
 * those come on its own page after the test is passed.
 */
function CertPeek({ stage, items, onClose }: { stage: number; items: readonly TalibHadith[]; onClose: () => void }) {
  const { t, tokens: c, lang } = useUi();
  const v = useTalib();
  const { width, height, fontScale } = useWindowDimensions();
  // small enough that the title, the hint, the certificate and the button fit on most phones; the
  // hint comes first, so on the smallest only the picture scrolls
  const w = Math.max(170, Math.min(width - 40, 520, ((height - 360 * fontScale) * CERT_W) / CERT_H));
  const hadiths = Array.from({ length: STAGE_SIZE }, (_, i) => {
    const x = items[i];
    return x ? (x.kind === 'quran' ? x.lead : opening(x.matn, 34)) : '…';
  });
  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={lang === 'ar'} testID="talib-cert-peek">
      <Text accessibilityRole="header" style={[styles.h2, styles.center, { color: c.ink }]}>{t.talib.certPeekTitle(v.stageTitle(stage))}</Text>
      <Text testID="talib-cert-peek-hint" style={[styles.body, styles.center, { color: c.muted }]}>{t.talib.certPeekHint}</Text>
      <ScrollView style={styles.peekScroll} contentContainerStyle={styles.peekBody}>
      <View testID="talib-cert-peek-arabic" style={[styles.peekFrame, { width: w, borderColor: c.line }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <TalibCertificate width={w} name={v.s.name.trim() || '—'} gender={v.s.gender} stage={stage} hadiths={hadiths} date={new Date()} score={0} total={STAGE_SIZE} no={0} />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.peekVeil]}>
          <View testID="talib-cert-lock" style={styles.lockBadge}>
            <Svg width={34} height={34} viewBox="0 0 24 24">
              <Path d="M6 10V8a6 6 0 0 1 12 0v2" fill="none" stroke="#FFF6D8" strokeWidth={2.2} strokeLinecap="round" />
              <Path d="M5 10h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z" fill="#FFF6D8" />
              <Path d="M12 14v3" stroke="#7A5200" strokeWidth={2.2} strokeLinecap="round" />
            </Svg>
          </View>
        </View>
      </View>
      </ScrollView>
      <Pressable testID="talib-cert-peek-close" accessibilityRole="button" onPress={onClose} style={[styles.btn, { backgroundColor: c.accent }]}>
        <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.certPeekOk}</Text>
      </Pressable>
    </BottomSheet>
  );
}

export function TalibCert({ stage }: { stage: number }) {
  const { t, tokens: c } = useUi();
  const v = useTalib();
  const { width } = useWindowDimensions();
  const ref = useRef<HostInstance>(null);
  const cert = v.s.certs.find((x) => x.stage === stage);
  const [name, setName] = useState(v.s.name);
  const [busy, setBusy] = useState(false);
  if (!cert) return <Text style={[styles.body, styles.page, { color: c.muted }]}>{t.talib.noCerts}</Text>;
  const hadiths = itemsOfStage(v.s, stage).map((i) => v.byId(i.id)).filter((x): x is TalibHadith => !!x).map((x) => (x.kind === 'quran' ? x.lead : opening(x.matn, 34)));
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
      {item.kind === 'quran' ? (
        <Text testID="talib-opening-ref" style={[styles.label, { color: SECTION_COLORS.quran }]}>{item.lead}</Text>
      ) : (
        <Text testID="talib-opening-arabic" style={[styles.hadithLine, HADITH_TEXT, { color: c.ink }]}>{`«${opening(item.matn, 90)}»`}</Text>
      )}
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

/** Where a programme is: «المرحلة الأولى، التأسيس، حفظت ٢ من ١٠», or what the programme is. */
export function useStageLine() {
  const { t, f, rtl } = useUi();
  return (p: TalibState) => {
    const stage = p.certs.length + 1;
    const done = Math.min(STAGE_SIZE, Math.max(0, p.items.length - (stage - 1) * STAGE_SIZE));
    const names = t.talib.stageNames;
    return { done, line: t.talib.tileStage(`${t.talib.stage(stage)}${rtl ? '، ' : ', '}${names[Math.min(stage, names.length) - 1]}`, f.num(done)) };
  };
}

const styles = StyleSheet.create({
  peekScroll: { flexShrink: 1 },
  peekBody: { gap: 10 },
  peekFrame: { alignSelf: 'center', borderWidth: 1, borderRadius: 6, overflow: 'hidden' },
  peekVeil: { backgroundColor: 'rgba(246, 235, 207, 0.55)', alignItems: 'center', justifyContent: 'center' },
  lockBadge: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#8A5A00', borderWidth: 3, borderColor: '#E9C766', alignItems: 'center', justifyContent: 'center' },
  page: { padding: 16, paddingBottom: 32, gap: 12 },
  guideDots: { justifyContent: 'center', gap: 6 },
  guideDot: { height: 8, borderRadius: 4 },
  guideCard: { alignItems: 'center', paddingVertical: 24, gap: 12 },
  guideIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  guideNum: { minWidth: 28, height: 26, borderRadius: 13, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
  card: { borderRadius: RADIUS.card, borderWidth: 1, padding: 14, gap: 8 },
  h1: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 32, textAlign: 'center' },
  h2: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  body: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23 },
  credit: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19 },
  hint: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20 },
  label: { fontFamily: FONTS.semibold, fontSize: 14.5, lineHeight: 22 },
  small: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  hadith: { fontSize: 22, lineHeight: 44 },
  verse: { fontFamily: FONTS.mushaf },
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
