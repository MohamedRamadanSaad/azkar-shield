/** طالب العلم: memorising and reviewing, hadith after hadith or verse after verse, and the stage review. */
import { nastaliq } from '../../theme';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { gapsOf, learn, reviewed, stageReviewed, wordsOf } from '../../../domain/talib';
import { SECTION_COLORS } from '../../components/ColorTile';
import { Icon } from '../../components/Icon';
import { ayahOf } from '../../../domain/talibSources';
import { lessonBook, useTalib, useVerseChoices, type TalibEntry, type TalibHadith, type VerseOption } from '../../talibData';
import { refOf } from '../../../domain/wird';
import { ARABIC_TEXT, tafsirCredit } from '../../quranUi';
import { AyahNumberMark } from '../../mushaf/QuranWord';
import { useUi } from '../../useUi';
import { HADITH_TEXT, HadithWords, VerseBlock, rtlArrow, styles } from './shared';
import { TALIB_COLORS as K } from './palette';

export function TalibStudy({ mode, ids, onDone }: { mode: 'new' | 'review' | 'stage'; ids?: readonly number[]; onDone: () => void }) {
  const { t, f, tokens: c, rtl, lang } = useUi();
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
        {cur.tr && step === 0 ? <Text style={[styles.body, { color: c.muted }, nastaliq(lang, 14)]}>{cur.tr}</Text> : null}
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
          <Text style={[styles.label, { color: wrong ? K.answer.wrong : c.ink }]}>{wrong ? t.talib.fillWrong : t.talib.fillHint}</Text>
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


export function VerseChoice({ o, picked, tint, disabled, onPress, testID }: { o: VerseOption; picked: boolean; tint: string; disabled: boolean; onPress: () => void; testID: string }) {
  const { tokens: c } = useUi();
  const { aya } = refOf(o.g);
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: picked, disabled }} disabled={disabled} onPress={onPress} style={[styles.opt, { backgroundColor: picked ? c.accentSoft : c.card, borderColor: tint }]}>
      <Text testID="talib-option-arabic" style={[styles.verse, ARABIC_TEXT, { color: c.ink, fontSize: 20, lineHeight: 40 }]}>
        {o.text}
        <AyahNumberMark aya={aya} size={20} color={SECTION_COLORS.quran} />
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
  const [notes, setNotes] = useState(false);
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
    <View testID="talib-tafsir" style={[styles.card, { backgroundColor: c.mode === 'dark' ? K.calm.dark : K.calm.light, borderColor: c.mode === 'dark' ? K.calm.darkBorder : K.calm.lightBorder }]}>
      <View style={styles.row}>
        <Icon name="quran" size={16} color={SECTION_COLORS.quran} />
        <Text style={[styles.label, { color: SECTION_COLORS.quran }]}>{t.talib.tafsirTitle}</Text>
      </View>
      <Text testID="talib-tafsir-arabic" style={[styles.body, { color: c.ink, writingDirection: 'rtl' }, nastaliq(lang)]}>{entry.tafsir}</Text>
      {entry.notes ? (
        <Pressable testID="talib-notes" accessibilityRole="button" accessibilityState={{ expanded: notes }} onPress={() => setNotes(!notes)} style={styles.row}>
          <Text style={[styles.label, { color: SECTION_COLORS.quran, paddingVertical: 10 }]}>{t.talib.footnotes}</Text>
          <Icon name={notes ? 'up' : 'down'} size={16} color={SECTION_COLORS.quran} />
        </Pressable>
      ) : null}
      {entry.notes && notes ? <Text testID="talib-notes-text-arabic" style={[styles.body, { color: c.muted, writingDirection: 'rtl' }, nastaliq(lang, 15)]}>{entry.notes}</Text> : null}
      <Text testID="talib-tafsir-credit" style={[styles.credit, { color: c.muted }]}>{tafsirCredit(lessonBook(lang), t, lang).text}</Text>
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
              const tint = picked ? (o.g === g ? SECTION_COLORS.quran : K.answer.wrong) : c.line;
              return <VerseChoice key={o.g} testID={`talib-meaning-${i}`} o={o} picked={picked} tint={tint} disabled={right} onPress={() => setChoice(o.g)} />;
            })
          ) : (
            <Text style={[styles.body, { color: c.muted }]}>{t.talib.loading}</Text>
          )}
          {choice !== null ? (
            <Text testID="talib-check-result" style={[styles.label, { color: right ? SECTION_COLORS.quran : K.answer.wrong }]}>{right ? t.talib.checkRight : t.talib.checkWrong}</Text>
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
  const { t, f, tokens: c, lang } = useUi();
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
              {shown.includes(i) ? <Text testID="talib-tafsir-arabic" style={[styles.body, { color: c.muted, writingDirection: 'rtl' }, nastaliq(lang)]}>{q.tafsir}</Text> : <Text style={[styles.small, { color: c.muted }]}>{t.talib.recallMeaning}</Text>}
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
