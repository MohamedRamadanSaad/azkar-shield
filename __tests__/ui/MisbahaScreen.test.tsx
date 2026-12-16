import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { DEFAULT_MISBAHA, type MisbahaState } from '../../src/domain/misbaha';
import { MisbahaScreen, parseTarget } from '../../src/ui/screens/MisbahaScreen';
import { renderWithApp } from '../helpers';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
  ImpactFeedbackStyle: { Light: 'light' },
}));

const start = (state: MisbahaState = DEFAULT_MISBAHA) => {
  const save = jest.fn(async (_: MisbahaState) => undefined);
  return { save, load: async () => state };
};

describe('MisbahaScreen', () => {
  afterEach(() => jest.restoreAllMocks());

  it('counts on the big button and finishes a round at the target', async () => {
    const small: MisbahaState = { ...DEFAULT_MISBAHA, items: [{ id: 'a', text: 'سبحان الله', target: 2, count: 0, total: 10, cycles: 0, lastAt: null, vibrateEvery: 0 }] };
    const { load, save } = start(small);
    await renderWithApp(<MisbahaScreen load={load} save={save} />);
    await waitFor(() => expect(screen.getByTestId('misbaha-text').props.children).toBe('سبحان الله'));
    expect(screen.getByTestId('misbaha-position')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('misbaha-counter'));
    expect(screen.getByTestId('misbaha-total').props.children).toBe('المجموع: ١١');
    await fireEvent.press(screen.getByTestId('misbaha-counter'));
    expect(screen.getByTestId('misbaha-cycles').props.children).toBe('الدورات: ١');
    expect(screen.getByTestId('misbaha-round').props.children).toBe('اكتملت دورة');
    await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ items: [expect.objectContaining({ total: 12, cycles: 1, count: 0 })] })));
  });

  it('moves between tasbeehat and opens the list from the position pill', async () => {
    const { load, save } = start();
    await renderWithApp(<MisbahaScreen load={load} save={save} />);
    await waitFor(() => expect(screen.getByTestId('misbaha-text').props.children).toBe(DEFAULT_MISBAHA.items[0].text));
    await fireEvent.press(screen.getByTestId('misbaha-next'));
    expect(screen.getByTestId('misbaha-text').props.children).toBe(DEFAULT_MISBAHA.items[1].text);
    await fireEvent.press(screen.getByTestId('misbaha-position'));
    expect(screen.getByTestId('misbaha-list')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('misbaha-item-t3'));
    expect(screen.getByTestId('misbaha-text').props.children).toBe(DEFAULT_MISBAHA.items[2].text);
  });

  it('adds, edits and deletes a tasbeeh from the list', async () => {
    const { load, save } = start();
    await renderWithApp(<MisbahaScreen load={load} save={save} />);
    await fireEvent.press(await screen.findByTestId('misbaha-view-list'));
    await fireEvent.press(screen.getByTestId('misbaha-add'));
    await fireEvent.changeText(screen.getByTestId('misbaha-edit-text'), 'حسبي الله ونعم الوكيل');
    await fireEvent.changeText(screen.getByTestId('misbaha-edit-target'), '٧');
    await fireEvent.press(screen.getByTestId('misbaha-edit-save'));
    // A new tasbeeh opens on the counter's list position, shown in the list too.
    await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ items: expect.arrayContaining([expect.objectContaining({ text: 'حسبي الله ونعم الوكيل', target: 7 })]) })));

    await fireEvent.press(screen.getByTestId('misbaha-edit-t1'));
    await fireEvent.changeText(screen.getByTestId('misbaha-edit-every'), '٣٣');
    await fireEvent.changeText(screen.getByTestId('misbaha-edit-target'), '0');
    expect(screen.getByTestId('misbaha-edit-save').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('misbaha-edit-target'), '33');
    // The keypad's Western digits show in the app's digits, like the labels around them.
    expect(screen.getByTestId('misbaha-edit-target').props.value).toBe('٣٣');
    await fireEvent.changeText(screen.getByTestId('misbaha-edit-every'), '33');
    expect(screen.getByTestId('misbaha-edit-every').props.value).toBe('٣٣');
    await fireEvent.press(screen.getByTestId('misbaha-edit-save'));
    await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ items: expect.arrayContaining([expect.objectContaining({ id: 't1', target: 33, vibrateEvery: 33 })]) })));

    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await fireEvent.press(screen.getByTestId('misbaha-edit-t1'));
    await fireEvent.press(screen.getByTestId('misbaha-edit-delete'));
    const [, , buttons] = alert.mock.calls[0];
    await act(async () => buttons!.find((b) => b.style === 'destructive')!.onPress!());
    expect(screen.queryByTestId('misbaha-item-t1')).toBeNull();
  });

  it('turns auto advance on from the misbaha settings', async () => {
    const { load, save } = start();
    await renderWithApp(<MisbahaScreen load={load} save={save} optionsOpen onOptionsChange={jest.fn()} />);
    await fireEvent(await screen.findByTestId('misbaha-auto'), 'valueChange', true);
    await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ autoAdvance: true })));
    // The settings moved to the header: no options button at the bottom any more.
    expect(screen.queryByTestId('misbaha-options')).toBeNull();
  });

  it('draws the ring in pieces: one per count up to 33, groups of 10 for 100, beads, and sets the size', async () => {
    const one = (target: number, count: number): MisbahaState => ({ ...DEFAULT_MISBAHA, items: [{ id: 'a', text: 'سبحان الله', target, count, total: count, cycles: 0, lastAt: null, vibrateEvery: 0 }] });
    const { load, save } = start(one(33, 12));
    await renderWithApp(<MisbahaScreen load={load} save={save} optionsOpen onOptionsChange={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('misbaha-ring-groups').props.accessibilityState.selected).toBe(true));
    // The counter (33 pieces) plus the three previews in the settings (33 each).
    expect(screen.getAllByTestId('ring-piece')).toHaveLength(33 * 4);
    await fireEvent.press(screen.getByTestId('misbaha-ring-beads'));
    await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ ring: 'beads' })));
    await fireEvent.press(screen.getByTestId('misbaha-size-large'));
    await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ counterSize: 'large' })));
  });

  it('a round of 100 is 10 pieces of 10, and «a piece per count» stops at 100', async () => {
    const { countsPerPiece } = jest.requireActual('../../src/domain/misbaha');
    expect([countsPerPiece(7), countsPerPiece(33), countsPerPiece(100), countsPerPiece(500), countsPerPiece(1000)]).toEqual([1, 1, 10, 100, 100]);
    const { load, save } = start({ ...DEFAULT_MISBAHA, ring: 'ticks', items: [{ id: 'a', text: 'سبحان الله', target: 1000, count: 5, total: 5, cycles: 0, lastAt: null, vibrateEvery: 0 }] });
    await renderWithApp(<MisbahaScreen load={load} save={save} />);
    await waitFor(() => expect(screen.getByTestId('misbaha-text')).toBeTruthy());
    expect(screen.queryAllByTestId('ring-piece')).toHaveLength(0);
  });

  it('reads typed round sizes', () => {
    expect(parseTarget('٣٣')).toBe(33);
    expect(parseTarget('10000')).toBe(10000);
    expect(parseTarget('10001')).toBeNull();
    expect(parseTarget('')).toBeNull();
  });
});
