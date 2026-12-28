/**
 * A press is answered at once (Mohamed, 28 Dec: «بطيء في الفتح ولما أضغط باك بيتأخر»): what he opens or
 * closes draws itself alone, reading plans no alert again, and megabytes are never read under a press.
 */
import { useRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { deferral } from '../../src/ui/deferred';
import { Kept } from '../../src/ui/components/Kept';
import { PrayerSheets, type PrayerSheetsHandle } from '../../src/ui/components/PrayerSheets';
import { touched, useLoaded } from '../../src/ui/heavy';
import { useApp } from '../../src/state/AppState';
import { useUi } from '../../src/ui/useUi';
import type { Settings } from '../../src/domain/types';
import { at, renderWithApp } from '../helpers';

const pickers = { ringtone: jest.fn(async () => null), file: jest.fn(async () => null) };

describe('a sheet of a prayer', () => {
  it('opens in one draw and closes without drawing the page', async () => {
    const draws = jest.fn();
    function Page() {
      const sheets = useRef<PrayerSheetsHandle>(null);
      draws();
      return (
        <>
          <Pressable testID="bell" onPress={() => sheets.current?.open('alarm', 'asr')} />
          <PrayerSheets ref={sheets} pickers={pickers} />
        </>
      );
    }
    await renderWithApp(<Page />);
    const before = draws.mock.calls.length;
    await fireEvent.press(screen.getByTestId('bell'));
    expect(screen.getByTestId('pre-alarm-sheet')).toBeTruthy();
    expect(screen.getByText('منبّه قبل صلاة العصر')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pre-alarm-save'));
    expect(screen.queryByTestId('pre-alarm-sheet')).toBeNull();
    expect(draws.mock.calls.length).toBe(before);
  });
});

describe('what a change draws and plans', () => {
  const change = (c: (s: Settings) => Settings) => {
    function Btn() {
      const { updateSettings } = useApp();
      return <Pressable testID="change" onPress={() => updateSettings(c)} />;
    }
    return <Btn />;
  };

  it('the chapter he opened plans no alert; an alert, and the same settings anew, each plan once', async () => {
    let step: (s: Settings) => Settings = (s) => ({ ...s, hisnLast: 7 });
    const { services } = await renderWithApp(change((s) => step(s)));
    const planned = services.reschedule.mock.calls.length;
    const saved = services.saveSettings.mock.calls.length;
    await fireEvent.press(screen.getByTestId('change'));
    expect(services.saveSettings.mock.calls.length).toBe(saved + 1);
    expect(services.reschedule.mock.calls.length).toBe(planned);
    step = (s) => ({ ...s, alerts: { ...s.alerts, fajr: 'silent' } });
    await fireEvent.press(screen.getByTestId('change'));
    expect(services.reschedule.mock.calls.length).toBe(planned + 1);
    expect(services.reschedule.mock.calls.at(-1)![0]).toMatchObject({ hisnLast: 7, alerts: { fajr: 'silent' } });
    step = (s) => ({ ...s });
    await fireEvent.press(screen.getByTestId('change'));
    expect(services.reschedule.mock.calls.length).toBe(planned + 2);
  });

  it('a new day plans again, a new minute does not', async () => {
    jest.useFakeTimers();
    try {
      let now = at(23, 58);
      const { services } = await renderWithApp(<Text>x</Text>, { now: () => now, tickMs: 1000 });
      await act(async () => undefined);
      const planned = services.reschedule.mock.calls.length;
      expect(planned).toBeGreaterThan(0);
      now = at(23, 59);
      await act(async () => void jest.advanceTimersByTime(2100));
      expect(services.reschedule.mock.calls.length).toBe(planned);
      now = at(0, 0, 20);
      await act(async () => void jest.advanceTimersByTime(1100));
      expect(services.reschedule.mock.calls.length).toBe(planned + 1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('what draws only with the colours and the language is not drawn at a count or a page, and is at a new colour', async () => {
    const draws = jest.fn();
    function Looks() {
      const { tokens } = useUi();
      draws(tokens.mode);
      return null;
    }
    let step: (s: Settings) => Settings = (s) => ({ ...s, hisnLast: 3 });
    function Tap() {
      const { tap } = useApp();
      return <Pressable testID="tap" onPress={() => tap('m', 0)} />;
    }
    const looks = <Looks />;
    await renderWithApp(<>{looks}<Tap />{change((s) => step(s))}</>);
    const before = draws.mock.calls.length;
    await fireEvent.press(screen.getByTestId('tap'));
    await fireEvent.press(screen.getByTestId('change'));
    expect(draws.mock.calls.length).toBe(before);
    step = (s) => ({ ...s, appearance: 'dark' });
    await fireEvent.press(screen.getByTestId('change'));
    expect(draws).toHaveBeenLastCalledWith('dark');
  });
});

describe('a row of a long list', () => {
  it('is drawn again only when what it shows changes', async () => {
    const draw = jest.fn((x: string) => <Text>{x}</Text>);
    const { rerender } = await render(<Kept of={['a', 1]} draw={() => draw('a')} />);
    await rerender(<Kept of={['a', 1]} draw={() => draw('a')} />);
    expect(draw).toHaveBeenCalledTimes(1);
    await rerender(<Kept of={['b', 1]} draw={() => draw('b')} />);
    expect(screen.getByText('b')).toBeTruthy();
    expect(draw).toHaveBeenCalledTimes(2);
  });
});

describe('megabytes read in the background', () => {
  beforeEach(() => {
    deferral.on = true;
    jest.useFakeTimers();
  });
  afterEach(() => {
    deferral.on = false;
    jest.useRealTimers();
  });

  it('wait until nothing was pressed for a while', async () => {
    let read = false;
    const load = jest.fn(() => {
      read = true;
    });
    function Page() {
      return <Text>{useLoaded(() => read, load, 4000, true) ? 'read' : 'not yet'}</Text>;
    }
    await render(<Page />);
    const pass = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
    await pass(3000);
    touched();
    await pass(2000); // 5 s after the page opened, 2 s after the press
    expect(load).not.toHaveBeenCalled();
    await pass(2200);
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.getByText('read')).toBeTruthy();
  });
});
