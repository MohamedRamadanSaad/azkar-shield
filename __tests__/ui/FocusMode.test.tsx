/** «وضع التركيز» (31 Dec): the lamp, the dark with the dhikr and its counter, the three looks in the settings. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Animated, Dimensions, StyleSheet } from 'react-native';
import { prayerVibration } from '../../modules/prayer-vibration';
import { AZKAR } from '../../src/data/azkar';
import { cleanFocus, farthest, fillScale, focusSize } from '../../src/domain/focus';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { FOCUS_TEXT } from '../../src/i18n/focus';
import { LANGS } from '../../src/domain/settings';
import { HOLD_MS, LIGHT_MS } from '../../src/ui/components/FocusMode';
import { SWAY_EVERY_MS, SWAY_TURNS, SwayingBulb } from '../../src/ui/components/SwayingBulb';
import { zikrMeaning } from '../../src/data/azkarI18n';
import { AzkarScreen, ADVANCE_DELAY_MS } from '../../src/ui/screens/AzkarScreen';
import { ALL_SHOWN, renderWithApp } from '../helpers';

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

  it('a finger held lights the place, and the light grows to every corner; let go, it fades (Mohamed, 31 Dec)', async () => {
    expect(fillScale(0, 0, 300, 400, 320) * 320 * 0.27).toBeCloseTo(500);
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />, { settings: { ...DEFAULT_SETTINGS, tapAnywhere: true } });
    await press('focus-open');
    const at = { nativeEvent: { touches: [{ pageX: 100, pageY: 200 }], pageX: 100, pageY: 200 } };
    const timing = jest.spyOn(Animated, 'timing');
    const aims = () => timing.mock.calls.map(([, o]) => o.toValue as number);
    const finger = (what: 'onTouchStart' | 'onTouchEnd') =>
      act(async () => {
        screen.getByTestId('focus-mode').props[what](at);
      });
    // A tap: it lights and fades, and never grows.
    await finger('onTouchStart');
    await finger('onTouchEnd');
    await wait(HOLD_MS + 60);
    expect(aims()).toEqual([1, 1, 0]);
    timing.mockClear();
    await finger('onTouchStart');
    await wait(HOLD_MS + 60);
    expect(Math.max(...aims())).toBeGreaterThan(5);
    await finger('onTouchEnd');
    expect(aims().at(-1)).toBe(0);
    timing.mockRestore();
  });

  it('nothing placed by a measure is turned round in Arabic, and the lamp is at the reading end (his phone, 31 Dec)', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />);
    const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style);
    // `right` in a right-to-left layout is the left of the screen.
    expect([flat('focus-open').right, flat('focus-open').left]).toEqual([expect.any(Number), undefined]);
    expect(flat('azkar-foot').backgroundColor).toBeTruthy();
    await press('focus-open');
    expect(flat('focus-ground').direction).toBe('ltr');
  });

  it('the dark goes under the phone’s own bars, once its window is up (Mohamed, 31 Dec)', async () => {
    const bars = jest.spyOn(prayerVibration, 'darkBars');
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />);
    await press('focus-open');
    await act(async () => {
      let up = screen.getByTestId('focus-mode').parent;
      while (up && !up.props.onShow) up = up.parent;
      up?.props.onShow();
    });
    expect(bars).toHaveBeenCalledTimes(1);
    bars.mockRestore();
  });

  it('the dark is as tall as the glass where the window is measured without the phone’s bar', async () => {
    const real = Dimensions.get('screen');
    const glass = jest.spyOn(Dimensions, 'get').mockImplementation((of) => (of === 'screen' ? { ...real, height: real.height + 48 } : real));
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />);
    await press('focus-open');
    expect(StyleSheet.flatten(screen.getByTestId('dark-light', { includeHiddenElements: true }).props.style).height).toBe(real.height + 48);
    glass.mockRestore();
  });

  it('shows under the dhikr what it means in the app\u2019s language, and nothing more in Arabic (Mohamed, 1 Jan)', async () => {
    for (const language of LANGS) {
      const view = await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />, { settings: { ...ALL_SHOWN, language } });
      await press('focus-open');
      // The Arabic is there in every language: it is what is said.
      expect(AZKAR[three].text.m.endsWith(words())).toBe(true);
      const meaning = screen.queryByTestId('focus-meaning');
      if (language === 'ar') expect(meaning).toBeNull();
      else {
        const said = zikrMeaning(AZKAR[three].id, 'm', language);
        expect(said.length).toBeGreaterThan(10);
        expect(meaning?.props.children).toBe(said);
      }
      await view.unmount();
    }
    // The evening's own wording has the evening's own meaning.
    const evening = AZKAR.findIndex((z) => !z.hidden && z.text.e && zikrMeaning(z.id, 'e', 'en') !== zikrMeaning(z.id, 'm', 'en'));
    await renderWithApp(<AzkarScreen initialKind="e" initialAt={evening} />, { settings: { ...ALL_SHOWN, language: 'en' } });
    await press('focus-open');
    expect(screen.getByTestId('focus-meaning').props.children).toBe(zikrMeaning(AZKAR[evening].id, 'e', 'en'));
  });

  it('the lamp sways by itself every five seconds, and is still when it must be (Mohamed, 1 Jan)', async () => {
    expect(SWAY_EVERY_MS).toBe(5_000);
    expect(SWAY_TURNS[SWAY_TURNS.length - 1]).toBe(0); // it ends upright
    const loop = jest.spyOn(Animated, 'loop');
    const timing = jest.spyOn(Animated, 'timing');
    const view = await renderWithApp(<SwayingBulb size={23} color="#fff" />);
    expect(screen.getByTestId('focus-bulb')).toBeTruthy();
    expect(loop).toHaveBeenCalledTimes(1);
    // The rest and the swings are one piece, which the phone repeats by itself.
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0]![1]).toMatchObject({ useNativeDriver: true, duration: SWAY_EVERY_MS + 130 * SWAY_TURNS.length });
    await view.unmount();
    loop.mockClear();
    await renderWithApp(<SwayingBulb size={23} color="#fff" active={false} />);
    expect(loop).not.toHaveBeenCalled();
    loop.mockRestore();
    timing.mockRestore();
    // On the page the lamp is this one.
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />);
    expect(screen.getAllByTestId('focus-bulb').length).toBeGreaterThan(0);
  });

  it('is written in every language', () => {
    for (const l of LANGS) for (const [n, what] of Object.values(FOCUS_TEXT[l].modes)) expect(n.length * what.length).toBeGreaterThan(20);
  });
});
