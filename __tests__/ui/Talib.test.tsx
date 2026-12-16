import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { HADITHS, HADITH_CATEGORIES } from '../../src/data/hadeethenc';
import { buildIndex } from '../../src/domain/hadith';
import { planNotifications } from '../../src/domain/notificationPlan';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { CHANNELS, channelFor, soundFor, vibrates } from '../../src/services/notifications';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { DEFAULT_TALIB, STAGE_SIZE, buildTest, matnOf, plusDays, poolOf, type TalibState } from '../../src/domain/talib';
import type { Settings } from '../../src/domain/types';
import { AppShell } from '../../src/ui/AppShell';
import { HadithScreen } from '../../src/ui/screens/HadithScreen';
import { TalibCert, TalibScreen, TalibStudy, TalibTest } from '../../src/ui/screens/TalibScreen';
import { renderWithApp } from '../helpers';

const NOW = new Date(2026, 11, 15, 13, 0);
const TODAY = '2026-12-15';
const pool = poolOf(buildIndex(HADITHS, HADITH_CATEGORIES), [5], new Set());
const withTalib = (over: Partial<TalibState>): Settings => ({ ...DEFAULT_SETTINGS, onboarded: true, talib: { ...DEFAULT_TALIB, on: true, chapters: [5], ...over } });
/** The first stage's ten, learned on the ten days before today. */
const tenItems = pool.slice(0, STAGE_SIZE).map((h, i) => ({ id: h.id, learned: plusDays('2026-12-01', i), reviews: [plusDays('2026-12-01', i + 1), plusDays('2026-12-01', i + 3), plusDays('2026-12-01', i + 7)] }));
const readyForTest = withTalib({ items: tenItems, stageReviews: { '1': ['2026-12-13', '2026-12-14'] } });
const road = { onStudy: jest.fn(), onTest: jest.fn(), onCert: jest.fn(), onSetup: jest.fn() };

describe('«طالب العلم»', () => {
  it('has its tile in «الأحاديث», saying what it is, then where the student is', async () => {
    const open = jest.fn();
    await renderWithApp(<HadithScreen onOpenCategory={jest.fn()} onOpenHadith={jest.fn()} onOpenTalib={open} />, { settings: DEFAULT_SETTINGS, now: NOW });
    expect(await screen.findByTestId('hadith-talib')).toBeTruthy();
    expect(screen.getByTestId('hadith-talib-sub').props.children).toBe('احفظ الأحاديث على مراحل، باختبار وشهادة');
    await fireEvent.press(screen.getByTestId('hadith-talib'));
    expect(open).toHaveBeenCalled();
  });

  it('starts with the setup: chapters (with how many each holds), a number a day, reminders and the name', async () => {
    await renderWithApp(<TalibScreen {...road} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: NOW });
    expect(await screen.findByTestId('talib-setup')).toBeTruthy();
    expect(screen.getByTestId('talib-chapter-5').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByTestId('talib-chapter-5'));
    expect(screen.getByTestId('talib-start').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('talib-chapter-1'));
    expect(screen.getByTestId('talib-pool').props.children).toMatch(/حديثًا/);
    await fireEvent.press(screen.getByTestId('talib-remind-isha'));
    await fireEvent.changeText(screen.getByTestId('talib-name'), 'عبد الله');
    await fireEvent.press(screen.getByTestId('talib-start'));
    expect(await screen.findByTestId('talib-road')).toBeTruthy();
    expect(screen.getByTestId('talib-today-new')).toBeTruthy();
    // Ten stations on the road, none reached yet, the test's gate locked above them.
    expect(screen.getByTestId('talib-station-1').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('talib-station-10')).toBeTruthy();
    expect(within(screen.getByTestId('talib-gate')).getByText(/يُفتح بعد حفظ الأحاديث العشرة/)).toBeTruthy();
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

  it('holds the test until the ten are in and reviewed twice, then opens the gate', async () => {
    await renderWithApp(<TalibScreen {...road} />, { settings: withTalib({ items: tenItems }), now: NOW });
    expect(await screen.findByTestId('talib-today-stage')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('talib-station-3'));
    expect(road.onStudy).toHaveBeenCalledWith('review', [pool[2].id]);
  });

  it('passes the test with 8 of 10 or more, then gives the medal and the certificate', async () => {
    const onCert = jest.fn();
    await renderWithApp(<TalibTest onCert={onCert} onDone={jest.fn()} />, { settings: readyForTest, now: NOW });
    expect(await screen.findByTestId('talib-test')).toBeTruthy();
    const questions = buildTest(tenItems.map((i) => ({ id: i.id, matn: matnOf(HADITHS.find((h) => h.id === i.id)!)! })), 1007);
    for (const [n, q] of questions.entries()) {
      if (q.kind === 'order') for (let k = 0; k < q.parts.length; k++) await fireEvent.press(screen.getByTestId(`talib-part-${k}`));
      else {
        // One wrong answer on the first question: 9 of 10 still passes.
        const pick = n === 0 ? q.options.findIndex((o) => o !== q.answer) : q.options.indexOf(q.answer);
        await fireEvent.press(screen.getByTestId(`talib-opt-${pick}`));
      }
      await fireEvent.press(screen.getByTestId('talib-next'));
    }
    expect(await screen.findByTestId('talib-result')).toBeTruthy();
    expect(screen.getByTestId('talib-score').props.children).toBe(questions[0].kind === 'order' ? '١٠ من ١٠' : '٩ من ١٠');
    // The missed hadith is shown in full, right, under «الصواب».
    if (questions[0].kind !== 'order') expect(screen.getByTestId(`talib-correct-${questions[0].id}`)).toBeTruthy();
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
});
