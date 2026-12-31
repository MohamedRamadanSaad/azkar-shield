/**
 * 20 Dec (Mohamed): the azkar open with «الحمد لله وحده، والصلاة والسلام على من لا نبي بعده»
 * (the line حصن المسلم opens its morning and evening chapter with). It is read first but stored
 * last in AZKAR, so the indices of everything saved before it stay the same. It is not a narrated
 * dhikr (Islamic review, 20 Dec): no «الثواب» tab, no counter, no medallion, a line saying what it
 * is, and it is never needed for a session to be complete, never owed and never made up.
 * The same day, خواتيم البقرة، من غضبه وعقابه and من كل شيطان وهامة are on by default for a new
 * install; settings saved by an earlier version keep what they had.
 */
import { StyleSheet } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_HIDDEN, LEGACY_HIDDEN, isDefaultHidden, userAzkar } from '../../src/domain/azkarCounts';
import { boardIndices, orderedIndices } from '../../src/domain/essentials';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { summarize } from '../../src/domain/progress';
import { missedSince, mostMissed, recordsFromProgress, type SessionRecord } from '../../src/domain/stats';
import { AzkarSettingsPanel } from '../../src/ui/components/AzkarSettingsPanel';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { progressWith, renderWithApp } from '../helpers';

const Z00 = AZKAR.findIndex((z) => z.id === 'z00');
const titleOf = () => screen.getByTestId('zikr-title').props.children;

