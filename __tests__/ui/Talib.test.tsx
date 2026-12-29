import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { HADITHS, HADITH_CATEGORIES } from '../../src/data/hadeethenc';
import { buildIndex } from '../../src/domain/hadith';
import { planNotifications } from '../../src/domain/notificationPlan';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { CHANNELS, QUIZ_ACTION, channelFor, openTargetOf, quizCategory, reschedule, soundFor, toRequest, vibrates } from '../../src/services/notifications';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { DEFAULT_TALIB, STAGE_SIZE, deleteProgram, learnedEverywhere, matnOf, newProgram, plusDays, poolOf, quizOf, switchProgram, type TalibState } from '../../src/domain/talib';
import type { PrayerId, Settings } from '../../src/domain/types';
import { useApp } from '../../src/state/AppState';
import { AppShell } from '../../src/ui/AppShell';
import { buildExam, examPlan } from '../../src/domain/talibExam';
import { TalibCert, TalibQuiz, TalibReview, TalibScreen, TalibStudy, TalibTest } from '../../src/ui/screens/TalibScreen';
import { openTalibTarget } from '../../src/ui/routes';
import { renderWithApp } from '../helpers';

const NOW = new Date(2026, 11, 15, 13, 0);
const TODAY = '2026-12-15';
const pool = poolOf(buildIndex(HADITHS, HADITH_CATEGORIES), [5], new Set());
const withTalib = (over: Partial<TalibState>): Settings => ({ ...DEFAULT_SETTINGS, onboarded: true, talib: { ...DEFAULT_TALIB, on: true, guided: true, chapters: [5], ...over } });
/** The first stage's ten, learned on the ten days before today. */
const tenItems = pool.slice(0, STAGE_SIZE).map((h, i) => ({ id: h.id, learned: plusDays('2026-12-01', i), reviews: [plusDays('2026-12-01', i + 1), plusDays('2026-12-01', i + 3), plusDays('2026-12-01', i + 7)] }));
const readyForTest = withTalib({ items: tenItems, stageReviews: { '1': ['2026-12-13', '2026-12-14'] } });
const road = { onStudy: jest.fn(), onReview: jest.fn(), onCert: jest.fn(), onSetup: jest.fn() };

