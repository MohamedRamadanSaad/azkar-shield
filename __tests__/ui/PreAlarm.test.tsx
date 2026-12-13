/** The bell beside each prayer opens the alarm sheet; its choices save into settings (4 Dec). */
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { renderWithApp } from '../helpers';

const pickers = { ringtone: jest.fn(async () => ({ uri: 'content://media/ringtone/3', name: 'Chime' })), file: jest.fn(async () => ({ uri: 'file:///sounds/9.mp3', name: 'adhan-makkah.mp3' })) };

describe('المنبّه قبل الصلاة في الإعدادات', () => {
  it('every prayer has a bell, off by default', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} pickers={pickers} />);
    for (const id of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
      const bell = await screen.findByTestId(`pre-alarm-${id}`);
      expect(bell.props.accessibilityState).toEqual({ selected: false });
      expect(bell.props.accessibilityLabel).toBe(`منبّه قبل صلاة ${{ fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }[id]}`);
    }
    expect(screen.queryByTestId('pre-alarm-sheet')).toBeNull();
  });

  it('turning the Asr alarm on with 15 minutes and a ringtone saves it, and the bell fills', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} pickers={pickers} />);
    await fireEvent.press(await screen.findByTestId('pre-alarm-asr'));
    expect(await screen.findByTestId('pre-alarm-sheet')).toBeTruthy();
    expect(screen.getByText('منبّه قبل صلاة العصر')).toBeTruthy();
    await fireEvent(screen.getByTestId('pre-alarm-on'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('pre-alarm-minutes-15'));
    await fireEvent.press(screen.getByTestId('pre-alarm-sound-ringtone'));
    await waitFor(() => expect(pickers.ringtone).toHaveBeenCalled());
    expect(await screen.findByText('Chime')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pre-alarm-seconds-30'));
    await fireEvent.press(screen.getByTestId('pre-alarm-save'));
    await waitFor(() =>
      expect(services.saveSettings).toHaveBeenLastCalledWith(
        expect.objectContaining({ preAlarms: expect.objectContaining({ asr: { on: true, minutes: 15, sound: 'ringtone', pick: { uri: 'content://media/ringtone/3', name: 'Chime' }, seconds: 30 } }) }),
      ),
    );
    expect(screen.getByTestId('pre-alarm-asr').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByText(/منبّه قبلها بـ١٥ دقيقة/)).toBeTruthy();
  });

  it('offers 10 and 15 minutes, or a custom count typed or stepped (Mohamed, 13 Dec)', async () => {
    const pickers = { ringtone: jest.fn(), file: jest.fn() };
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} pickers={pickers} />);
    await fireEvent.press(await screen.findByTestId('pre-alarm-isha'));
    expect(screen.queryByTestId('pre-alarm-minutes-5')).toBeNull();
    expect(screen.queryByTestId('pre-alarm-custom')).toBeNull();
    await fireEvent(screen.getByTestId('pre-alarm-on'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('pre-alarm-minutes-custom'));
    // Starts from the current 10, typed in Arabic digits, then stepped.
    expect(screen.getByTestId('pre-alarm-custom').props.value).toBe('١٠');
    await fireEvent.changeText(screen.getByTestId('pre-alarm-custom'), '٢٥');
    await fireEvent.press(screen.getByTestId('pre-alarm-custom-up'));
    expect(screen.getByTestId('pre-alarm-custom').props.value).toBe('٢٦');
    await fireEvent.press(screen.getByTestId('pre-alarm-custom-down'));
    await fireEvent.press(screen.getByTestId('pre-alarm-custom-down'));
    await fireEvent.press(screen.getByTestId('pre-alarm-save'));
    await waitFor(() =>
      expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ preAlarms: expect.objectContaining({ isha: expect.objectContaining({ on: true, minutes: 24 }) }) })),
    );
    expect(screen.getByText(/منبّه قبلها بـ٢٤ دقيقة/)).toBeTruthy();
    // Reopened, the custom count shows in its stepper; past 120 is held at 120.
    await fireEvent.press(screen.getByTestId('pre-alarm-isha'));
    expect(screen.getByTestId('pre-alarm-minutes-custom').props.accessibilityState.selected).toBe(true);
    await fireEvent.changeText(screen.getByTestId('pre-alarm-custom'), '300');
    await fireEvent.press(screen.getByTestId('pre-alarm-save'));
    await waitFor(() =>
      expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ preAlarms: expect.objectContaining({ isha: expect.objectContaining({ minutes: 120 }) }) })),
    );
  });

  it('the adhan can be a file from the phone, and plays whole by default', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} pickers={pickers} />);
    expect(screen.getByTestId('adhan-seconds-0').props.accessibilityState).toEqual({ selected: true });
    // No «تسجيل أذان بصوتك» row: dropped for good (Mohamed, 5 Dec).
    expect(screen.queryByText(/تسجيل أذان/)).toBeNull();
    await fireEvent.press(screen.getByTestId('adhan-file-pick'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ adhanSource: 'file', adhanFile: { uri: 'file:///sounds/9.mp3', name: 'adhan-makkah.mp3' } })));
    expect(await screen.findByText('adhan-makkah.mp3')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('muezzin-tobar'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ muezzin: 'tobar', adhanSource: 'muezzin' })));
  });
});