describe('the opening line (z00)', () => {
  it('is stored last and read first', () => {
    expect(Z00).toBe(AZKAR.length - 1);
    expect(orderedIndices()[0]).toBe(Z00);
    expect(orderedIndices([], userAzkar(DEFAULT_SETTINGS))[0]).toBe(Z00);
    expect(AZKAR[Z00]).toMatchObject({ repeat: 1, essential: false, kind: 'opening' });
    expect(AZKAR[Z00].virtue).toBeUndefined();
  });

  it('opens the azkar of a new install, without a reward, then goes on to the first zikr shown', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, onboarded: true } });
    await screen.findByTestId('azkar-screen');
    expect(titleOf()).toBe('الافتتاح');
    expect(screen.getByTestId('zikr-text').props.children).toBe('الْحَمْدُ لِلَّهِ وَحْدَهُ، وَالصَّلَاةُ وَالسَّلَامُ عَلَى مَنْ لَا نَبِيَّ بَعْدَهُ.');
    expect(screen.getByTestId('reward-name').props.children).toBe('افتتاح الباب في حصن المسلم');
    expect(screen.getByTestId('kind-chip').props.children).toBe('افتتاح');
    expect(screen.getByTestId('zikr-notice').props.children).toBe(AZKAR[Z00].notice);
    expect(screen.getByTestId('progress-label').props.children).toBe('الافتتاح');
    expect(screen.queryByTestId('virtue-text')).toBeNull();
    expect(screen.queryByTestId('virtue-details')).toBeNull();
    // The same counter button as every dhikr, «ابدأ» inside it in place of a number (Mohamed, 20 Dec).
    expect(screen.queryByTestId('tap-counter')).toBeNull();
    expect(screen.getByTestId('counter-word').props.children).toBe('ابدأ');
    // It stays inside the circle in every language («Commencer» ran past a 72 dp counter, 21 Dec).
    const word = StyleSheet.flatten(screen.getByTestId('counter-word').props.style);
    expect(word.maxWidth).toBeLessThan(200);
    expect(word.maxWidth).toBeGreaterThan(0);
    expect(screen.queryByTestId('remaining')).toBeNull();
    await fireEvent.press(screen.getByTestId('opening-begin'));
    // أول البقرة is still off by default; آية الكرسي follows, and its reward is under the line.
    expect(titleOf()).toBe('آية الكرسي');
    expect(screen.getByTestId('virtue-text')).toBeTruthy();
    expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ٢٧، أُنجز ٠'); // 28 shown, the opening not counted
    expect(screen.queryByTestId('zikr-notice')).toBeNull();
  });

  it('is not read again once the session has begun', async () => {
    const counts = AZKAR.map(() => 0);
    counts[AZKAR.findIndex((z) => z.id === 'z02')] = 1;
    await renderWithApp(<AzkarScreen initialKind="m" />, {
      settings: { ...DEFAULT_SETTINGS, onboarded: true },
      progress: progressWith({ 'm:2026-11-19': counts }),
    });
    await screen.findByTestId('azkar-screen');
    expect(titleOf()).not.toBe('الافتتاح');
  });

  it('has no star and no count in «إعدادات الأذكار», only its switch and its place', async () => {
    await renderWithApp(<AzkarSettingsPanel />, { settings: { ...DEFAULT_SETTINGS, onboarded: true } });
    await fireEvent.press(screen.getByTestId('counts-open'));
    expect(screen.getByTestId('count-power-z00')).toBeTruthy();
    expect(screen.getByTestId('count-grip-z00')).toBeTruthy();
    expect(screen.queryByTestId('count-gem-z00')).toBeNull();
    expect(screen.queryByTestId('count-num-z00')).toBeNull();
    expect(screen.queryByTestId('count-input-z00')).toBeNull();
    expect(screen.getByTestId('count-input-z25').props.value).toBe('١');
  });

  it('is never needed for the session, never owed, never made up', () => {
    const azkar = userAzkar(DEFAULT_SETTINGS);
    const counts = azkar.map((z) => (z.kind === 'opening' ? 0 : z.repeat));
    const sum = summarize({ buckets: { 'm:2026-12-21': counts } }, 'm:2026-12-21', azkar);
    expect(sum.complete).toBe(true);
    expect(sum.total).toBe(27);
    const [rec] = recordsFromProgress({ buckets: { 'm:2026-12-21': AZKAR.map((z) => (z.kind === 'opening' ? 0 : z.repeat)) } }, 1);
    expect(rec).toMatchObject({ done: 32, total: 32 });
    expect(rec.completedAt).toBe(1);
    expect(rec.doneMask![Z00]).toBe('1');
  });

  it('opens the evening azkar too, with the same words', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" />, { settings: { ...DEFAULT_SETTINGS, onboarded: true } });
    await screen.findByTestId('azkar-screen');
    expect(titleOf()).toBe('الافتتاح');
  });

  it('has no medallion on the boards (the widget stays 8 by 4)', () => {
    expect(boardIndices()).toHaveLength(32);
    expect(boardIndices()).not.toContain(Z00);
    expect(boardIndices([], userAzkar(DEFAULT_SETTINGS))).not.toContain(Z00);
  });

  it('is not counted as missed, in sessions saved before it existed or after', () => {
    const old = (day: string, undone: number[]): SessionRecord => ({
      day,
      kind: 'm',
      done: 32 - undone.length,
      total: 32,
      essentialDone: 10,
      taps: 10,
      completedAt: null,
      doneMask: Array.from({ length: 32 }, (_, i) => (undone.includes(i) ? '0' : '1')).join(''),
    });
    const missed = mostMissed([old('2026-12-10', [4]), { ...old('2026-12-22', [4]), doneMask: '1'.repeat(32) + '0' }], '2026-12-01', '2026-12-31', '2026-12-25');
    expect(missed.map((m) => m.index)).toEqual([4]);
    // A session never opened owes every zikr, never the opening, before or after 20 Dec.
    const since = missedSince([], { day: '2026-12-19', kind: 'm' }, '2026-12-23');
    expect(since.find((m) => m.index === Z00)).toBeUndefined();
    expect(since.find((m) => m.index === 0)?.missed).toBe(8);
  });
});