describe('«طالب العلم»', () => {
  it('lives on home under «البرامج», and opens on its guide with the virtue of seeking knowledge', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: NOW });
    expect(await screen.findByTestId('home-sec-programs')).toBeTruthy();
    expect(screen.getByTestId('hadith-talib-sub').props.children).toBe('تعلّم على مراحل: أحاديث تحفظها وآيات تفهمها، باختبار وشهادة');
    await fireEvent.press(screen.getByTestId('hadith-talib'));
    expect(await screen.findByTestId('talib-guide')).toBeTruthy();
    // Abu ad-Darda's hadith (hadeethenc 6267, حسن), up to «حتى الحيتان في الماء».
    expect(screen.getByTestId('talib-virtue-arabic').props.children).toMatch(/في الماء…»$/);
    expect(screen.getByTestId('talib-virtue-source-arabic').props.children).toMatch(/حسن/);
    for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByTestId('talib-guide-next'));
    expect(screen.getByTestId('talib-guide-next')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-guide-next'));
    expect(await screen.findByTestId('talib-setup')).toBeTruthy();
  });

  it('chooses by sources: chapter counts, «اخترت N», a sheet for a topic with sub-topics, the basket, then the settings', async () => {
    const idx = buildIndex(HADITHS, HADITH_CATEGORIES);
    const roots = idx.children.get(0) ?? [];
    const withKids = roots.find((r) => (idx.children.get(r.id) ?? []).filter((k) => poolOf(idx, [k.id], new Set()).length > 0).length >= 2)!;
    const kid = (idx.children.get(withKids.id) ?? []).find((k) => poolOf(idx, [k.id], new Set()).length > 0)!;
    const { services } = await renderWithApp(<TalibScreen {...road} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true, talib: { ...DEFAULT_TALIB, guided: true } }, now: NOW });
    expect(await screen.findByTestId('talib-setup')).toBeTruthy();
    // Nothing chosen yet: the basket is empty and its button waits.
    expect(screen.getByTestId('talib-next-settings').props.accessibilityState.disabled).toBe(true);
    // The four sources in the app's order.
    const order = ['quran', 'nawawi', 'riyadh', 'hadith'].map((k) => screen.getByTestId(`talib-source-${k}`));
    expect(order).toHaveLength(4);
    // A topic with sub-topics opens a sheet: all of it, or some.
    await fireEvent.press(screen.getByTestId(`talib-tile-hadith-${withKids.id}`));
    expect(await screen.findByTestId('talib-kids-all')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`talib-kid-${kid.id}`));
    await fireEvent.press(screen.getByTestId('talib-kids-done'));
    expect(screen.getByTestId(`talib-tile-hadith-${withKids.id}`).props.accessibilityState.checked).toBe('mixed');
    const n = poolOf(idx, [kid.id], new Set()).length;
    expect(screen.getByTestId('talib-source-hadith-picked')).toBeTruthy();
    expect(screen.getByTestId('talib-basket-count').props.children).toBeTruthy();
    // A juz of the Quran, with its verses counted.
    await fireEvent.press(screen.getByTestId('talib-source-quran-head'));
    // It opens on its suras (Mohamed, 26 Dec): one alone, then all of them.
    await fireEvent.press(screen.getByTestId('talib-tile-quran-30'));
    await fireEvent.press(await screen.findByTestId('talib-sura-78'));
    expect(screen.getByTestId('talib-tile-quran-30').props.accessibilityState.checked).toBe('mixed');
    expect(screen.getByTestId('talib-sura-79').props.accessibilityState.checked).toBe(false);
    await fireEvent.press(screen.getByTestId('talib-suras-all'));
    await fireEvent.press(screen.getByTestId('talib-suras-done'));
    expect(screen.getByTestId('talib-tile-quran-30').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByTestId('talib-next-settings'));
    expect(await screen.findByTestId('talib-setup-settings')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-remind-isha'));
    await fireEvent.press(screen.getByTestId('talib-quiz'));
    await fireEvent.changeText(screen.getByTestId('talib-name'), 'عبد الله');
    await fireEvent.press(screen.getByTestId('talib-start'));
    expect(await screen.findByTestId('talib-road')).toBeTruthy();
    const saved = ((services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings | undefined)?.talib;
    expect(saved).toBeDefined();
    expect(saved!.chapters).toEqual([kid.id]);
    expect(saved!.sources.quran).toEqual([30]);
    expect(saved!.quiz).toBe(true);
    expect(saved!.remind).toContain('isha');
    expect(n).toBeGreaterThan(0);
    // Ten stations on the road, none reached yet, the test's gate locked above them.
    expect(screen.getByTestId('talib-station-1').props.accessibilityState.disabled).toBe(true);
    expect(within(screen.getByTestId('talib-gate')).getByText(/يُفتح بعد حفظ الأحاديث العشرة/)).toBeTruthy();
    // The virtue of seeking knowledge on the programme's page too, and its guide again.
    expect(screen.getByTestId('talib-virtue')).toBeTruthy();
    expect(screen.getByTestId('talib-guide-open')).toBeTruthy();
  });

  it('teaches a verse: read it, understand its tafsir, then choose its meaning among three', async () => {
    const done = jest.fn();
    await renderWithApp(<TalibStudy mode="new" onDone={done} />, { settings: withTalib({ chapters: [], sources: { quran: [], suras: [1001], nawawi: [], riyadh: [] } }), now: NOW });
    expect(await screen.findByTestId('talib-verse')).toBeTruthy();
    expect(screen.getByTestId('talib-verse-arabic')).toBeTruthy();
    // Never justified: Android lays the number's box over its word in a stretched line (Mohamed, 26 Dec).
    expect(StyleSheet.flatten(screen.getByTestId('talib-verse-arabic').props.style).textAlign).not.toBe('justify');
    await fireEvent.press(screen.getByTestId('talib-verse-read'));
    expect(await screen.findByTestId('talib-tafsir')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-verse-understood'));
    await screen.findByTestId('talib-meaning-0');
    for (let k = 0; k < 3 && !screen.queryByTestId('talib-memorised'); k++) {
      await fireEvent.press(screen.getByTestId(`talib-meaning-${k}`));
      if (screen.queryByTestId('talib-reread-tafsir')) {
        expect(screen.getByTestId('talib-check-result').props.children).toBe('ليست هذه، اقرأ التفسير مرة أخرى');
        await fireEvent.press(screen.getByTestId('talib-reread-tafsir'));
        await fireEvent.press(screen.getByTestId('talib-verse-understood'));
        await screen.findByTestId('talib-meaning-0');
      }
    }
    expect(screen.getByTestId('talib-check-result').props.children).toBe('أحسنت، هذه الآيات التي يفسّرها');
  });

  it('memorises a hadith in three steps: read it three times, fill its words, recite it hidden', async () => {
    const done = jest.fn();
    const { services } = await renderWithApp(<TalibStudy mode="new" onDone={done} />, { settings: withTalib({}), now: NOW });
    expect(await screen.findByTestId('talib-study')).toBeTruthy();
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('talib-read'));
    expect(screen.getByTestId('talib-step-1').props.accessibilityState.selected).toBe(true);
    // A word in the wrong place is refused; then the right ones, in order.
    const chips = screen.getAllByTestId(/^talib-gap-\d+$/).map((n) => Number(String(n.props.testID).slice(10))).sort((a, b) => a - b);
    if (chips.length > 1) {
      await fireEvent.press(screen.getByTestId(`talib-gap-${chips[chips.length - 1]}`));
      expect(screen.getByText('ليست هذه، حاول مرة أخرى')).toBeTruthy();
    }
    for (const i of chips) await fireEvent.press(screen.getByTestId(`talib-gap-${i}`));
    expect(screen.getByTestId('talib-hidden-arabic')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-reveal'));
    await fireEvent.press(screen.getByTestId('talib-memorised'));
    expect(done).toHaveBeenCalled();
    const saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings | undefined;
    expect(saved?.talib.items.map((i) => i.id)).toEqual([pool[0].id]);
  });

  it('shows blanks as dots, lets a step be gone back to, and lets the student learn ahead', async () => {
    await renderWithApp(<TalibStudy mode="new" onDone={jest.fn()} />, { settings: withTalib({}), now: NOW });
    await screen.findByTestId('talib-study');
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('talib-read'));
    expect(within(screen.getByTestId('talib-text-arabic')).getAllByText(/……/).length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('talib-step-back'));
    expect(screen.getByTestId('talib-step-0').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('talib-read')).toBeTruthy();
  });

  it('offers «احفظ التالي الآن» once today\'s number is done', async () => {
    const onStudy = jest.fn();
    const items = [{ id: pool[0].id, learned: TODAY, reviews: [] }];
    await renderWithApp(<TalibScreen {...road} onStudy={onStudy} />, { settings: withTalib({ items }), now: NOW });
    await fireEvent.press(await screen.findByTestId('talib-ahead'));
    expect(onStudy).toHaveBeenCalledWith('new', [pool[1].id]);
  });

  it('opens the review, then the test, once the ten are in (Mohamed, 26 Dec: no days to wait)', async () => {
    await renderWithApp(<TalibScreen {...road} />, { settings: withTalib({ items: tenItems }), now: NOW });
    expect(await screen.findByTestId('talib-today-test')).toBeTruthy();
    // The practice's row gives way to the test itself.
    expect(screen.queryByTestId('talib-practice')).toBeNull();
    await fireEvent.press(screen.getByTestId('talib-test-start'));
    await fireEvent.press(screen.getByTestId('talib-gate'));
    expect(road.onReview).toHaveBeenCalledTimes(2);
    await fireEvent.press(screen.getByTestId('talib-station-3'));
    expect(road.onStudy).toHaveBeenCalledWith('review', [pool[2].id]);
  });

  it('asks fifteen, harder every five, passes with twelve or more, then gives the medal and the certificate', async () => {
    const onCert = jest.fn();
    await renderWithApp(<TalibTest onCert={onCert} onDone={jest.fn()} />, { settings: readyForTest, now: NOW });
    expect(await screen.findByTestId('talib-test')).toBeTruthy();
    const questions = buildExam(examPlan(tenItems.map((i) => i.id), [], 1007), new Map(tenItems.map((i) => [i.id, { id: i.id, matn: matnOf(HADITHS.find((h) => h.id === i.id)!)! }])), 1007);
    expect(questions).toHaveLength(15);
    for (const [n, q] of questions.entries()) {
      // «سهلة», «متوسطة», «صعبة»: the level it is at.
      const at = within(screen.getByTestId('talib-levels')).getAllByLabelText(/سهلة|متوسطة|صعبة/).findIndex((x) => x.props.accessibilityState.selected);
      expect(at).toBe(Math.floor(n / 5));
      if (q.kind === 'order') for (let k = 0; k < q.parts.length; k++) await fireEvent.press(screen.getByTestId(`talib-part-${k}`));
      else {
        // One wrong answer on the first question: 14 of 15 still passes.
        const pick = n === 0 ? q.options.findIndex((o) => o !== q.answer) : q.options.indexOf(q.answer);
        await fireEvent.press(screen.getByTestId(`talib-opt-${pick}`));
      }
      await fireEvent.press(screen.getByTestId('talib-next'));
    }
    expect(await screen.findByTestId('talib-result')).toBeTruthy();
    expect(screen.getByTestId('talib-score').props.children).toBe('١٤ من ١٥');
    // The missed hadith is shown in full, right, under «الصواب».
    expect(screen.getByTestId(`talib-correct-${questions[0].id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-show-cert'));
    expect(onCert).toHaveBeenCalledWith(1);
  });

  it('shows the certificate with the name and shares it as a picture', async () => {
    const s = withTalib({ ...readyForTest.talib, name: 'محمد', certs: [{ stage: 1, day: TODAY, score: 9, total: 10, no: 27 }] });
    await renderWithApp(<TalibCert stage={1} />, { settings: s, now: NOW });
    const cert = await screen.findByTestId('talib-certificate');
    expect(within(cert).getByText('محمد')).toBeTruthy();
    expect(within(cert).getByText('شهادة إتمام')).toBeTruthy();
    // Honest: it attests to the test only, and says it is no ijaza.
    expect(within(cert).getByTestId('cert-note').props.children).toBe('اختبار في التطبيق، وليست إجازةً ولا سندًا في رواية الحديث.');
    expect(screen.getByTestId('talib-share-hint')).toBeTruthy();
    // «طالبة»: the wording follows.
    await fireEvent.press(within(screen.getByTestId('talib-gender')).getByText('طالبة'));
    expect(within(screen.getByTestId('talib-certificate')).getByText('تشهد منصة سبيل المؤمنين بأن طالبة العلم')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-share'));
    await act(async () => undefined);
    expect(captureRef).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ format: 'png', width: 1080, height: 1350 }));
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///tmp/certificate.png', expect.objectContaining({ mimeType: 'image/png' }));
  });

  it('reminds once a day inside the app, on home, and the reminder opens today\'s hadith', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: withTalib({}), now: NOW });
    expect(await screen.findByTestId('talib-popup')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-popup-start'));
    expect(await screen.findByTestId('talib-study')).toBeTruthy();
    expect(screen.queryByTestId('talib-popup')).toBeNull();
  });

  describe('the widget\'s hadith (Mohamed, 29 Dec)', () => {
    const cardOf = async (settings: Settings) => {
      const seen: Settings[] = [];
      const Watch = () => {
        seen.push(useApp().settings);
        return <TalibScreen {...road} />;
      };
      await renderWithApp(<Watch />, { settings, now: NOW });
      return seen[seen.length - 1].talib.card;
    };
    it('is kept whole, with the next one for the days the app stays closed', async () => {
      const card = await cardOf(withTalib({}));
      expect(card).toMatchObject({ day: TODAY, done: false, now: { id: pool[0].id }, next: { id: pool[0].id } });
      expect(card!.now!.matn).toBe(matnOf(pool[0]));
    });
    it('stays the day\'s when learned, marked, and tomorrow\'s is ready', async () => {
      const card = await cardOf(withTalib({ items: [{ id: pool[0].id, learned: TODAY, reviews: [] }] }));
      expect(card).toMatchObject({ day: TODAY, done: true, now: { id: pool[0].id }, next: { id: pool[1].id } });
    });
  });

  it('plans its notifications forty minutes after the chosen prayers, with today\'s hadith', () => {
    const s = withTalib({ remind: ['asr', 'isha'], cue: { day: TODAY, text: 'يسروا ولا تعسروا' } });
    const plan = planNotifications(NOW, s, 2).filter((p) => p.kind === 'talib');
    expect(plan.map((p) => p.id)).toEqual(expect.arrayContaining([`${TODAY}:talib:asr`, `${TODAY}:talib:isha`, '2026-12-16:talib:asr']));
    expect(plan.find((p) => p.id === `${TODAY}:talib:asr`)!.body).toBe('قال رسول الله ﷺ: «يسروا ولا تعسروا»');
    expect(plan.find((p) => p.id === '2026-12-16:talib:asr')!.body).not.toContain('«');
    const times = computeDayTimes(NOW, s.location);
    expect(plan.find((p) => p.id === `${TODAY}:talib:asr`)!.at.getTime() - times.asr.getTime()).toBe(40 * 60_000);
    // Quiet: no sound, no vibration (it may come during the congregation).
    const p = plan[0];
    expect(soundFor(p, { ...s, vibration: { ...s.vibration, notifications: true } }, 'android')).toBe(false);
    expect(channelFor(p, s)).toBe(CHANNELS.talib);
    expect(vibrates(p, { ...s, vibration: { ...s.vibration, notifications: true } })).toBe(false);
    expect(planNotifications(NOW, { ...s, talib: { ...s.talib, on: false } }, 2).some((p) => p.kind === 'talib')).toBe(false);
  });

  it('sends no reminder today once the day\'s lesson is done, and none for a programme never started (Mohamed, 26 Dec)', () => {
    const kinds = (x: Settings) => planNotifications(NOW, x, 2).filter((p) => p.kind === 'talib').map((p) => p.id);
    const learned = withTalib({ remind: ['asr'], items: [{ id: pool[0].id, learned: TODAY, reviews: [] }] });
    expect(kinds(learned)).toEqual(['2026-12-16:talib:asr']);
    expect(kinds(withTalib({ remind: ['asr'], finished: true }))).toEqual([]);
    expect(kinds({ ...learned, talib: { ...DEFAULT_TALIB, id: 'k9', title: 'برنامج الأسرة' }, talibPrograms: [] })).toEqual([]);
  });

  it('opens the programme its reminder is about, not the one left unfinished at its sources (Mohamed, 26 Dec)', async () => {
    let tap: (target: string) => void = () => undefined;
    const opens = { subscribe: (cb: (t: string) => void) => ((tap = cb), () => undefined) };
    const running = withTalib({ popupDay: TODAY }).talib;
    const draft = { ...DEFAULT_TALIB, id: 'k9', title: 'برنامج الأسرة', guided: true };
    await renderWithApp(<AppShell azkarOpens={opens as never} onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: { ...withTalib({}), talib: draft, talibPrograms: [running] }, now: NOW });
    await screen.findByTestId('home-bell');
    await act(async () => tap('talib'));
    expect(await screen.findByTestId('talib-road')).toBeTruthy();
    expect(screen.queryByTestId('talib-setup')).toBeNull();
    // The unfinished one is still there to finish, in «برامجي», with nothing waiting on it.
    await act(async () => tap('talibquiz:1'));
    expect(screen.queryByTestId('talib-setup')).toBeNull();
  });

  it('rings the home bell while today\'s lesson waits, and its row opens the programme', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: withTalib({ popupDay: TODAY }), now: NOW });
    await fireEvent.press(await screen.findByTestId('home-bell'));
    const row = screen.getByTestId('home-bell-row-talib');
    expect(row.props.accessibilityLabel).toBe('لم تُكمل درس «طالب العلم» اليوم');
    expect(row.props.accessibilityHint).toBe('أكمله');
    await fireEvent.press(row);
    // «برامجي» first (Mohamed, 16 Dec), the programme marked as waiting.
    expect(await screen.findByTestId('talib-programs')).toBeTruthy();
    expect(screen.getByTestId('talib-program-main-due')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-program-main'));
    expect(await screen.findByTestId('talib-road')).toBeTruthy();
  });

  it('makes the day\'s notification question from a learned hadith: a blank as dots and three short words', () => {
    const learned = pool.slice(0, 5).map((h) => ({ id: h.id, matn: matnOf(h)! }));
    const q = quizOf(learned, TODAY, 20261215)!;
    expect(q.text).toContain('……');
    expect(q.options).toHaveLength(3);
    expect(new Set(q.options).size).toBe(3);
    expect(q.options).toContain(q.answer);
    expect(q.options.every((o) => o.length <= 14)).toBe(true);
    // The answer is the word the blank hides.
    const full = learned.find((h) => h.id === q.id)!.matn;
    expect(full.replace(/[«»]/g, '')).toContain(q.text.replace(/^… |…$| …$/g, '').replace('……', q.answer).split(' ').slice(0, 3).join(' '));
    expect(quizOf([], TODAY, 1)).toBeNull();
  });

  it('sends the question after the last chosen prayer, with its answers as buttons that open the app on the result', async () => {
    const learned = pool.slice(0, 5).map((h) => ({ id: h.id, matn: matnOf(h)! }));
    const quizCue = quizOf(learned, TODAY, 7)!;
    const s = withTalib({ remind: ['asr', 'isha'], quiz: true, quizCue });
    const plan = planNotifications(NOW, s, 2);
    const q = plan.filter((p) => p.kind === 'talib-quiz');
    expect(q.map((p) => p.id)).toEqual([`${TODAY}:talibquiz`]);
    const times = computeDayTimes(NOW, s.location);
    expect(q[0].at.getTime() - times.isha.getTime()).toBe(70 * 60_000);
    expect(q[0].body).toBe(`«${quizCue.text}»`);
    expect(channelFor(q[0], s)).toBe(CHANNELS.talib);
    expect(soundFor(q[0], s, 'android')).toBe(false);
    const req = toRequest(q[0], s, 'android');
    expect(req.content.categoryIdentifier).toBe(quizCategory(q[0]));
    expect(quizCategory(q[0])).not.toMatch(/[:-]/);
    // Off, or another day: no question.
    expect(planNotifications(NOW, { ...s, talib: { ...s.talib, quiz: false } }, 2).some((p) => p.kind === 'talib-quiz')).toBe(false);
    expect(planNotifications(NOW, { ...s, talib: { ...s.talib, quizCue: { ...quizCue, day: '2026-12-14' } } }, 2).some((p) => p.kind === 'talib-quiz')).toBe(false);
    // The buttons are registered before the notification.
    const api = {
      setNotificationHandler: jest.fn(),
      setNotificationChannelAsync: jest.fn(),
      getPermissionsAsync: jest.fn(),
      requestPermissionsAsync: jest.fn(),
      getAllScheduledNotificationsAsync: jest.fn(async () => []), cancelScheduledNotificationAsync: jest.fn(),
      scheduleNotificationAsync: jest.fn(async () => 'id'),
      setNotificationCategoryAsync: jest.fn(async () => ({}) as never),
    };
    await reschedule(s, NOW, api as never, 'ios');
    expect(api.setNotificationCategoryAsync).toHaveBeenCalledWith(quizCategory(q[0]), quizCue.options.map((o, i) => ({ identifier: QUIZ_ACTION(i), buttonTitle: o, options: { opensAppToForeground: true } })));
    // A button opens the result; the notification itself opens the question.
    expect(openTargetOf({ kind: 'talib-quiz' }, 'talibopt2')).toBe('talibquiz:2');
    expect(openTargetOf({ kind: 'talib-quiz' }, 'expo.modules.notifications.actions.DEFAULT')).toBe('talibquiz:-1');
  });

  it('asks only about what the programme itself learned, never another\'s (Mohamed, 26 Dec)', async () => {
    const theirs = pool.slice(0, 5).map((h) => ({ id: h.id, learned: '2026-12-10', reviews: [] }));
    const s = { ...withTalib({ quiz: true, popupDay: TODAY, title: 'حفظ الأربعين' }), talibPrograms: [{ ...DEFAULT_TALIB, id: 'k1', on: true, chapters: [5], items: theirs }] };
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: s, now: NOW });
    await fireEvent.press(await screen.findByTestId('home-bell'));
    await fireEvent.press(screen.getByTestId('home-bell-row-talib'));
    await fireEvent.press(await screen.findByTestId('talib-program-main'));
    expect(await screen.findByTestId('talib-road')).toBeTruthy();
    const saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.talib.id).toBe('main');
    expect(saved.talib.quizCue).toBeNull();
  });

  it('opens the question on the answer pressed, right or wrong, with the hadith in full', async () => {
    const learned = pool.slice(0, 5).map((h) => ({ id: h.id, matn: matnOf(h)! }));
    const quizCue = quizOf(learned, TODAY, 7)!;
    const wrong = quizCue.options.findIndex((o) => o !== quizCue.answer);
    await renderWithApp(<TalibQuiz pick={wrong} onRoad={jest.fn()} />, { settings: withTalib({ quiz: true, quizCue, items: learned.map((h) => ({ id: h.id, learned: '2026-12-10', reviews: [] })) }), now: NOW });
    expect(await screen.findByTestId('talib-quiz-result')).toBeTruthy();
    expect(within(screen.getByTestId('talib-quiz-result')).getByText('الإجابة الصحيحة')).toBeTruthy();
    expect(screen.getByTestId('talib-text-arabic')).toBeTruthy();
  });

  it('keeps several programmes by name: «برامجي», a new one with its name, and none repeats another\'s lessons', async () => {
    const first = withTalib({ items: pool.slice(0, 3).map((h, i) => ({ id: h.id, learned: plusDays('2026-12-10', i), reviews: [] })), popupDay: TODAY });
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: first, now: NOW });
    await fireEvent.press(await screen.findByTestId('hadith-talib'));
    expect(await screen.findByTestId('talib-programs')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-program-new'));
    expect(screen.getByTestId('talib-program-create').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('talib-program-name'), 'برنامج الأسرة');
    await fireEvent.press(screen.getByTestId('talib-program-create'));
    // Straight to choosing (the guide was seen), with the name kept.
    expect(await screen.findByTestId('talib-setup')).toBeTruthy();
    let saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.talib.title).toBe('برنامج الأسرة');
    expect(saved.talib.items).toEqual([]);
    expect(saved.talibPrograms.map((p) => p.id)).toEqual(['main']);
    // Choosing the same chapter: what «طالب العلم» learned is not offered again.
    await fireEvent.press(screen.getByTestId('talib-tile-hadith-5'));
    if (screen.queryByTestId('talib-kids-all')) {
      await fireEvent.press(screen.getByTestId('talib-kids-all'));
      await fireEvent.press(screen.getByTestId('talib-kids-done'));
    }
    await fireEvent.press(screen.getByTestId('talib-next-settings'));
    await fireEvent.press(screen.getByTestId('talib-start'));
    expect(await screen.findByTestId('talib-road')).toBeTruthy();
    saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.talib.on).toBe(true);
    // Both in the list; opening the first brings it back with its lessons.
    await fireEvent.press(screen.getByTestId('top-back'));
    expect(await screen.findByTestId('talib-programs')).toBeTruthy();
    expect(screen.getByTestId('talib-program-main')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-program-main'));
    expect(await screen.findByTestId('talib-road')).toBeTruthy();
    saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.talib.id).toBe('main');
    expect(saved.talib.items).toHaveLength(3);
    expect(saved.talibPrograms.map((p) => p.title)).toEqual(['برنامج الأسرة']);
  });

  it('never offers in a new programme what another learned, and gives each programme a reminder of its own that opens it (Mohamed, 26 Dec)', () => {
    const a = { ...DEFAULT_TALIB, on: true, chapters: [5], remind: ['asr'] as PrayerId[], items: pool.slice(0, 2).map((h) => ({ id: h.id, learned: '2026-12-10', reviews: [] })) };
    const b = { ...DEFAULT_TALIB, id: 'k1', title: 'برنامج الأسرة', on: true, chapters: [5], remind: ['asr', 'isha'] as PrayerId[] };
    expect([...learnedEverywhere(b, [a])]).toEqual(a.items.map((i) => i.id));
    const s = { ...withTalib({}), talib: b, talibPrograms: [a] };
    const plan = planNotifications(NOW, s, 1).filter((p) => p.kind === 'talib');
    expect(plan.map((p) => [p.id, p.programme])).toEqual([[`${TODAY}:talib:asr`, 'main'], [`${TODAY}:talib:asr:k1`, 'k1'], [`${TODAY}:talib:isha:k1`, 'k1']]);
    expect(plan.every((p) => !p.body.includes('برنامج الأسرة') && !p.body.includes('طالب العلم'))).toBe(true);
    expect(plan[1].title).toBe('برنامج الأسرة: درس اليوم');
    // The phone carries which programme it is about, and the tap opens that one with both waiting.
    const data = toRequest(plan[1], s, 'android').content.data;
    expect(openTargetOf(data)).toBe('talib:k1');
    expect(openTalibTarget('talib:k1', s, TODAY)).toMatchObject({ id: 'k1', route: { name: 'talib' } });
    expect(openTalibTarget('talib:main', s, TODAY)).toMatchObject({ id: 'main', route: { name: 'talib' } });
    expect(openTargetOf({ kind: 'talib-quiz', programme: 'k1' }, 'talibopt1')).toBe('talibquiz:1:k1');
    expect(openTalibTarget('talibquiz:1:k1', s, TODAY)).toMatchObject({ id: 'k1', route: { name: 'talibQuiz', pick: 1 } });
    // Four programmes take no place from the adhan: only the first counts under the cap.
    const many = { ...s, talibPrograms: [a, ...['k2', 'k3'].map((id) => ({ ...b, id }))] };
    const adhans = (x: Settings) => planNotifications(NOW, x).filter((p) => p.kind === 'adhan').length;
    expect(adhans(many)).toBe(adhans({ ...s, talib: { ...a, remind: ['asr', 'isha'] as PrayerId[] }, talibPrograms: [] }));
    // Opening one sends the other back to the list; deleting opens the next.
    const sw = switchProgram(b, [a], 'main');
    expect(sw.talib.id).toBe('main');
    expect(sw.talibPrograms.map((p) => p.id)).toEqual(['k1']);
    expect(deleteProgram(b, [a]).talib.id).toBe('main');
    expect(newProgram(DEFAULT_TALIB, [], 'x', 1000).talibPrograms).toEqual([]);
  });
});

describe('the gold coin into the basket (Mohamed, 16 Dec)', () => {
  const { coinFlight } = require('../../src/ui/screens/TalibChooser');
  it('lands on the middle of the basket drawing', () => {
    const r = coinFlight([0, 80, 400], [200, 300, 180, 120], [330, 760, 46, 46]);
    expect(r.x + r.dx + 28).toBe(353);
    expect(r.y + r.dy + 28).toBe(783 - 80);
  });
  it('never starts or ends past the screen edges', () => {
    const r = coinFlight([0, 0, 360], [330, 100, 60, 60], [-20, 700, 46, 46]);
    expect(r.x).toBeLessThanOrEqual(360 - 56 - 4);
    expect(r.x + r.dx).toBeGreaterThanOrEqual(4);
  });
});

describe('«طالب العلم» from Mohamed\'s phone, 16 Dec (afternoon)', () => {
  const shell = <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;

  // The first of the sliding cards on home (Mohamed, 16 Dec: no longer a button beside dark mode).
  const openTalibCard = async () => {
    fireEvent(await screen.findByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 128 } } });
    await fireEvent.press(await screen.findByTestId('home-card-talib'));
  };

  it('opens «برامجي» from the first sliding card on home, its picture the elder and the boy', async () => {
    await renderWithApp(shell, { settings: withTalib({ popupDay: TODAY }), now: NOW });
    fireEvent(await screen.findByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 128 } } });
    const card = await screen.findByTestId('home-card-talib');
    expect(within(card).getByTestId('talib-mark')).toBeTruthy();
    expect(screen.queryByTestId('home-talib-quick')).toBeNull();
    await fireEvent.press(card);
    expect(await screen.findByTestId('talib-programs')).toBeTruthy();
  });

  it('keeps the programme\'s settings button at the top, never on a row of its own', async () => {
    await renderWithApp(shell, { settings: withTalib({ popupDay: TODAY }), now: NOW });
    await openTalibCard();
    await fireEvent.press(await screen.findByTestId('talib-program-main'));
    expect(await screen.findByTestId('talib-settings')).toBeTruthy();
    expect(screen.queryByTestId('top-extra-row')).toBeNull();
  });

  it('renames a programme from its card', async () => {
    const { services } = await renderWithApp(shell, { settings: { ...withTalib({ popupDay: TODAY, title: 'الأول' }), talibPrograms: [{ ...DEFAULT_TALIB, id: 'x1', title: 'برنامج الأسرة' }] }, now: NOW });
    await openTalibCard();
    await fireEvent.press(await screen.findByTestId('talib-program-x1-rename'));
    expect(screen.getByTestId('talib-program-name').props.value).toBe('برنامج الأسرة');
    await fireEvent.changeText(screen.getByTestId('talib-program-name'), '  ');
    expect(screen.getByTestId('talib-program-save-name').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('talib-program-name'), 'حفظ الأبناء');
    await fireEvent.press(screen.getByTestId('talib-program-save-name'));
    const saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.talibPrograms.find((p) => p.id === 'x1')!.title).toBe('حفظ الأبناء');
    expect(saved.talib.title).toBe('الأول');
    // Still on the list, which shows the new name.
    expect(screen.getByTestId('talib-programs')).toBeTruthy();
    expect(within(screen.getByTestId('talib-program-x1')).getByText('حفظ الأبناء')).toBeTruthy();
  });

  it('ends a programme from «إنهاء البرنامج» beside «تعديل», after a confirm (Mohamed, 21 Dec)', async () => {
    const { services } = await renderWithApp(shell, { settings: { ...withTalib({ popupDay: TODAY, title: 'الأول' }), talibPrograms: [{ ...DEFAULT_TALIB, id: 'x1', title: 'برنامج الأسرة' }] }, now: NOW });
    await openTalibCard();
    expect(within(screen.getByTestId('talib-program-x1-end')).getByText('إنهاء البرنامج')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-program-x1-end'));
    expect(screen.getByTestId('talib-program-ending')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-program-end-no'));
    expect(screen.queryByTestId('talib-program-ending')).toBeNull();
    await fireEvent.press(screen.getByTestId('talib-program-x1-end'));
    await fireEvent.press(screen.getByTestId('talib-program-end-yes'));
    const saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.talibPrograms.some((p) => p.id === 'x1')).toBe(false);
    expect(saved.talib.title).toBe('الأول');
    // Not lost: it waits in «المهملات», whole, with when it was ended.
    expect(saved.talibTrash).toHaveLength(1);
    expect(saved.talibTrash[0].program.title).toBe('برنامج الأسرة');
    expect(saved.talibTrash[0].endedAt).toBe(NOW.getTime());
    await fireEvent.press(screen.getByTestId('talib-trash'));
    expect(within(screen.getByTestId('talib-trash-0')).getByText('برنامج الأسرة')).toBeTruthy();
    expect(within(screen.getByTestId('talib-trash-0')).getByText('أُنهي في ١٥ ديسمبر ٢٠٢٦ م')).toBeTruthy();
  });

  it('has no bin inside a programme: it is at the top of «برامجي», beside the dark-mode button (Mohamed, 21 Dec)', async () => {
    await renderWithApp(shell, { settings: { ...withTalib({ popupDay: TODAY, title: 'الأول' }), talibPrograms: [{ ...DEFAULT_TALIB, id: 'x1', on: true, title: 'برنامج الأسرة' }] }, now: NOW });
    await openTalibCard();
    expect(await screen.findByTestId('talib-trash')).toBeTruthy();
    expect(screen.getByTestId('toggle-dark')).toBeTruthy();
    await fireEvent.press(await screen.findByTestId('talib-program-main'));
    expect(await screen.findByTestId('talib-settings')).toBeTruthy();
    expect(screen.queryByTestId('talib-end')).toBeNull();
    expect(screen.queryByTestId('talib-trash')).toBeNull();
  });

  it('«المهملات» says so when nothing is there', async () => {
    await renderWithApp(shell, { settings: withTalib({ popupDay: TODAY }), now: NOW });
    await openTalibCard();
    await fireEvent.press(await screen.findByTestId('talib-trash'));
    expect(screen.getByTestId('talib-trash-sheet')).toBeTruthy();
    expect(screen.getByTestId('talib-trash-empty')).toBeTruthy();
    expect(screen.getByText('لا شيء في المهملات. البرامج التي تنهيها تظهر هنا، ويمكنك استعادتها.')).toBeTruthy();
  });

  it('«استعادة» brings an ended programme back into «برامجي» as it was', async () => {
    const ended = { ...DEFAULT_TALIB, id: 'x1', on: true, title: 'حفظ الأبناء', items: tenItems.slice(0, 7) };
    const { services } = await renderWithApp(shell, { settings: { ...withTalib({ popupDay: TODAY, title: 'الأول' }), talibTrash: [{ program: ended, endedAt: NOW.getTime() - 86_400_000 }] }, now: NOW });
    await openTalibCard();
    expect(screen.queryByTestId('talib-program-x1')).toBeNull();
    await fireEvent.press(await screen.findByTestId('talib-trash'));
    expect(within(screen.getByTestId('talib-trash-0')).getByText('حفظ الأبناء')).toBeTruthy();
    expect(within(screen.getByTestId('talib-trash-0')).getByText('أُنهي في ١٤ ديسمبر ٢٠٢٦ م')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-trash-0-restore'));
    const saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.talibTrash).toEqual([]);
    expect(saved.talibPrograms.find((p) => p.id === 'x1')?.items).toHaveLength(7);
    expect(saved.talib.title).toBe('الأول');
    expect(screen.getByTestId('talib-trash-empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-trash-sheet-backdrop'));
    expect(await screen.findByTestId('talib-program-x1')).toBeTruthy();
  });

  it('opens «برامجي» (and its bin) from home even after every programme was ended', async () => {
    await renderWithApp(shell, { settings: { ...DEFAULT_SETTINGS, onboarded: true, talibTrash: [{ program: { ...DEFAULT_TALIB, on: true, title: 'الأول' }, endedAt: NOW.getTime() }] }, now: NOW });
    await openTalibCard();
    expect(await screen.findByTestId('talib-programs')).toBeTruthy();
    expect(screen.getByTestId('talib-trash')).toBeTruthy();
  });

  it('hides every verse and hadith in the review, and a tap shows one or hides it again (Mohamed, 26 Dec)', async () => {
    const onTest = jest.fn();
    await renderWithApp(<TalibReview onTest={onTest} />, { settings: withTalib({ items: tenItems }), now: NOW });
    expect((await screen.findByTestId('talib-review-tip')).props.children).toBe('اضغط على الآية أو الحديث لتُظهره أو تُخفيه، وسمّعه غيبًا');
    expect(screen.getAllByTestId('talib-hidden-arabic', { includeHiddenElements: true })).toHaveLength(10);
    const first = () => screen.getByTestId(`talib-review-${tenItems[0].id}`);
    await fireEvent.press(first());
    expect(within(first()).getByTestId('talib-text-arabic')).toBeTruthy();
    expect(first().props.accessibilityState.expanded).toBe(true);
    await fireEvent.press(first());
    expect(within(first()).queryByTestId('talib-text-arabic')).toBeNull();
    // Nothing has to be opened first: the test's button is always there.
    await fireEvent.press(screen.getByTestId('talib-review-test'));
    expect(onTest).toHaveBeenCalled();
  });

  it('reviews the stages before too, and asks twenty from the second stage', async () => {
    const twenty = pool.slice(0, 20).map((h, i) => ({ id: h.id, learned: plusDays('2026-11-10', i), reviews: [] }));
    const s = withTalib({ items: twenty, certs: [{ stage: 1, day: '2026-12-01', score: 14, total: 15, no: 1 }] });
    const r1 = await renderWithApp(<TalibReview onTest={jest.fn()} />, { settings: s, now: NOW });
    expect(await screen.findByText('من المراحل السابقة')).toBeTruthy();
    expect(screen.getAllByTestId(/^talib-review-\d+$/).map((x) => x.props.testID)).toEqual([...twenty.slice(10), ...twenty.slice(0, 10)].map((i) => `talib-review-${i.id}`));
    await act(async () => { await r1.unmount(); });
    await renderWithApp(<TalibTest onCert={jest.fn()} onDone={jest.fn()} />, { settings: s, now: NOW });
    expect(await screen.findByText('السؤال ١ من ٢٠')).toBeTruthy();
  });

  it('lets what is learned so far be reviewed and tried before the stage ends, with no certificate', async () => {
    const few = tenItems.slice(0, 4);
    const r1 = await renderWithApp(<TalibScreen {...road} />, { settings: withTalib({ items: tenItems.slice(0, 3) }), now: NOW });
    await screen.findByTestId('talib-road');
    expect(screen.queryByTestId('talib-practice')).toBeNull();
    await act(async () => { await r1.unmount(); });
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: withTalib({ items: few, popupDay: TODAY }), now: NOW });
    await fireEvent.press(await screen.findByTestId('hadith-talib'));
    await fireEvent.press(await screen.findByTestId('talib-program-main'));
    await fireEvent.press(await screen.findByTestId('talib-practice'));
    await fireEvent.press(await screen.findByTestId('talib-review-test'));
    expect(await screen.findByText('السؤال ١ من ٨')).toBeTruthy();
    for (let n = 0; n < 8; n++) {
      for (let k = 0; k < 6; k++) if (screen.queryByTestId(`talib-part-${k}`)) await fireEvent.press(screen.getByTestId(`talib-part-${k}`));
      if (screen.queryByTestId('talib-opt-0')) await fireEvent.press(screen.getByTestId('talib-opt-0'));
      await fireEvent.press(screen.getByTestId('talib-next'));
    }
    expect(await screen.findByTestId('talib-free-result')).toBeTruthy();
    const saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.talib.certs).toEqual([]);
    expect(saved.talib.attempts).toEqual([]);
    // Back from it is the programme.
    await fireEvent.press(screen.getByTestId('talib-back-road'));
    expect(await screen.findByTestId('talib-road')).toBeTruthy();
  });

  it('shows the real certificate locked at the road\'s end, with nothing to share or save', async () => {
    await renderWithApp(<TalibScreen {...road} />, { settings: withTalib({ items: tenItems.slice(0, 4) }), now: NOW });
    await fireEvent.press(await screen.findByTestId('talib-gate'));
    expect(await screen.findByTestId('talib-cert-peek')).toBeTruthy();
    expect(screen.getByTestId('talib-cert-lock', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('talib-share')).toBeNull();
    expect(screen.queryByTestId('talib-cert-name')).toBeNull();
    await fireEvent.press(screen.getByTestId('talib-cert-peek-close'));
    expect(screen.queryByTestId('talib-cert-peek')).toBeNull();
  });

  it('opens the test from the road\'s end once it is open', async () => {
    road.onReview.mockClear();
    await renderWithApp(<TalibScreen {...road} />, { settings: readyForTest, now: NOW });
    await fireEvent.press(await screen.findByTestId('talib-gate'));
    expect(road.onReview).toHaveBeenCalled();
    expect(screen.queryByTestId('talib-cert-peek')).toBeNull();
  });
});
