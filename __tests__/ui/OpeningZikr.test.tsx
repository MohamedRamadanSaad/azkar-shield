/**
 * 20 Dec (Mohamed): the azkar open with «الحمد لله وحده، والصلاة والسلام على من لا نبي بعده»
 * (the line حصن المسلم opens its morning and evening chapter with). It is read first but stored
 * last in AZKAR, so the indices of everything saved before it stay the same. It carries no
 * narrated reward or count: no «الثواب» tab, and no medallion on the boards.
 * The same day, خواتيم البقرة، من غضبه وعقابه and من كل شيطان وهامة are on by default for a new
 * install; settings saved by an earlier version keep what they had.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_HIDDEN, LEGACY_HIDDEN, isDefaultHidden, userAzkar } from '../../src/domain/azkarCounts';
import { boardIndices, orderedIndices } from '../../src/domain/essentials';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { missedSince, mostMissed, type SessionRecord } from '../../src/domain/stats';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { renderWithApp } from '../helpers';

const Z00 = AZKAR.findIndex((z) => z.id === 'z00');
const titleOf = () => screen.getByTestId('zikr-title').props.children;

describe('the opening line (z00)', () => {
  it('is stored last and read first', () => {
    expect(Z00).toBe(AZKAR.length - 1);
    expect(orderedIndices()[0]).toBe(Z00);
    expect(orderedIndices([], userAzkar(DEFAULT_SETTINGS))[0]).toBe(Z00);
    expect(AZKAR[Z00]).toMatchObject({ repeat: 1, essential: false, kind: 'zikr' });
    expect(AZKAR[Z00].virtue).toBeUndefined();
  });

  it('opens the azkar of a new install, without a reward tab, then goes on to the first zikr shown', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, onboarded: true } });
    await screen.findByTestId('azkar-screen');
    expect(titleOf()).toBe('الافتتاح');
    expect(screen.getByTestId('zikr-text').props.children).toBe('الْحَمْدُ لِلَّهِ وَحْدَهُ، وَالصَّلَاةُ وَالسَّلَامُ عَلَى مَنْ لَا نَبِيَّ بَعْدَهُ.');
    expect(screen.getByTestId('reward-name').props.children).toBe('حمد الله والصلاة على نبيه ﷺ');
    expect(screen.queryByTestId('tab-virtue')).toBeNull();
    expect(screen.queryByTestId('virtue')).toBeNull();
    await fireEvent.press(screen.getByTestId('next'));
    // أول البقرة is still off by default; آية الكرسي follows, and it has its reward tab.
    expect(titleOf()).toBe('آية الكرسي');
    expect(screen.getByTestId('tab-virtue')).toBeTruthy();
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

  it('is not counted as missed in sessions saved before it existed', () => {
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
    const missed = mostMissed([old('2026-12-10', [4])], '2026-12-01', '2026-12-31', '2026-12-25');
    expect(missed.map((m) => m.index)).toEqual([4]);
    // A session never opened before 20 Dec owes every zikr of that time, not the opening.
    const since = missedSince([], { day: '2026-12-19', kind: 'm' }, '2026-12-21');
    const z00 = since.find((m) => m.index === Z00);
    expect(z00?.when.map((w) => w.day)).toEqual(['2026-12-20', '2026-12-20']);
    expect(since.find((m) => m.index === 0)?.missed).toBe(4);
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
