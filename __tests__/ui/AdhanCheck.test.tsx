import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { AdhanCheck } from '../../src/services/adhanCheck';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { renderWithApp } from '../helpers';

const good: AdhanCheck = {
  notifications: true,
  exact: true,
  channel: { id: 'adhan_ch', ok: true },
  battery: true,
  next: { at: new Date(2026, 10, 19, 14, 43), prayer: 'asr', scheduled: true },
  allSilent: false,
};
const deps = (check: AdhanCheck) => ({
  run: jest.fn(async () => check),
  test: jest.fn(async () => true),
  open: jest.fn(),
  allowExact: jest.fn(async () => true),
});
const render = (d: ReturnType<typeof deps>) =>
  renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} adhanCheck={d} />);

describe('فحص الأذان in settings', () => {
  it('all fine: says so with the next adhan, and the test posts it', async () => {
    const d = deps(good);
    await render(d);
    expect((await screen.findByTestId('adhan-check-title')).props.children).toBe('الأذان جاهز');
    await fireEvent.press(screen.getByTestId('adhan-check-head'));
    expect(screen.getByText('الأذان القادم: العصر، ٢:٤٣ م')).toBeTruthy();
    expect(screen.queryByTestId('adhan-check-notifications')).toBeNull();
    await fireEvent.press(screen.getByTestId('adhan-check-test'));
    expect(d.test).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText('سيظهر بعد ٥ ثوانٍ، ويمكنك إغلاق الشاشة')).toBeTruthy());
  });

  it('lists each problem with a fix that opens the right system page', async () => {
    const d = deps({ ...good, notifications: false, channel: { id: 'adhan_ch', ok: false }, exact: false, battery: false, next: { ...good.next!, scheduled: false } });
    const { services } = await render(d);
    expect((await screen.findByTestId('adhan-check-title')).props.children).toBe('إعداد في الهاتف قد يمنع الأذان');
    await fireEvent.press(screen.getByTestId('adhan-check-head'));
    await fireEvent.press(screen.getByTestId('adhan-check-fix-notifications'));
    expect(d.open).toHaveBeenLastCalledWith('notifications', null);
    await fireEvent.press(screen.getByTestId('adhan-check-fix-channel'));
    expect(d.open).toHaveBeenLastCalledWith('channel', 'adhan_ch');
    await fireEvent.press(screen.getByTestId('adhan-check-fix-battery'));
    expect(d.open).toHaveBeenLastCalledWith('battery', null);
    await fireEvent.press(screen.getByTestId('adhan-check-fix-exact'));
    expect(d.allowExact).toHaveBeenCalled();
    services.reschedule.mockClear();
    await fireEvent.press(screen.getByTestId('adhan-check-fix-schedule'));
    await waitFor(() => expect(services.reschedule).toHaveBeenCalled());
  });

  it('every prayer silent: says no adhan is scheduled, no test', async () => {
    await render(deps({ ...good, next: null, channel: null, allSilent: true }));
    expect((await screen.findByTestId('adhan-check-title')).props.children).toBe('جميع الصلوات على «صامت»، فلا أذان مجدول');
    await fireEvent.press(screen.getByTestId('adhan-check-head'));
    expect(screen.queryByTestId('adhan-check-test')).toBeNull();
  });
});

describe('folded at the end of the settings (Mohamed, 16 Dec)', () => {
  it('shows one small row until tapped, under the other settings', async () => {
    await render(deps({ ...good, battery: false }));
    expect((await screen.findByTestId('adhan-check-title')).props.children).toBe('إعداد في الهاتف قد يمنع الأذان');
    expect(screen.queryByTestId('adhan-check-battery')).toBeNull();
    expect(screen.queryByTestId('adhan-check-test')).toBeNull();
    await fireEvent.press(screen.getByTestId('adhan-check-head'));
    expect(screen.getByTestId('adhan-check-battery')).toBeTruthy();
    // below the sunrise switches, just above the privacy note
    const ids: string[] = [];
    const walk = (n: { props?: { testID?: string }; children?: unknown[] } | string) => {
      if (typeof n === 'string') return;
      if (n.props?.testID) ids.push(n.props.testID);
      (n.children as never[] | undefined)?.forEach(walk);
    };
    walk(screen.toJSON() as never);
    expect(ids.indexOf('adhan-check')).toBeGreaterThan(ids.indexOf('sunrise-in-widget'));
  });
});
