/**
 * The adhan with the app closed (Mohamed, 8 Dec): the maker's own settings in «فحص الأذان»,
 * in the tour, and a home warning when the phone force-stopped the app and an adhan fell then.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { hasAutostart, makerGroup } from '../../src/domain/keepAlive';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { AdhanCheck } from '../../src/services/adhanCheck';
import { AdhanCheckCard } from '../../src/ui/components/AdhanCheckCard';
import { adhanMissed, StoppedWarning } from '../../src/ui/components/StoppedWarning';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { at, renderWithApp } from '../helpers';

const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const keep = (maker: string) => ({ maker: () => maker, openAutostart: jest.fn(() => true), openBattery: jest.fn(() => true) });
const good: AdhanCheck = {
  notifications: true,
  exact: true,
  channel: { id: 'adhan_ch', ok: true },
  battery: true,
  next: { at: new Date(2026, 10, 19, 14, 43), prayer: 'asr', scheduled: true },
  allSilent: false,
};
const checkDeps = { run: jest.fn(async () => good), test: jest.fn(async () => true), open: jest.fn(), allowExact: jest.fn(async () => true) };

describe('maker groups', () => {
  it('knows the makers that stop apps in the background', () => {
    expect(makerGroup('Xiaomi')).toBe('xiaomi');
    expect(makerGroup('Redmi')).toBe('xiaomi');
    expect(makerGroup('HONOR')).toBe('huawei');
    expect(makerGroup('realme')).toBe('oppo');
    expect(makerGroup('OnePlus')).toBe('oppo');
    expect(makerGroup('vivo')).toBe('vivo');
    expect(makerGroup('samsung')).toBe('samsung');
    expect(makerGroup('INFINIX MOBILITY LIMITED')).toBe('transsion');
    expect(makerGroup('Google')).toBe('other');
    expect(makerGroup('')).toBe('other');
    expect(hasAutostart('xiaomi')).toBe(true);
    expect(hasAutostart('samsung')).toBe(false);
    expect(hasAutostart('other')).toBe(false);
  });
});

describe('«فحص الأذان»: the maker’s settings', () => {
  it('Xiaomi: its steps, auto start and battery buttons', async () => {
    const k = keep('Xiaomi');
    await renderWithApp(<AdhanCheckCard settings={DEFAULT_SETTINGS} reschedule={jest.fn()} deps={checkDeps} keepDeps={k} />);
    await press('adhan-check-head');
    expect((await screen.findByTestId('adhan-check-keep-steps')).props.children).toContain('شاومي');
    await press('adhan-check-keep-autostart');
    expect(k.openAutostart).toHaveBeenCalled();
    await press('adhan-check-keep-battery');
    expect(k.openBattery).toHaveBeenCalled();
  });

  it('Samsung: never-sleeping apps, and no auto start button', async () => {
    await renderWithApp(<AdhanCheckCard settings={DEFAULT_SETTINGS} reschedule={jest.fn()} deps={checkDeps} keepDeps={keep('samsung')} />);
    await press('adhan-check-head');
    expect((await screen.findByTestId('adhan-check-keep-steps')).props.children).toContain('لا تنام أبدًا');
    expect(screen.queryByTestId('adhan-check-keep-autostart')).toBeNull();
  });

  it('says where «Unrestricted» is: the battery button opens the app page (9 Dec)', async () => {
    await renderWithApp(<AdhanCheckCard settings={DEFAULT_SETTINGS} reschedule={jest.fn()} deps={checkDeps} keepDeps={keep('samsung')} />);
    await press('adhan-check-head');
    expect((await screen.findByTestId('adhan-check-keep-hint')).props.children).toContain('غير مقيّدة');
  });

  it('when a maker has no page the app knows, auto start falls back to the battery list', async () => {
    const k = { ...keep('oppo'), openAutostart: jest.fn(() => false) };
    await renderWithApp(<AdhanCheckCard settings={DEFAULT_SETTINGS} reschedule={jest.fn()} deps={checkDeps} keepDeps={k} />);
    await press('adhan-check-head');
    await screen.findByTestId('adhan-check-keep-autostart');
    await press('adhan-check-keep-autostart');
    expect(k.openBattery).toHaveBeenCalled();
  });
});

describe('home: the phone stopped the app', () => {
  const now = at(13); // 13:00, so Dhuhr (about 11:41) fell this morning
  const sixAm = new Date(now.getTime() - 7 * 3600_000).getTime();

  it('an adhan fell while stopped: the warning, with the steps and the fix', async () => {
    const probe = { stoppedAt: jest.fn(() => sixAm), ack: jest.fn(), keep: keep('Xiaomi') };
    const onFix = jest.fn();
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} onOpenSettings={onFix} stopProbe={probe} />, { now });
    expect(await screen.findByTestId('home-stopped')).toBeTruthy();
    expect(screen.getByText('أوقف هاتفك الأذان')).toBeTruthy();
    expect(screen.getByTestId('home-stopped-keep-steps').props.children).toContain('شاومي');
    await press('home-stopped-fix');
    expect(probe.ack).toHaveBeenCalledWith(sixAm);
    expect(onFix).toHaveBeenCalled();
    expect(screen.queryByTestId('home-stopped')).toBeNull();
  });

  it('«حسنًا» closes it and remembers', async () => {
    const probe = { stoppedAt: jest.fn(() => sixAm), ack: jest.fn(), keep: keep('samsung') };
    await renderWithApp(<StoppedWarning probe={probe} />, { now });
    await press('home-stopped-ok');
    expect(probe.ack).toHaveBeenCalledWith(sixAm);
    expect(screen.queryByTestId('home-stopped')).toBeNull();
  });

  it('no adhan fell while stopped, or no stop: nothing shown (and the stop is acknowledged)', async () => {
    const justNow = now.getTime() - 10 * 60_000;
    const probe = { stoppedAt: jest.fn(() => justNow), ack: jest.fn(), keep: keep('Xiaomi') };
    await renderWithApp(<StoppedWarning probe={probe} />, { now });
    expect(screen.queryByTestId('home-stopped')).toBeNull();
    expect(probe.ack).toHaveBeenCalledWith(justNow);
    const none = { stoppedAt: jest.fn(() => 0), ack: jest.fn() };
    await renderWithApp(<StoppedWarning probe={none} />, { now });
    expect(screen.queryByTestId('home-stopped')).toBeNull();
    expect(none.ack).not.toHaveBeenCalled();
  });

  it('counts only prayer alerts that fell between the stop and now', () => {
    expect(adhanMissed(sixAm, now, DEFAULT_SETTINGS)).toBe(true);
    expect(adhanMissed(now.getTime() - 60_000, now, DEFAULT_SETTINGS)).toBe(false);
    const silent = { ...DEFAULT_SETTINGS, alerts: { fajr: 'silent', dhuhr: 'silent', asr: 'silent', maghrib: 'silent', isha: 'silent' } as const };
    expect(adhanMissed(sixAm, now, silent)).toBe(false);
  });
});

describe('the tour’s adhan card', () => {
  const { Onboarding } = jest.requireActual('../../src/ui/components/Onboarding') as typeof import('../../src/ui/components/Onboarding');
  const NEW = { ...DEFAULT_SETTINGS, onboarded: false };
  const toAdhan = async () => {
    for (let i = 0; i < 4; i++) await press('onboarding-next');
  };

  it('a phone that stops apps: its steps under the notification button', async () => {
    const k = keep('vivo');
    await renderWithApp(<Onboarding onRequestLocation={async () => null} onAskNotifications={async () => true} keepDeps={k} />, { settings: NEW });
    await toAdhan();
    expect(screen.getByTestId('onboarding-keep-steps').props.children).toContain('فيفو');
    await press('onboarding-keep-autostart');
    expect(k.openAutostart).toHaveBeenCalled();
  });

  it('other phones: nothing extra', async () => {
    await renderWithApp(<Onboarding onRequestLocation={async () => null} onAskNotifications={async () => true} keepDeps={keep('Google')} />, { settings: NEW });
    await toAdhan();
    expect(screen.getByTestId('onboarding-notif')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-keep')).toBeNull();
  });
});
