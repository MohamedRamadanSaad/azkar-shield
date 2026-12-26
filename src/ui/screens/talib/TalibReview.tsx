/**
 * طالب العلم: the review before the test (Mohamed, 26 Dec): every verse and hadith learned, hidden; a tap
 * shows one or hides it again, to be recited from memory; and the test's button under them. The stage's
 * own lessons first, then those of the stages before it, as the test asks about both.
 */
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { examItems } from '../../../domain/talibExam';
import { SECTION_COLORS } from '../../components/ColorTile';
import { Icon } from '../../components/Icon';
import { nastaliq } from '../../theme';
import { useLessons, useTalib, type TalibEntry } from '../../talibData';
import { useUi } from '../../useUi';
import { TALIB_COLORS as K } from './palette';
import { HadithWords, VerseBlock, styles } from './shared';

export function TalibReview({ onTest }: { onTest: () => void }) {
  const { t, f, tokens: c, lang } = useUi();
  const v = useTalib();
  const { current, earlier } = examItems(v.s, v.today);
  const now = useLessons(current);
  const before = useLessons(earlier);
  const [shown, setShown] = useState<ReadonlySet<number>>(new Set());
  const toggle = (id: number) => setShown((x) => new Set(x.has(id) ? [...x].filter((y) => y !== id) : [...x, id]));
  const card = (q: TalibEntry, i: number, n: number) => {
    const open = shown.has(q.id);
    const verse = q.kind === 'quran';
    return (
      <Pressable
        key={q.id}
        testID={`talib-review-${q.id}`}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${t.talib.lessonOf(f.num(i + 1), f.num(n))}${verse ? `${t.common.comma}${q.lead}` : ''}`}
        onPress={() => toggle(q.id)}
        style={[styles.card, { backgroundColor: c.card, borderColor: open ? c.accent : c.line }]}
      >
        <View style={styles.row}>
          <Text testID="talib-review-lead-arabic" style={[styles.small, styles.grow, { color: verse ? (c.mode === 'dark' ? K.verseDark : SECTION_COLORS.quran) : c.muted }]}>{q.lead}</Text>
          <Text style={[styles.small, { color: c.accent }]}>{open ? t.talib.hideIt : t.talib.showIt}</Text>
          <Icon name={open ? 'up' : 'down'} size={16} color={c.accent} />
        </View>
        {!open ? (
          <HadithWords matn={q.matn} hidden />
        ) : verse ? (
          <>
            <VerseBlock entry={q} size={22} />
            <Text testID="talib-tafsir-arabic" style={[styles.body, { color: c.muted, writingDirection: 'rtl' }, nastaliq(lang)]}>{q.tafsir}</Text>
          </>
        ) : (
          <HadithWords matn={q.matn} />
        )}
      </Pressable>
    );
  };
  return (
    <View style={styles.fill}>
      <ScrollView testID="talib-review-page" contentContainerStyle={styles.page}>
        <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.reviewOf(t.talib.stage(v.stage))}</Text>
        <View style={[styles.card, { backgroundColor: c.accentSoft, borderColor: c.accentSoft }]}>
          <Text testID="talib-review-tip" style={[styles.label, { color: c.accent }]}>{t.talib.reviewTip}</Text>
        </View>
        {now.map((q, i) => card(q, i, now.length))}
        {before.length ? <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.beforeStage}</Text> : null}
        {before.map((q, i) => card(q, i, before.length))}
      </ScrollView>
      {/* Always in sight, however long the list. */}
      <View style={[styles.foot, { backgroundColor: c.card, borderTopColor: c.line }]}>
        <Pressable testID="talib-review-test" accessibilityRole="button" onPress={onTest} style={[styles.btn, { backgroundColor: c.accent }]}>
          <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.testStart}</Text>
        </Pressable>
      </View>
    </View>
  );
}
