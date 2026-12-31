/** «وضع التركيز» (31 Dec): the lamp, the dark with the dhikr and its counter, the three looks in the settings. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { cleanFocus, farthest, focusSize } from '../../src/domain/focus';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { FOCUS_TEXT } from '../../src/i18n/focus';
import { LANGS } from '../../src/domain/settings';
import { LIGHT_MS } from '../../src/ui/components/FocusMode';
import { AzkarScreen, ADVANCE_DELAY_MS } from '../../src/ui/screens/AzkarScreen';
import { renderWithApp } from '../helpers';

const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const wait = (ms: number) => act(() => new Promise<void>((ok) => setTimeout(ok, ms)));
const three = AZKAR.findIndex((z) => z.repeat === 3 && !z.hidden);
const words = () => screen.getByTestId('focus-text-arabic').props.children as string;

describe('وضع التركيز', () => {
  it('the light has the whole screen to withdraw from, and the words are larger than on the card', () => {
    expect(farthest(0, 0, 300, 400)).toBe(500);
    expect(farthest(300, 100, 300, 400)).toBeCloseTo(Math.hypot(300, 300));
    expect([focusSize(16), focusSize(19), focusSize(34)]).toEqual([24, 27, 38]);
    expect([cleanFocus('curtain'), cleanFocus('x'), cleanFocus(undefined)]).toEqual(['curtain', 'light', 'light']);
  });

  it('opens from the lamp on the dhikr read, counts there, goes on by itself, and closes', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />);
    expect(screen.queryByTestId('focus-mode')).toBeNull();
    await press('focus-open');
    const was = words();
    expect(AZKAR[three].text.m.endsWith(was)).toBe(true);
    const left = () => screen.getAllByTestId('remaining').map((x) => x.props.children);
    const [a] = left();
    await press('focus-counter');
    expect(left()[0]).not.toBe(a);
    expect(new Set(left()).size).toBe(1); // the page and the dark count the same
    await press('focus-counter');
    await press('focus-counter');
    await wait(ADVANCE_DELAY_MS + 60);
    expect(words()).not.toBe(was);
    await press('focus-close');
    await wait(LIGHT_MS + 320);
    expect(screen.queryByTestId('focus-mode')).toBeNull();
  });

  it('a press on the words counts only when the card counts', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />, { settings: { ...DEFAULT_SETTINGS, tapAnywhere: true } });
    await press('focus-open');
    const before = screen.getAllByTestId('remaining')[0].props.children;
    await press('focus-tap');
    expect(screen.getAllByTestId('remaining')[0].props.children).not.toBe(before);
  });

  it('the third tab of the azkar settings holds the three, and tries the one chosen', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />);
    await press('azkar-settings');
    await press('azkar-settings-tab-focus');
    expect(screen.getByTestId('focus-light').props.accessibilityState.selected).toBe(true);
    await press('focus-lantern');
    expect(services.saveSettings.mock.calls.at(-1)![0].focusMode).toBe('lantern');
    await press('focus-try');
    await wait(520);
    expect(screen.getByTestId('dark-lantern')).toBeTruthy();
  });

  it('is written in every language', () => {
    for (const l of LANGS) for (const [n, what] of Object.values(FOCUS_TEXT[l].modes)) expect(n.length * what.length).toBeGreaterThan(20);
  });
});
