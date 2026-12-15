/**
 * «القراءات السابقة» and the fixed «أكمل القراءة» (Mohamed, 5 Dec):
 * - opening the mushaf writes the page at once, not only when the screen closes;
 * - every opening is listed with its date and time, newest first, and a tap goes back to it;
 * - the index shows two buttons: continue (filled, with a chevron) and the readings.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { SURAS } from '../../src/data/quranMeta';
import { cleanQuran } from '../../src/domain/quranSettings';
import { HISTORY_MAX, HISTORY_MERGE_MS, cleanHistory, recordReading } from '../../src/domain/readingHistory';
import { pageOf } from '../../src/domain/wird';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { QuranScreen } from '../../src/ui/screens/QuranScreen';
import { ALL_SHOWN, renderWithApp } from '../helpers';

const baqara = SURAS[1].start;

describe('سجل القراءات', () => {
  it('keeps the newest first, merges a re-opening of the same page, and caps the list', () => {
    const t0 = 1_800_000_000_000;
    let h = recordReading([], 1, t0);
    h = recordReading(h, baqara, t0 + 1000);
    expect(h.map((r) => r.g)).toEqual([baqara, 1]);
    // Same page again a minute later: the entry moves to now, no twin.
    h = recordReading(h, baqara + 2, t0 + 60_000);
    expect(h).toHaveLength(2);
    expect(h[0]).toEqual({ g: baqara + 2, at: t0 + 60_000 });
    // Later than the merge window: a new entry.
    h = recordReading(h, baqara, t0 + 60_000 + HISTORY_MERGE_MS + 1);
    expect(h).toHaveLength(3);
    for (let i = 0; i < HISTORY_MAX + 5; i++) h = recordReading(h, 1 + i * 7, t0 + 10 * HISTORY_MERGE_MS * (i + 1));
    expect(h).toHaveLength(HISTORY_MAX);
  });

  it('cleans stored entries and starts empty', () => {
    expect(cleanQuran(undefined).history).toEqual([]);
    expect(cleanHistory([{ g: 5, at: 1 }, { g: 0, at: 1 }, { g: 7000, at: 1 }, { g: 9, at: 'x' }, null])).toEqual([{ g: 5, at: 1 }]);
  });

  it('the mushaf saves its page as soon as it opens and lists the reading', async () => {
    const { services } = await renderWithApp(<MushafScreen onBack={() => undefined} page={50} />, { settings: { ...ALL_SHOWN, quran: { ...ALL_SHOWN.quran, page: 22 } } });
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ quran: expect.objectContaining({ page: 50 }) })));
    const saved = services.saveSettings.mock.calls.at(-1)![0].quran;
    expect(saved.history).toHaveLength(1);
    expect(pageOf(saved.history[0].g)).toBe(50);
    expect(saved.history[0].at).toBeGreaterThan(Date.now() - 60_000);
  });

  it('the index has «أكمل القراءة» floating and the past readings in the header, opening where they started', async () => {
    const onOpen = jest.fn();
    const now = Date.now();
    // Yesterday at noon, whatever the hour the test runs (30 h back was two days ago before 6 am).
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(12, 0, 0, 0);
    const history = [
      // An hour back, but never before today's midnight (it failed between 00:00 and 01:00).
      { g: baqara + 10, at: Math.max(now - 3600e3, new Date(now).setHours(0, 0, 0, 0)) },
      { g: 1, at: yesterday.getTime() },
    ];
    const { services } = await renderWithApp(<QuranScreen onOpen={onOpen} />, { settings: { ...ALL_SHOWN, quran: { ...ALL_SHOWN.quran, page: 22, history } } });
    const cont = await screen.findByTestId('quran-continue');
    // Page 22 starts at al-Baqara 142.
    expect(within(cont).getByText('أكمل القراءة: البقرة ١٤٢')).toBeTruthy();
    expect(cont.props.accessibilityLabel).toBe('أكمل القراءة، سورة البقرة، الآية ١٤٢، صفحة ٢٢');
    await fireEvent.press(cont);
    expect(onOpen).toHaveBeenLastCalledWith({ page: 22 });

    const hist = screen.getByTestId('quran-history');
    expect(hist.props.accessibilityLabel).toBe('القراءات السابقة');
    expect(within(hist).getByText('٢')).toBeTruthy();
    await fireEvent.press(hist);
    const first = await screen.findByTestId('quran-history-0');
    expect(within(first).getByText(/اليوم/)).toBeTruthy();
    expect(within(first).getByText('٣')).toBeTruthy(); // the page, in the star
    expect(within(screen.getByTestId('quran-history-1')).getByText(/أمس/)).toBeTruthy();
    await fireEvent.press(first);
    expect(onOpen).toHaveBeenLastCalledWith({ at: baqara + 10 });

    await fireEvent.press(screen.getByTestId('quran-history'));
    await fireEvent.press(await screen.findByTestId('quran-history-clear'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ quran: expect.objectContaining({ history: [] }) })));
    expect(await screen.findByTestId('quran-history-empty')).toBeTruthy();
  });
});
