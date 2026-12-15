import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { chooseReciter, cleanQuran, DEFAULT_LISTEN, RECITERS, reciterOrder, reciterStyle } from '../../src/domain/quranSettings';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import * as preview from '../../src/services/reciterPreview';
import { renderWithApp } from '../helpers';

const lastSaved = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls[services.saveSettings.mock.calls.length - 1][0] as Settings;
const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
const shown = () => screen.getAllByTestId(/^reciter-(?!preview|list)/).map((e) => e.props.testID.replace('reciter-', ''));

describe('the reciter chosen last comes first (Mohamed, 15 Dec 17:50)', () => {
  it('puts only the last chosen first, then the rest in their usual order', () => {
    let l = DEFAULT_LISTEN;
    expect(reciterOrder(l).slice(0, 3)).toEqual(['minshawi', 'minshawi-mujawwad', 'husary']);
    l = { ...l, ...chooseReciter(l, 'sudais') };
    l = { ...l, ...chooseReciter(l, 'alafasy') };
    // Not a history: Sudais, chosen before, goes back to his usual place; al-Minshawi moves down one.
    expect(reciterOrder(l).slice(0, 4)).toEqual(['alafasy', 'minshawi', 'minshawi-mujawwad', 'husary']);
    expect(reciterOrder(l)).toHaveLength(RECITERS.length);
    expect(new Set(reciterOrder(l)).size).toBe(RECITERS.length);
  });

  it('keeps only known reciters, once each, from saved settings', () => {
    const q = cleanQuran({ listen: { reciter: 'maher', recent: ['maher', 'nobody', 'ajamy', 'ajamy', 7] } });
    expect(q.listen.recent).toEqual(['maher', 'ajamy']);
    expect(cleanQuran({}).listen.recent).toEqual([]);
  });

  it('tags «مرتل» and «مجوّد» only where a reciter is heard in that style', () => {
    expect(reciterStyle('minshawi')).toBe('murattal');
    expect(reciterStyle('husary-mujawwad')).toBe('mujawwad');
    expect(reciterStyle('abdulbasit')).toBe('murattal');
    expect(reciterStyle('alafasy')).toBeNull();
  });

  it('shows four reciters, all seventeen on request, and the chosen one first and selected when it opens again', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, {
      settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, listen: { ...DEFAULT_LISTEN, reciter: 'maher', recent: ['maher', 'sudais'] } } },
    });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-listen'));
    await screen.findByTestId('reciter-list');
    expect(shown()).toEqual(['maher', 'minshawi', 'minshawi-mujawwad', 'husary']);
    expect(screen.getByTestId('reciter-maher').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('reciters-all')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('reciters-all'));
    expect(shown()).toHaveLength(17);
    // Choosing does not reorder under the finger…
    await fireEvent.press(screen.getByTestId('reciter-ajamy'));
    await waitFor(() => expect(lastSaved(services).quran.listen).toMatchObject({ reciter: 'ajamy', recent: ['ajamy', 'maher', 'sudais'] }));
    expect(shown()[0]).toBe('maher');
    expect(screen.getByTestId('reciter-ajamy').props.accessibilityState.selected).toBe(true);
    // …and the next time the sheet opens it is first, with the short list again.
    await fireEvent.press(screen.getByTestId('listen-sheet-backdrop'));
    await fireEvent.press(screen.getByTestId('mushaf-listen'));
    await waitFor(() => expect(shown()).toEqual(['ajamy', 'minshawi', 'minshawi-mujawwad', 'husary']));
    expect(screen.getByTestId('reciter-ajamy').props.accessibilityState.selected).toBe(true);
  });

  it('lets a reciter be heard before choosing', async () => {
    const spy = jest.spyOn(preview, 'togglePreview').mockResolvedValue();
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-listen'));
    await fireEvent.press(await screen.findByTestId('reciter-preview-husary'));
    expect(spy).toHaveBeenCalledWith('husary', expect.any(Number));
    expect(screen.getByTestId('reciter-preview-husary').props.accessibilityLabel).toBe('استمع إلى محمود خليل الحصري');
    spy.mockRestore();
  });
});