describe('switched on by default from 20 Dec, for a new install only', () => {
  const ON = ['z03', 'z16', 'z25', 'z26'];

  it('خواتيم البقرة، حسبي الله، من غضبه وعقابه، من كل شيطان وهامة are on for a new install', () => {
    const fresh = mergeSettings(undefined);
    for (const id of ON) expect(fresh.hidden).not.toContain(id);
    const azkar = userAzkar(fresh);
    for (const id of ON) expect(azkar.find((z) => z.id === id)!.hidden).toBeUndefined();
    expect(fresh.hidden).toEqual(DEFAULT_HIDDEN);
  });

  it('keeps what an earlier version saved', () => {
    // Saved after 5 Dec: the list itself is kept, whatever it holds.
    expect(mergeSettings({ ...DEFAULT_SETTINGS, hidden: LEGACY_HIDDEN }).hidden).toEqual(LEGACY_HIDDEN);
    expect(mergeSettings({ ...DEFAULT_SETTINGS, hidden: ['z25'] }).hidden).toEqual(['z25']);
    // Saved before 5 Dec, with no list: the default of that time.
    const { hidden: _h, ...older } = DEFAULT_SETTINGS;
    expect(mergeSettings(older).hidden).toEqual(LEGACY_HIDDEN);
  });

  it('either default reads as untouched in «إعدادات الأذكار»', () => {
    expect(isDefaultHidden(DEFAULT_HIDDEN)).toBe(true);
    expect(isDefaultHidden([...LEGACY_HIDDEN].reverse())).toBe(true);
    expect(isDefaultHidden(['z01'])).toBe(false);
    expect(isDefaultHidden([])).toBe(false);
  });
});

describe('من غضبه وعقابه and من كل شيطان وهامة (Islamic review, 20 Dec)', () => {
  const byId = (id: string) => AZKAR.find((z) => z.id === id)!;

  it('count once by default, without the star, with a line saying where they come from, and no more (Mohamed, 27 Dec)', () => {
    for (const id of ['z25', 'z26']) {
      expect(byId(id)).toMatchObject({ repeat: 1, essential: false });
      expect(byId(id).notice).not.toContain('ليس');
    }
    expect(byId('z25').notice).toContain('يفزع في نومه');
    expect(byId('z26').notice).toContain('للحسن والحسين');
    expect(byId('z26').virtue!.source).toBe('البخاري (٣٣٧١)، وعند الترمذي (٢٠٦٠) بلفظ: «أُعيذكما»؛ وتُقال للنفس: «أعوذ»، وللولد: «أُعيذك».');
    expect(byId('z26').text.m).toContain('أَعُوذُ بِكَلِمَاتِ اللَّهِ');
    expect(byId('z16').virtue!.source).toContain('صحّح إسنادَ الموقوف شعيب وعبد القادر الأرناؤوط، وحكم عليه الألباني بالوضع');
  });

  it('«حسبي الله» opens its virtue with the evidence from the Quran and al-Bukhari, in every language (Mohamed, 20 Dec)', async () => {
    const z16 = byId('z16');
    expect(z16.text.m).toBe('حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.');
    expect(z16.proof!.text).toContain('قالها إبراهيمُ عليه السَّلامُ حينَ أُلقيَ في النَّارِ، وقالها محمَّدٌ ﷺ حينَ قالوا: ﴿إِنَّ النَّاسَ قَدْ جَمَعُوا لَكُمْ');
    expect(z16.proof!.source).toContain('صحيح البخاري (٤٥٦٣)');
    expect(z16.proof!.source).toContain('التوبة ١٢٩');
    const hidden = AZKAR.map((z) => z.id).filter((id) => id !== 'z16' && id !== 'z00');
    await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, onboarded: true, hidden } });
    await screen.findByTestId('azkar-screen');
    if (screen.queryByTestId('opening-begin')) await fireEvent.press(screen.getByTestId('opening-begin'));
    await fireEvent.press(screen.getByTestId('virtue-details'));
    expect(screen.getByTestId('virtue-proof-text').props.children).toBe(z16.proof!.text);
    expect(screen.getByText('دليلها من القرآن والسنة الصحيحة')).toBeTruthy();
    // Its seven-times report keeps its grading in Arabic too (al-Albani's ruling shown), then the note of حصن المسلم as printed.
    expect(screen.getByTestId('virtue-source').props.children).toContain('وحكم عليه الألباني بالوضع');
    expect(screen.getByTestId('virtue-hisn').props.children).toBe(z16.hisn);
  });

  it('a count the user set stays', () => {
    expect(userAzkar({ counts: { z25: 7 }, essentials: null, hidden: [] }).find((z) => z.id === 'z25')!.repeat).toBe(7);
    expect(mergeSettings({ ...DEFAULT_SETTINGS, counts: { z26: 7 }, essentials: ['z25', 'z26'] })).toMatchObject({ counts: { z26: 7 }, essentials: ['z25', 'z26'] });
  });
});
