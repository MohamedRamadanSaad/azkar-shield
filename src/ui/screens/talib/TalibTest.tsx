/** طالب العلم: the stage test and the question after the prayer. */
import { nastaliq } from '../../theme';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { PASS_SHARE, certNo, isRight, missedAgain, passed, recordTest, type Question, type TestItem } from '../../../domain/talib';
import { useApp } from '../../../state/AppState';
import { SECTION_COLORS } from '../../components/ColorTile';
import { Icon } from '../../components/Icon';
import { ayahOf, kindOf } from '../../../domain/talibSources';
import { EXAM_STEP, buildExam, examItems, examPlan } from '../../../domain/talibExam';
import { lessonBook, useTalib, useVerseChoices } from '../../talibData';
import { tafsirCredit } from '../../quranUi';
import { useUi } from '../../useUi';
import { VerseChoice } from './TalibStudy';
import { HADITH_TEXT, HadithWords, VerseBlock, styles } from './shared';
import { TALIB_COLORS as K } from './palette';

// ---------------------------------------------------------------- the test

/**
 * The test (Mohamed, 26 Dec): 15 questions, 20 from the second stage, harder every five. Opened before the
 * stage's test is due it is a practice of what is learned so far: no certificate, the missed back to review.
 */
export function TalibTest({ onCert, onDone }: { onCert: (stage: number) => void; onDone: () => void }) {
  const { t, f, tokens: c, lang } = useUi();
  const v = useTalib();
  const { clock } = useApp();
  // What is asked and how hard, kept from the start: once passed, the programme moves on to the next stage.
  const [exam] = useState(() => {
    const { practice, current, earlier } = examItems(v.s, v.today);
    const seed = practice ? Math.floor(clock().getTime() / 60_000) : v.stage * 1000 + v.s.attempts.length + 7;
    return { practice, seed, plan: examPlan(current, earlier, seed) };
  });
  const free = exam.practice;
  const askedIds = useMemo(() => [...new Set(exam.plan.map((x) => x.id))], [exam]);
  const items = askedIds.map((id) => v.byId(id)).filter((x): x is NonNullable<typeof x> => !!x);
  // The stage being tested, kept: once passed, the programme moves on to the next one.
  const [stage] = useState(v.stage);
  // A verse is asked about its meaning: the test waits until the verses and their tafsir are in.
  const verseGs = useMemo(() => askedIds.filter((id) => kindOf(id) === 'quran').map(ayahOf), [askedIds]);
  const choices = useVerseChoices(verseGs);
  const ready = !!choices && items.length > 0 && items.every((x) => x.kind !== 'quran' || (x.verses?.length && x.tafsir));
  const optionOf = useMemo(() => new Map([...(choices?.values() ?? [])].flat().map((o) => [String(o.g), o])), [choices]);
  const questions = useMemo<Question[]>(
    () =>
      ready
        ? buildExam(
            exam.plan,
            new Map(items.map((x): [number, TestItem] => [x.id, x.kind === 'quran' ? { id: x.id, matn: x.matn, tafsir: x.tafsir ?? '', choices: (choices.get(ayahOf(x.id)) ?? []).map((o) => o.g) } : { id: x.id, matn: x.matn }])),
            exam.seed,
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

  if (result && free)
    return (
      <ScrollView testID="talib-free-result" contentContainerStyle={[styles.page, { alignItems: 'center' }]}>
        <View style={[styles.medal, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
          <Text testID="talib-score" style={[styles.medalText, { color: c.accent }]}>{t.talib.score(f.num(result.score), f.num(total))}</Text>
        </View>
        <Text accessibilityRole="header" style={[styles.h1, { color: c.ink }]}>{t.talib.freeDone}</Text>
        <Text style={[styles.body, styles.center, { color: c.muted }]}>{result.wrong.length ? t.talib.freeMissed(f.num(total - result.score)) : t.talib.freeAll}</Text>
        {result.wrong.map((id) => {
          const x = v.byId(id);
          return x ? (
            <View key={id} testID={`talib-correct-${id}`} style={[styles.card, styles.stretch, { backgroundColor: c.card, borderColor: c.line }]}>
              <Text testID="talib-lead-arabic" style={[styles.small, { color: c.muted }]}>{x.lead}</Text>
              {x.kind === 'quran' ? <VerseBlock entry={x} size={20} /> : <HadithWords matn={x.matn} />}
              {x.kind === 'quran' && x.tafsir ? <Text testID="talib-tafsir-arabic" style={[styles.body, { color: c.muted, writingDirection: 'rtl' }, nastaliq(lang)]}>{x.tafsir}</Text> : null}
              <Text testID="talib-source-arabic" style={[styles.small, { color: c.muted }]}>{x.source}</Text>
            </View>
          ) : null;
        })}
        <Pressable testID="talib-back-road" accessibilityRole="button" onPress={onDone} style={[styles.btn, styles.stretch, { backgroundColor: c.chip }]}>
          <Text style={[styles.btnText, { color: c.ink }]}>{t.talib.backToPath}</Text>
        </Pressable>
      </ScrollView>
    );
  if (result) {
    const ok = passed({ score: result.score, total });
    const need = Math.ceil(total * PASS_SHARE);
    return (
      <ScrollView testID="talib-result" contentContainerStyle={[styles.page, { alignItems: 'center' }]}>
        <View style={[styles.medal, { backgroundColor: ok ? K.gold.light : c.chip, borderColor: ok ? K.gold.medalBorder : c.line }]}>
          <Text testID="talib-score" style={[styles.medalText, { color: ok ? K.gold.lightInk : c.ink }]}>{t.talib.score(f.num(result.score), f.num(total))}</Text>
        </View>
        <Text accessibilityRole="header" style={[styles.h1, { color: c.ink }]}>{ok ? t.talib.passTitle : t.talib.failTitle}</Text>
        {ok ? (
          <>
            <Text style={[styles.body, styles.center, { color: c.muted }]}>{t.talib.medal(v.stageTitle(stage))}</Text>
            {result.wrong.length ? <Text style={[styles.body, styles.center, { color: c.muted }]}>{t.talib.missed(f.num(total - result.score))}</Text> : null}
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
                  {x.kind === 'quran' && x.tafsir ? <Text testID="talib-tafsir-arabic" style={[styles.body, { color: c.muted, writingDirection: 'rtl' }, nastaliq(lang)]}>{x.tafsir}</Text> : null}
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
    const missed = questions.filter((qq, i) => !isRight(qq, all[i])).map((qq) => qq.id);
    const score = total - missed.length;
    // A lesson may be asked twice: it is corrected, and comes back to review, once.
    const wrong = [...new Set(missed)];
    if (free) v.update((x) => missedAgain(x, wrong, v.today));
    else v.update((x) => recordTest(x, score, total, wrong, v.today, certNo(clock().getTime())));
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
      <View testID="talib-levels" style={styles.levels}>
        {Array.from({ length: Math.ceil(total / EXAM_STEP) }, (_, l) => {
          const here = Math.floor(at / EXAM_STEP) === l;
          const tint = K.levels[c.mode === 'dark' ? 'dark' : 'light'][l];
          return (
            <View key={l} accessible accessibilityLabel={t.talib.levels[l]} accessibilityState={{ selected: here }} style={styles.level}>
              <View style={styles.progress}>
                {questions.slice(l * EXAM_STEP, (l + 1) * EXAM_STEP).map((_q, i) => (
                  <View key={i} style={[styles.progressStep, { backgroundColor: l * EXAM_STEP + i <= at ? tint : c.chip }]} />
                ))}
              </View>
              <Text maxFontSizeMultiplier={1.15} style={[styles.levelText, { color: here ? tint : c.muted }]}>{t.talib.levels[l]}</Text>
            </View>
          );
        })}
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
          <View style={[styles.card, { backgroundColor: c.mode === 'dark' ? K.calm.dark : K.calm.light, borderColor: c.mode === 'dark' ? K.calm.darkBorder : K.calm.lightBorder }]}>
            <Text style={[styles.label, { color: SECTION_COLORS.quran }]}>{t.talib.tafsirTitle}</Text>
            <Text testID="talib-q-text-arabic" style={[styles.body, { color: c.ink, writingDirection: 'rtl' }, nastaliq(lang)]}>{q.tafsir}</Text>
            <Text style={[styles.credit, { color: c.muted }]}>{tafsirCredit(lessonBook(lang), t, lang).text}</Text>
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
        const border = choice === null ? c.line : o === q.answer ? SECTION_COLORS.quran : mine ? K.answer.wrong : c.line;
        return (
          <Pressable key={i} testID={`talib-quiz-opt-${i}`} accessibilityRole="radio" accessibilityState={{ checked: mine, disabled: choice !== null }} disabled={choice !== null} onPress={() => setChoice(o)} style={[styles.opt, { backgroundColor: mine ? c.accentSoft : c.card, borderColor: border, borderWidth: choice !== null && (mine || o === q.answer) ? 2 : 1 }]}>
            <Text testID="talib-option-arabic" style={[styles.optText, HADITH_TEXT, { color: c.ink }]}>{o}</Text>
          </Pressable>
        );
      })}
      {choice !== null ? (
        <>
          <View testID="talib-quiz-result" style={[styles.card, styles.row, { backgroundColor: right ? K.answer.rightCard : K.answer.wrongCard, borderColor: right ? K.answer.rightBorder : K.answer.wrongBorder }]}>
            <Icon name={right ? 'check' : 'close'} size={20} color={right ? SECTION_COLORS.quran : K.answer.wrong} strokeWidth={3} />
            <Text style={[styles.label, styles.grow, { color: right ? K.answer.rightInk : K.answer.wrongInk }]}>{right ? t.talib.quizRight : t.talib.quizWrong}</Text>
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
