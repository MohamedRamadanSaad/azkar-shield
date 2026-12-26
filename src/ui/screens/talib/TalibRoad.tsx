/** طالب العلم: the programme as a road of stations with the test's gate, and the guide. */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { PASS_SHARE, STAGE_REVIEW_DAYS, STAGE_SIZE } from '../../../domain/talib';
import { useApp } from '../../../state/AppState';
import { SECTION_COLORS } from '../../components/ColorTile';
import { Icon } from '../../components/Icon';
import { physicalLeft } from '../../sides';
import { opening, useTalib, type TalibHadith } from '../../talibData';
import { useUi } from '../../useUi';
import { CertPeek } from './TalibCert';
import { TalibSetup, TalibVirtue } from './TalibSetup';
import { HADITH_TEXT, TALIB_TINT, styles } from './shared';
import { TALIB_COLORS as K } from './palette';

// ---------------------------------------------------------------- the road

interface HomeProps {
  readonly onStudy: (mode: 'new' | 'review' | 'stage', ids?: readonly number[]) => void;
  readonly onTest: () => void;
  /** «اختبار حرّ» from what is memorised (Mohamed, 21 Dec). */
  readonly onFree?: () => void;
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
            <Icon name={GUIDE_ICONS[page - 1]} size={30} color={K.onBadge} />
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

function TalibRoad({ onStudy, onTest, onCert, onGuide, onFree }: HomeProps & { onGuide: () => void }) {
  const { t, f, tokens: c, rtl } = useUi();
  const v = useTalib();
  const { s, phase, stage, shown, shownItems, nextNew, due } = v;
  const { settings } = useApp();
  const otherLearned = settings.talibPrograms.some((p) => p.items.length > 0);
  const total = STAGE_SIZE;
  const need = Math.ceil(total * PASS_SHARE);
  // the road's end: the certificate it leads to, shown locked (Mohamed, 16 Dec)
  const [peek, setPeek] = useState(false);

  // The ten just completed: their two review days, then their test. Beside the day's new lesson,
  // never instead of it: the next ten begin by themselves (Mohamed, 26 Dec).
  const exam = (() => {
    if (phase.kind === 'test')
      return (
        <View testID="talib-today-test" style={[styles.card, { backgroundColor: K.gold.card, borderColor: K.gold.border }]}>
          <Text style={[styles.h2, { color: K.gold.ink }]}>{t.talib.testOpen(v.stageTitle(stage))}</Text>
          <Text style={[styles.body, { color: K.gold.ink }]}>{t.talib.testHint(f.num(need), f.num(total))}</Text>
          <Pressable testID="talib-test-start" accessibilityRole="button" onPress={onTest} style={[styles.btn, { backgroundColor: K.gold.button }]}>
            <Text style={[styles.btnText, { color: K.onBadge }]}>{t.talib.testStart}</Text>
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
    return null;
  })();

  const today = (() => {
    if (nextNew.length)
      return (
        <View testID="talib-today-new" style={[styles.card, styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={styles.grow}>
            <Text style={[styles.small, { color: c.muted }]}>{`${t.talib.today}${rtl ? '، ' : ', '}${t.talib.lessonOf(f.num((shownItems.length % total) + 1), f.num(total))}`}</Text>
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
        <Text style={[styles.small, styles.grow, { color: c.muted }]}>{v.stageTitle(shown)}</Text>
        {s.certs.length ? (
          <Pressable testID="talib-certs" accessibilityRole="button" onPress={() => onCert(s.certs[s.certs.length - 1].stage)} style={[styles.pill, { backgroundColor: c.card, borderColor: c.line }]}>
            <Icon name="star" size={14} color={K.gold.starStroke} fill={K.gold.starFill} />
            <Text style={[styles.pillText, { color: c.ink }]}>{t.talib.certs(f.num(s.certs.length))}</Text>
          </Pressable>
        ) : null}
      </View>
      {today}
      {exam}
      {due.length && phase.kind !== 'review' ? (
        <View testID="talib-today-review" style={[styles.card, styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[styles.label, styles.grow, { color: c.ink }]}>{t.talib.reviewToday(f.num(due.length))}</Text>
          <Pressable testID="talib-review" accessibilityRole="button" onPress={() => onStudy('review')} style={[styles.btnSmall, { backgroundColor: c.accentSoft }]}>
            <Text style={[styles.btnText, { color: c.accent }]}>{t.talib.review}</Text>
          </Pressable>
        </View>
      ) : null}
      {onFree && (s.items.length || otherLearned) ? (
        <Pressable testID="talib-free-open" accessibilityRole="button" onPress={onFree} style={[styles.card, styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
          <Icon name="contents" size={18} color={c.accent} />
          <Text style={[styles.label, styles.grow, { color: c.ink }]}>{t.talib.freeOpen}</Text>
          <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
        </Pressable>
      ) : null}
      <Road
        stage={shown}
        items={shownItems}
        gate={phase.kind === 'test' && shown === stage ? 'open' : 'locked'}
        onStation={(id) => onStudy('review', [id])}
        onGate={() => (phase.kind === 'test' && shown === stage ? onTest() : setPeek(true))}
      />
      {peek ? <CertPeek stage={shown} items={shownItems} onClose={() => setPeek(false)} /> : null}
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
      <Pressable testID="talib-gate" accessibilityRole="button" onPress={onGate} style={[styles.gate, { top: 26, backgroundColor: gate === 'open' ? K.gold.light : c.chip, borderColor: gate === 'open' ? K.gold.medalBorder : c.line }]}>
        <Icon name={gate === 'open' ? 'star' : 'contents'} size={14} color={gate === 'open' ? K.gold.lightInk : c.muted} />
        <Text style={[styles.gateText, { color: gate === 'open' ? K.gold.lightInk : c.muted }]}>{gate === 'open' ? t.talib.testOpen(t.talib.stage(stage)) : `${t.talib.testOpen(t.talib.stage(stage))}${rtl ? '، ' : ', '}${t.talib.locked}`}</Text>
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
