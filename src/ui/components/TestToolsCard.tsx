/**
 * «أدوات التجربة» at the end of Settings, on test builds only (Mohamed, 16 Dec): the «طالب العلم»
 * reminder and the question with its three buttons, and (17 Dec) the vibration until the azkar are
 * opened, 15 seconds after the button, to check them on the lock screen. The store version never shows them (useTestBuild).
 */
import { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NAWAWI } from '../../data/nawawi';
import { quizOf } from '../../domain/talib';
import { kindOf } from '../../domain/talibSources';
import { DECOR_TEXT } from '../../i18n/decor';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { adhanStory } from '../../domain/adhanStory';
import { decor } from '../../services/decor';
import { testAzkarNudge, testTalibQuiz, testTalibReminder } from '../../services/testTools';
import { useApp } from '../../state/AppState';
import { opening, useTalib, type TalibEntry } from '../talibData';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export interface TestToolsDeps {
  readonly reminder: typeof testTalibReminder;
  readonly quiz: typeof testTalibQuiz;
  readonly nudge: (settings: Parameters<typeof testAzkarNudge>[0]) => Promise<unknown>;
}

const DEPS: TestToolsDeps = { reminder: testTalibReminder, quiz: testTalibQuiz, nudge: (settings) => testAzkarNudge(settings) };

export function TestToolsCard({ deps = DEPS }: { deps?: TestToolsDeps }) {
  const { t, f, tokens: c } = useUi();
  const { settings } = useApp();
  const v = useTalib();
  const s = t.settings.testTools;
  const [note, setNote] = useState<string | null>(null);
  const { trial } = useSyncExternalStore(decor.subscribe, decor.get);

  // What is learned in this programme (sayings only), or the first of the Forty when nothing is yet.
  const sayings = (): TalibEntry[] => {
    const learned = v.s.items.map((i) => i.id).filter((id) => kindOf(id) !== 'quran');
    const ids = learned.length ? learned : NAWAWI.slice(0, 8).map((n) => n.id);
    return ids.map((id) => v.byId(id)).filter((x): x is TalibEntry => !!x && !!x.matn);
  };

  const remind = () => {
    const first = sayings()[0];
    deps.reminder(settings, first ? opening(first.matn, 700) : null).then(() => setNote(s.sent)).catch(() => undefined);
  };
  const ask = () => {
    const today = v.today;
    const q = v.s.quizCue?.day === today ? v.s.quizCue : quizOf(sayings().map((x) => ({ id: x.id, matn: x.matn })), today, Date.now() % 100_000);
    if (!q) {
      setNote(s.none);
      return;
    }
    // The answer screen reads the day's question from the programme.
    v.update((x) => ({ ...x, quizCue: q }));
    deps.quiz(settings, q).then(() => setNote(s.sent)).catch(() => undefined);
  };

  const vibrate = () => {
    deps.nudge(settings).then(() => setNote(s.nudgeSent)).catch(() => undefined);
  };

  const adhan = prayerVibration.lastAdhan();

  return (
    <View testID="test-tools" style={[styles.card, { borderColor: '#C4B5FD', backgroundColor: c.mode === 'dark' ? '#1E1B2E' : '#F5F3FF' }]}>
      <Text style={[styles.title, { color: c.ink }]}>{s.title}</Text>
      <Text style={[styles.hint, { color: c.muted }]}>{s.hint}</Text>
      <Pressable testID="test-talib-reminder" accessibilityRole="button" onPress={remind} style={[styles.btn, { borderColor: c.accent }]}>
        <Text style={[styles.btnText, { color: c.accent }]}>{s.talib}</Text>
      </Pressable>
      <Pressable testID="test-talib-quiz" accessibilityRole="button" onPress={ask} style={[styles.btn, { borderColor: c.accent }]}>
        <Text style={[styles.btnText, { color: c.accent }]}>{s.quiz}</Text>
      </Pressable>
      <Pressable testID="test-azkar-nudge" accessibilityRole="button" onPress={vibrate} style={[styles.btn, { borderColor: c.accent }]}>
        <Text style={[styles.btnText, { color: c.accent }]}>{s.nudge}</Text>
      </Pressable>
      {/* The decoration of Ramadan before its days (1 Jan): with its celebration, until it is hidden or the app is closed. */}
      <Pressable testID="test-decor" accessibilityRole="button" onPress={() => decor.trial(!trial)} style={[styles.btn, { borderColor: c.accent }]}>
        <Text style={[styles.btnText, { color: c.accent }]}>{trial ? DECOR_TEXT[settings.language].trialOff : DECOR_TEXT[settings.language].trialOn}</Text>
      </Pressable>
      {/* How the last adhan came on this phone (2 Jan: one that was not heard had left nothing to look at). */}
      <Text testID="test-last-adhan" style={[styles.hint, { color: c.ink }]}>{adhanStory(adhan, f)}</Text>
      {note ? (
        <Text testID="test-tools-note" style={[styles.hint, { color: c.ink }]}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', padding: 12, gap: 8, marginBottom: 12 },
  title: { fontFamily: FONTS.bold, fontSize: 14 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19 },
  btn: { minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 12, justifyContent: 'center' },
  btnText: { fontFamily: FONTS.bold, fontSize: 13.5, textAlign: 'center' },
});
