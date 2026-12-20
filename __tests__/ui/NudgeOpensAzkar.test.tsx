/**
 * While the azkar reminder taps (AzkarNudge), every way into the app lands on that session's azkar:
 * the launcher, coming back from the recent apps, a widget, a notification (Mohamed, 20 Dec).
 * Once its azkar was opened (the native side answers 0) everything opens as before.
 */
import { act, screen, waitFor } from '@testing-library/react-native';
import { AppState, Linking } from 'react-native';
import { prayerVibration } from '../../modules/prayer-vibration';
import { sessionEnd } from '../../src/domain/notificationPlan';
import { AppShell } from '../../src/ui/AppShell';
import { ALL_SHOWN, at, renderWithApp } from '../helpers';

const NOW = at(13, 0);
const EVENING = sessionEnd('e', NOW, ALL_SHOWN).getTime();
const MORNING = sessionEnd('m', at(5, 30), ALL_SHOWN).getTime();

type Opens = { emit: (t: string) => void; source: { subscribe: (f: (t: never) => void) => () => void } };
function notifications(): Opens {
  const o: Opens = { emit: () => undefined, source: { subscribe: (f) => ((o.emit = f as never), () => undefined) } };
  return o;
}

let active: jest.SpyInstance;
// Every AppState listener of the app (the update check, the adhan, the nudge…), called together.
let listeners: ((s: string) => void)[] = [];
const onState = (s: string) => listeners.forEach((f) => f(s));
beforeEach(() => {
  active = jest.spyOn(prayerVibration, 'activeNudge').mockReturnValue(0);
  listeners = [];
  // Linking.getInitialURL is the react-native jest mock itself: a value set by one test stays, so each starts with none.
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(null as never);
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((type: string, f: (s: string) => void) => {
    if (type === 'change') listeners.push(f);
    return { remove: () => undefined };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

const shell = (opens?: Opens) => <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} azkarOpens={opens?.source as never} />;

describe('the tapping azkar reminder opens its azkar', () => {
  it('at launch: the evening azkar, not home', async () => {
    active.mockReturnValue(EVENING);
    const { services } = await renderWithApp(shell(), { now: NOW });
    expect(await screen.findByTestId('azkar-screen')).toBeTruthy();
    // The screen opened is the evening one: it silences the evening taps.
    await waitFor(() => expect(services.dismissNudges).toHaveBeenCalledWith(EVENING));
    expect(screen.queryByTestId('home-screen')).toBeNull();
  });

  it('at launch in the morning: the morning azkar', async () => {
    active.mockReturnValue(MORNING);
    const { services } = await renderWithApp(shell(), { now: at(5, 30) });
    expect(await screen.findByTestId('azkar-screen')).toBeTruthy();
    await waitFor(() => expect(services.dismissNudges).toHaveBeenCalledWith(MORNING));
  });

  it('coming back to the app (recent apps, a widget that opens the app) while it taps', async () => {
    await renderWithApp(shell(), { now: NOW });
    await screen.findByTestId('home-screen');
    active.mockReturnValue(EVENING);
    await act(async () => onState('active'));
    expect(await screen.findByTestId('azkar-screen')).toBeTruthy();
  });

  it('the wird widget link gives way to the azkar', async () => {
    active.mockReturnValue(EVENING);
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue('muslimshield://wird');
    await renderWithApp(shell(), { now: NOW });
    expect(await screen.findByTestId('azkar-screen')).toBeTruthy();
    await act(async () => undefined);
    expect(screen.queryByTestId('wird-screen')).toBeNull();
  });

  it('a tapped notification (the wird, Kahf) gives way to the azkar; the adhan screen does not', async () => {
    const opens = notifications();
    await renderWithApp(shell(opens), { now: NOW });
    await screen.findByTestId('home-screen');
    active.mockReturnValue(EVENING);
    await act(async () => opens.emit('wird'));
    expect(await screen.findByTestId('azkar-screen')).toBeTruthy();
    expect(screen.queryByTestId('wird-screen')).toBeNull();
    await act(async () => opens.emit('adhan:asr'));
    expect(screen.getByTestId('adhan-prayer').props.children).toBe('العصر');
  });
});

describe('once the azkar were opened (or the session is over)', () => {
  it('the app opens on home again', async () => {
    await renderWithApp(shell(), { now: NOW });
    expect(await screen.findByTestId('home-screen')).toBeTruthy();
    await act(async () => onState('active'));
    expect(screen.queryByTestId('azkar-screen')).toBeNull();
  });

  it('the wird widget and notifications open what they ask for', async () => {
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue('muslimshield://wird');
    const opens = notifications();
    await renderWithApp(shell(opens), { now: NOW });
    expect(await screen.findByTestId('wird-screen')).toBeTruthy();
    await act(async () => opens.emit('e'));
    expect(await screen.findByTestId('azkar-screen')).toBeTruthy();
  });
});
