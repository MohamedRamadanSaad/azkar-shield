import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { AndroidWidget } from 'react-native-android-widget/src/AndroidWidget';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { renderWithApp } from '../helpers';

describe('SettingsScreen', () => {
  it('shows each prayer with its alert and voice, and opens its own settings from the gear', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    // Fajr has Sheikh Mohamed Omran's adhan; the other prayers are Ali Mulla's (Mohamed, 1 Jan).
    expect(screen.getByTestId('alert-summary-fajr').props.children).toBe('أذان فجر يوم نصر أكتوبر');
    expect(screen.getByTestId('alert-summary-asr').props.children).toBe('أذان، علي أحمد ملا');
    await fireEvent.press(screen.getByTestId('adhan-settings-fajr'));
    expect(screen.getByTestId('alert-fajr-adhan').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('alert-fajr-silent').props.accessibilityState.selected).toBe(false);
    // Its own sheet says the same, with the adhans that are Fajr's alone under their line.
    expect(screen.getByTestId('prayer-adhan-october').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('prayer-adhan-unified').props.accessibilityState.selected).toBe(false);
    expect(screen.getByTestId('prayer-adhan-fajr-line')).toBeTruthy();
    expect(screen.getByTestId('prayer-adhan-fajr')).toBeTruthy();
  });

  it('offers no Fajr adhan for another prayer', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('adhan-settings-asr'));
    expect(screen.getByTestId('prayer-adhan-unified').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('prayer-adhan-tobar')).toBeTruthy();
    for (const id of ['prayer-adhan-october', 'prayer-adhan-fajr', 'prayer-adhan-fajr-line']) expect(screen.queryByTestId(id)).toBeNull();
  });

  it('gives one prayer its own muezzin or file, and keeps the alarm before it apart', async () => {
    const file = { uri: 'file:///sounds/a.mp3', name: 'أذان المغرب' };
    const pickers = { ringtone: jest.fn(), file: jest.fn().mockResolvedValue(file) };
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} pickers={pickers} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('adhan-settings-asr'));
    await fireEvent.press(screen.getByTestId('prayer-adhan-surayhi'));
    await fireEvent.press(screen.getByTestId('prayer-adhan-save'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ prayerAdhan: expect.objectContaining({ asr: { source: 'muezzin', muezzin: 'surayhi' }, dhuhr: null }) }),
    ));
    expect(screen.getByTestId('alert-summary-asr').props.children).toBe('أذان، عبدالمجيد السريحي');

    await fireEvent.press(screen.getByTestId('adhan-settings-maghrib'));
    await fireEvent.press(screen.getByTestId('prayer-adhan-file'));
    await waitFor(() => expect(screen.getByTestId('prayer-adhan-file').props.accessibilityState.selected).toBe(true));
    await fireEvent.press(screen.getByTestId('prayer-adhan-save'));
    await waitFor(() => expect(screen.getByTestId('alert-summary-maghrib').props.children).toBe('أذان، أذان المغرب'));
    // The bell is still its own button.
    expect(screen.getByTestId('pre-alarm-maghrib')).toBeTruthy();
  });

  it('changes an alert, saves it and re-plans notifications', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    services.reschedule.mockClear();

    await fireEvent.press(screen.getByTestId('adhan-settings-isha'));
    await fireEvent.press(screen.getByTestId('alert-isha-silent'));
    expect(screen.getByTestId('alert-isha-silent').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('prayer-adhan-save'));
    expect(screen.getByTestId('alert-summary-isha').props.children).toBe('صامت');
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ alerts: expect.objectContaining({ isha: 'silent' }) }),
    ));
    expect(services.reschedule).toHaveBeenCalledTimes(1);
  });

  it('sets each azkar reminder: on/off, after the start or before the end, and the minutes', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    // On by default, 20 minutes before Maghrib (Mohamed, 20 Dec).
    expect(screen.getByTestId('reminder-e-on').props.value).toBe(true);
    expect(screen.getByTestId('reminder-e-when').props.children).toBe('قبل المغرب بـ٢٠ دقيقة');
    await fireEvent.press(screen.getByTestId('reminder-e-anchor-after'));
    await fireEvent.press(screen.getByTestId('reminder-e-minutes-down'));
    await waitFor(() => expect(screen.getByTestId('reminder-e-when').props.children).toBe('بعد العصر بـ١٥ دقيقة'));
    expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ reminders: expect.objectContaining({ e: { on: true, anchor: 'after', minutes: 15 } }) }));
    await fireEvent(screen.getByTestId('reminder-m-on'), 'valueChange', false);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ reminders: expect.objectContaining({ m: expect.objectContaining({ on: false }) }) })));
    expect(screen.queryByTestId('reminder-m-anchor')).toBeNull();
  });

  it('sets the sunrise alert (no adhan) and whether the widget shows it', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.queryByTestId('alert-sunrise-adhan')).toBeNull();
    await fireEvent.press(screen.getByTestId('alert-sunrise-vibrate'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ sunrise: { alert: 'vibrate', showInWidget: false } })));
    expect(screen.getByTestId('sunrise-in-widget').props.value).toBe(false);
    await fireEvent(screen.getByTestId('sunrise-in-widget'), 'valueChange', true);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ sunrise: { alert: 'vibrate', showInWidget: true } })));
  });

  it('has three separate vibration switches, all on by default', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    for (const id of ['vibrate-adhan', 'vibrate-notifications', 'vibrate-zikr', 'vibrate-count']) expect(screen.getByTestId(id).props.value).toBe(true);
    expect(screen.getByText('اهتزاز قوي يُحَسّ حتى في الوضع الصامت')).toBeTruthy();
    await fireEvent(screen.getByTestId('vibrate-notifications'), 'valueChange', false);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ vibration: { adhan: true, notifications: false, zikrDone: true, zikrCount: true } })));
  });

  it('updates the location from the device', async () => {
    const onRequestLocation = jest.fn(async () => ({ latitude: 21.42, longitude: 39.82, label: 'مكة' }));
    await renderWithApp(<SettingsScreen onRequestLocation={onRequestLocation} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('refresh-location'));
    await waitFor(() => expect(screen.getByTestId('location-label').props.children).toBe('مكة'));
    expect(screen.queryByTestId('location-error')).toBeNull();
  });

  it('explains when the location cannot be found', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn(async () => null)} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('refresh-location'));
    expect(await screen.findByTestId('location-error')).toBeTruthy();
    expect(screen.getByTestId('location-label').props.children).toBe('الرياض');
  });

  it('changes the reading font size within limits', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('font-up'));
    expect(screen.getByTestId('font-size').props.children).toBe('٢٥');
    for (let i = 0; i < 10; i++) await fireEvent.press(screen.getByTestId('font-up'));
    expect(screen.getByTestId('font-size').props.children).toBe('٣٤');
    for (let i = 0; i < 20; i++) await fireEvent.press(screen.getByTestId('font-down'));
    expect(screen.getByTestId('font-size').props.children).toBe('١٦');
  });

  it('selects a muezzin and saves it', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('muezzin-mulla').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('muezzin-abdulbasit'));
    expect(screen.getByTestId('muezzin-abdulbasit').props.accessibilityState.selected).toBe(true);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ muezzin: 'abdulbasit' })));
    expect(services.reschedule).toHaveBeenLastCalledWith(expect.objectContaining({ muezzin: 'abdulbasit' }), expect.any(Date));
  });

  it('keeps the Fajr adhans in a section of their own under a line, and what is chosen there is Fajr\u2019s alone (Mohamed, 1 Jan)', async () => {
    const onPreview = jest.fn();
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={onPreview} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('fajr-adhans-line').props.accessibilityLabel).toBe('أذان الفجر');
    // They are not among the voices of every prayer.
    expect(screen.queryByTestId('muezzin-october')).toBeNull();
    expect(screen.queryByTestId('muezzin-fajr')).toBeNull();
    // The October one is Fajr's from the start; «كالمؤذن المختار» says what Fajr would be: for Ali Mulla, the recording that was there.
    expect(screen.getByTestId('fajr-adhan-october').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('fajr-adhan-same'));
    expect(screen.getByTestId('fajr-adhan-same').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('alert-summary-fajr').props.children).toBe('أذان للفجر');
    expect(screen.getByTestId('fajr-adhan-same-voice').props.children).toBe('أذان للفجر');
    expect(screen.getByTestId('fajr-adhan-october').props.accessibilityLabel).toBe('أذان فجر يوم نصر أكتوبر، الشيخ محمد عمران، مصر');
    expect(screen.getByTestId('fajr-adhan-fajr').props.accessibilityLabel).toBe('أذان للفجر، المسجد الحرام، مكة المكرمة');

    await fireEvent.press(screen.getByTestId('fajr-adhan-october'));
    expect(screen.getByTestId('fajr-adhan-october').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('fajr-adhan-same').props.accessibilityState.selected).toBe(false);
    // Fajr alone changed: the voice of the other prayers is as it was.
    expect(screen.getByTestId('muezzin-mulla').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('alert-summary-fajr').props.children).toBe('أذان فجر يوم نصر أكتوبر');
    expect(screen.getByTestId('alert-summary-asr').props.children).toBe('أذان، علي أحمد ملا');
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ muezzin: 'mulla', prayerAdhan: expect.objectContaining({ fajr: { source: 'muezzin', muezzin: 'october' }, asr: null }) })));

    // It is heard before it is chosen.
    await fireEvent.press(screen.getByTestId('preview-october'));
    expect(onPreview).toHaveBeenCalledWith('october', 'أذان فجر يوم نصر أكتوبر', expect.any(Function));

    // Another voice for every prayer leaves Fajr's own adhan alone; «كالمؤذن المختار» gives Fajr back to the voice.
    await fireEvent.press(screen.getByTestId('muezzin-tobar'));
    expect(screen.getByTestId('fajr-adhan-october').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('fajr-adhan-same-voice').props.children).toBe('نصر الدين طوبار');
    await fireEvent.press(screen.getByTestId('fajr-adhan-same'));
    expect(screen.getByTestId('alert-summary-fajr').props.children).toBe('أذان، نصر الدين طوبار');
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ muezzin: 'tobar', prayerAdhan: expect.objectContaining({ fajr: null }) })));
  });

  it('previews a voice and stops it on the second tap or when switching', async () => {
    const onPreview = jest.fn();
    const onStop = jest.fn();
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={onPreview} onStopPreview={onStop} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('preview-tobar'));
    expect(onPreview).toHaveBeenLastCalledWith('tobar', 'نصر الدين طوبار', expect.any(Function));
    expect(screen.getByLabelText('إيقاف نصر الدين طوبار')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('preview-surayhi'));
    expect(onPreview).toHaveBeenLastCalledWith('surayhi', 'عبدالمجيد السريحي', expect.any(Function));
    await fireEvent.press(screen.getByTestId('preview-surayhi'));
    expect(onStop).toHaveBeenCalled();
    expect(screen.getByLabelText('استماع عبدالمجيد السريحي')).toBeTruthy();
    // Heard to its end, it can be heard again; the end of one does not stop another.
    await fireEvent.press(screen.getByTestId('preview-tobar'));
    const end = onPreview.mock.lastCall![2] as () => void;
    await act(async () => end());
    expect(screen.getByLabelText('استماع نصر الدين طوبار')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('preview-surayhi'));
    await act(async () => end());
    expect(screen.getByLabelText('إيقاف عبدالمجيد السريحي')).toBeTruthy();
  });

  it('stops any preview when leaving the screen', async () => {
    const onStop = jest.fn();
    const view = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={onStop} />);
    await screen.findByTestId('settings-screen');
    await view.unmount();
    expect(onStop).toHaveBeenCalled();
  });

  it('has no Fajr-variant switch, no short-tone voice and no upload wording', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.queryByTestId('fajr-variant')).toBeNull();
    expect(screen.queryByTestId('muezzin-chime')).toBeNull();
    expect(screen.queryByText(/رفعته/)).toBeNull();
    expect(screen.getByTestId('muezzin-qassas')).toBeTruthy();
    expect(screen.getByText('محمد مروان قصاص')).toBeTruthy();
  });

  it('switches language, appearance and colour theme', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('appearance-dark'));
    await fireEvent.press(screen.getByTestId('theme-navy-ivory'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ appearance: 'dark', themeId: 'navy-ivory' })));
    expect(screen.getByTestId('theme-navy-ivory').props.accessibilityState.selected).toBe(true);
    // The five languages are tiles, each with its flag and its own name.
    expect(screen.getByTestId('language-ar').props.accessibilityState.selected).toBe(true);
    for (const id of ['en', 'fr', 'de', 'pt', 'ur']) expect(screen.getByTestId(`language-${id}`)).toBeTruthy();
    expect(screen.getByText('Português')).toBeTruthy();
    expect(screen.getByText('\u{1F1F8}\u{1F1E6}')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('language-en'));
    expect(await screen.findByText('Adhan voice')).toBeTruthy();
    expect(screen.getByTestId('language-en').props.accessibilityState.selected).toBe(true);
    expect(screen.getByText('Mohammed Marwan Qassas')).toBeTruthy();
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ language: 'en' })));
  });

  it('labels the short alert as takbir and explains it', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('alert-sunrise-notify')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('adhan-settings-fajr'));
    expect(screen.getByTestId('alert-fajr-notify')).toBeTruthy();
    expect(screen.getAllByText('تكبير').length).toBe(2); // the sheet's prayer + sunrise
    expect(screen.getByText(/أول تكبيرتين/)).toBeTruthy();
  });

  it('picks a Riyadh district manually and keeps Umm al-Qura', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('choose-place'));
    await fireEvent.changeText(screen.getByTestId('place-search'), 'اشبيليه');
    expect(screen.queryByTestId('place-jeddah')).toBeNull();
    await fireEvent.press(screen.getByTestId('place-ry-ishbiliyah'));
    await waitFor(() => expect(screen.getByTestId('location-label').props.children).toBe('إشبيلية'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({
      method: 'ummalqura',
      location: expect.objectContaining({ placeId: 'ry-ishbiliyah', latitude: 24.788 }),
    })));
  });

  it('picking an Egyptian city switches to the Egyptian method', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('choose-place'));
    await fireEvent.changeText(screen.getByTestId('place-search'), 'القاهرة');
    const cairo = screen.getAllByTestId(/^place-eg-|^place-cairo/)[0];
    await fireEvent.press(cairo);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ method: 'egyptian' })));
    expect(screen.getByTestId('method-name').props.children).toBe('الهيئة المصرية العامة للمساحة');
    expect(screen.getByTestId('method-angles').props.children).toBe('الفجر ١٩٫٥°، العشاء ١٧٫٥°');
  });

  it('picking a French city switches to France 1 (12°), a German one to Germany', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('choose-place'));
    await fireEvent.changeText(screen.getByTestId('place-search'), 'Paris');
    await fireEvent.press(screen.getByTestId('place-paris'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ method: 'france12' })));
    await fireEvent.press(screen.getByTestId('choose-place'));
    await fireEvent.changeText(screen.getByTestId('place-search'), 'München');
    await fireEvent.press(screen.getByTestId('place-munich'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ method: 'germany' })));
    expect(screen.getByTestId('method-angles').props.children).toBe('الفجر ١٨°، العشاء ١٧°');
  });

  it('shows "no results" for an unknown place and can use GPS from the picker', async () => {
    const onRequestLocation = jest.fn(async () => ({ latitude: 30.04, longitude: 31.23, label: 'الزمالك', method: 'egyptian' as const }));
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={onRequestLocation} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('choose-place'));
    await fireEvent.changeText(screen.getByTestId('place-search'), 'xyz');
    expect(screen.getByTestId('place-empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('place-gps'));
    await waitFor(() => expect(screen.getByTestId('location-label').props.children).toBe('الزمالك'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ method: 'egyptian' })));
  });

  it('changes the calculation method directly', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('method-angles').props.children).toBe('الفجر ١٨٫٥°، العشاء بعد المغرب بـ٩٠ دقيقة');
    await fireEvent.press(screen.getByTestId('method'));
    expect(screen.getByTestId('method-ummalqura').props.accessibilityState.selected).toBe(true);
    // The whole list is offered, each with its angles.
    expect(screen.getByTestId('method-turkey')).toBeTruthy();
    expect(screen.getByTestId('method-france18')).toHaveTextContent('الفجر ١٨°، العشاء ١٨°', { exact: false });
    await fireEvent.press(screen.getByTestId('method-egyptian'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ method: 'egyptian' })));
    expect(screen.getByTestId('method-name').props.children).toBe('الهيئة المصرية العامة للمساحة');
  });

  it('adjusts a prayer by minutes and re-plans the adhan', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('offset-maghrib').props.children).toBe('٠');
    await fireEvent.press(screen.getByTestId('offset-maghrib-up'));
    await fireEvent.press(screen.getByTestId('offset-maghrib-up'));
    expect(screen.getByTestId('offset-maghrib').props.children).toBe('+٢ د');
    await fireEvent.press(screen.getByTestId('offset-fajr-down'));
    expect(screen.getByTestId('offset-fajr').props.children).toBe('−١ د');
    await waitFor(() => expect(services.reschedule).toHaveBeenLastCalledWith(
      expect.objectContaining({ offsets: expect.objectContaining({ maghrib: 2, fajr: -1 }) }),
      expect.any(Date),
    ));
  });

  it('closes the picker without changing anything', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('choose-place'));
    await fireEvent.press(screen.getByTestId('place-close'));
    expect(screen.getByTestId('location-label').props.children).toBe('الرياض');
  });

  it('picks the colour of the background pattern, or none', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('bg-tone-gold').props.accessibilityState.selected).toBe(true);
    for (const id of ['green', 'blue', 'rose', 'grey', 'off']) expect(screen.getByTestId(`bg-tone-${id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bg-tone-blue'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ backgroundTone: 'blue' })));
    await fireEvent.press(screen.getByTestId('bg-tone-off'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ backgroundTone: 'off' })));
  });

  it('switches the widget theme and refreshes the widgets', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    // The dark or light choice belongs to «الأساسي».
    await fireEvent.press(screen.getByTestId('widget-style-base'));
    expect((await screen.findByTestId('widget-theme-dark')).props.accessibilityState.selected).toBe(true);
    services.updateWidgets.mockClear();
    await fireEvent.press(screen.getByTestId('widget-theme-light'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetTheme: 'light' })));
    await waitFor(() => expect(services.updateWidgets).toHaveBeenLastCalledWith(expect.objectContaining({ look: expect.objectContaining({ theme: 'light' }) })));
  });

  it('«الودجتات»: a look for all the widgets, the background opacity and what they show, each redrawing them (Mohamed, 20 Dec 23:14)', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('widget-style-auto').props.accessibilityState.selected).toBe(true);
    services.updateWidgets.mockClear();
    await fireEvent.press(screen.getByTestId('widget-style-navy'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetStyle: 'navy' })));
    await waitFor(() => expect(services.updateWidgets).toHaveBeenLastCalledWith(expect.objectContaining({ look: expect.objectContaining({ id: 'navy' }) })));
    // The dark or light choice belongs to «الأساسي»: hidden for the other looks.
    expect(screen.queryByTestId('widget-theme-dark')).toBeNull();
    expect(screen.getByTestId('widget-opacity').props.children).toBe('٠٪');
    await fireEvent.press(screen.getByTestId('widget-opacity-up'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetOpacity: 0.9 })));
    await fireEvent(screen.getByTestId('widget-show-seconds'), 'valueChange', false);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetShow: expect.objectContaining({ seconds: false }) })));
    await fireEvent(screen.getByTestId('widget-show-date'), 'valueChange', false);
    await waitFor(() => expect(services.updateWidgets).toHaveBeenLastCalledWith(expect.objectContaining({ show: expect.objectContaining({ date: false, seconds: false }) })));
  });

  it('«رسم الطقس في الخلفية»: on by default, under the temperature, switched off it redraws the widgets without it (Mohamed, 21 Dec)', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    const sw = screen.getByTestId('widget-show-mark');
    expect(sw.props.value).toBe(true);
    expect(screen.getByText('رسم الطقس في الخلفية')).toBeTruthy();
    services.updateWidgets.mockClear();
    await fireEvent(sw, 'valueChange', false);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetShow: expect.objectContaining({ mark: false, temp: true }) })));
    await waitFor(() => expect(services.updateWidgets).toHaveBeenLastCalledWith(expect.objectContaining({ show: expect.objectContaining({ mark: false }) })));
  });

  it('«شفافية الخلفية»: the percent is the transparency, «+» clears the background, every tap counts and redraws (Mohamed, 21 Dec 07:33)', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    const value = () => screen.getByTestId('widget-opacity').props.children;
    const off = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;
    const alphaOf = (look: { from: string }) => Number(/,\s*([\d.]+)\)$/.exec(look.from)![1]);
    expect(value()).toBe('٠٪');
    expect(off('widget-opacity-down')).toBe(true);
    expect(off('widget-opacity-up')).toBe(false);
    expect(screen.getByTestId('widget-opacity-up').props.accessibilityLabel).toBe('خلفية أشف');
    expect(screen.getByTestId('widget-opacity-down').props.accessibilityLabel).toBe('خلفية أعتم');
    const shownUp = ['١٠٪', '٢٠٪', '٣٠٪', '٤٠٪', '٥٠٪', '٦٠٪'];
    const storedUp = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4];
    let lastAlpha = 1;
    for (let i = 0; i < 6; i++) {
      services.updateWidgets.mockClear();
      await fireEvent.press(screen.getByTestId('widget-opacity-up'));
      expect(value()).toBe(shownUp[i]);
      await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetOpacity: storedUp[i] })));
      // Each change redraws the widgets with the new value: more transparency, a clearer background.
      await waitFor(() => expect(services.updateWidgets).toHaveBeenCalled());
      const snap = services.updateWidgets.mock.calls[services.updateWidgets.mock.calls.length - 1][0];
      expect(alphaOf(snap.look)).toBeLessThan(lastAlpha);
      lastAlpha = alphaOf(snap.look);
    }
    expect(off('widget-opacity-up')).toBe(true);
    expect(off('widget-opacity-down')).toBe(false);
    // At the end the clearer step is off, not a silent tap.
    await fireEvent.press(screen.getByTestId('widget-opacity-up'));
    expect(value()).toBe('٦٠٪');
    // Quick taps back down, one after another with no wait for a redraw between them: none is lost.
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('widget-opacity-down'));
    await waitFor(() => expect(value()).toBe('٠٪'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetOpacity: 1 })));
    await waitFor(() => expect(alphaOf(services.updateWidgets.mock.calls[services.updateWidgets.mock.calls.length - 1][0].look)).toBeGreaterThan(lastAlpha));
    expect(off('widget-opacity-down')).toBe(true);
    // And quick taps up again.
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('widget-opacity-up'));
    await waitFor(() => expect(value()).toBe('٣٠٪'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetOpacity: 0.7 })));
  });

  it('«شفافية الخلفية»: both previews draw each new step clearer than the one before, and back', async () => {
    const trees: { props: { backgroundColor?: string; backgroundGradient?: { from: string } } }[] = [];
    const spy = jest.spyOn(AndroidWidget, 'createPreview').mockImplementation((tree) => {
      trees.push(tree as (typeof trees)[number]);
      return Promise.resolve({ base64Image: 'x', clickableAreas: [], collectionAreas: [] });
    });
    // The previews are drawn on Android only.
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
      await screen.findByTestId('settings-screen');
      const alpha = (t: (typeof trees)[number]) => parseInt((t.props.backgroundGradient?.from ?? t.props.backgroundColor)!.slice(1, 3), 16);
      // The two previews (the dashboard and the wide prayer widget) render after each change.
      const lastTwo = async (before: number) => {
        await waitFor(() => expect(trees.length).toBeGreaterThanOrEqual(before + 2));
        return trees.slice(-2).map(alpha);
      };
      const start = await lastTwo(0);
      let prev = start;
      for (let i = 0; i < 6; i++) {
        const n = trees.length;
        await fireEvent.press(screen.getByTestId('widget-opacity-up'));
        const now = await lastTwo(n);
        now.forEach((a, k) => expect(a).toBeLessThan(prev[k]));
        prev = now;
      }
      for (let i = 0; i < 6; i++) {
        const n = trees.length;
        await fireEvent.press(screen.getByTestId('widget-opacity-down'));
        const now = await lastTwo(n);
        now.forEach((a, k) => expect(a).toBeGreaterThan(prev[k]));
        prev = now;
      }
      // Back at 0%: the very background it started with.
      expect(prev).toEqual(start);
    } finally {
      os.restore();
      spy.mockRestore();
    }
  });

  it('the widget text size: quick taps all count, the ends are off, each change redraws', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    const value = () => screen.getByTestId('widget-font').props.children;
    const off = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;
    for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByTestId('widget-font-up'));
    await waitFor(() => expect(value()).toBe('١٤٠٪'));
    expect(off('widget-font-up')).toBe(true);
    await waitFor(() => expect(services.updateWidgets).toHaveBeenLastCalledWith(expect.objectContaining({ font: 1.4 })));
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('widget-font-down'));
    await waitFor(() => expect(value()).toBe('٨٠٪'));
    expect(off('widget-font-down')).toBe(true);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetFont: 0.8 })));
    await waitFor(() => expect(services.updateWidgets).toHaveBeenLastCalledWith(expect.objectContaining({ font: 0.8 })));
  });

  it('sets the widget text size on its own, from 80% to 140%, and redraws the widgets', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('widget-font').props.children).toBe('١٠٠٪');
    services.updateWidgets.mockClear();
    await fireEvent.press(screen.getByTestId('widget-font-up'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ widgetFont: 1.1 })));
    await waitFor(() => expect(services.updateWidgets).toHaveBeenLastCalledWith(expect.objectContaining({ font: 1.1 })));
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('widget-font-up'));
    expect(screen.getByTestId('widget-font').props.children).toBe('١٤٠٪');
    for (let i = 0; i < 9; i++) await fireEvent.press(screen.getByTestId('widget-font-down'));
    expect(screen.getByTestId('widget-font').props.children).toBe('٨٠٪');
  });

  it('warns when exact alarms are blocked, and re-plans the adhan once allowed', async () => {
    const exactAlarms = { check: jest.fn(async () => false), request: jest.fn(async () => true) };
    const { services } = await renderWithApp(
      <SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} exactAlarms={exactAlarms} />,
    );
    expect(await screen.findByTestId('exact-alarm-warning')).toBeTruthy();
    services.reschedule.mockClear();
    await fireEvent.press(screen.getByTestId('exact-alarm-warning-allow'));
    await waitFor(() => expect(screen.queryByTestId('exact-alarm-warning')).toBeNull());
    expect(exactAlarms.request).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(services.reschedule).toHaveBeenCalled());
  });

  it('shows no warning when exact alarms are allowed', async () => {
    const exactAlarms = { check: jest.fn(async () => true), request: jest.fn() };
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} exactAlarms={exactAlarms} />);
    await screen.findByTestId('settings-screen');
    await waitFor(() => expect(exactAlarms.check).toHaveBeenCalled());
    expect(screen.queryByTestId('exact-alarm-warning')).toBeNull();
  });
});

describe('privacy policy and website links', () => {
  it('opens the public privacy policy and the official website', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Linking } = require('react-native');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PRIVACY_POLICY_URL } = require('../../src/ui/screens/SettingsScreen');
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('privacy-policy'));
    expect(open).toHaveBeenCalledWith(PRIVACY_POLICY_URL);
    expect(PRIVACY_POLICY_URL).toBe('https://sabil-elmomneen.org/apps/muslim-shield/privacy.html');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { WEBSITE_URL } = require('../../src/ui/screens/SettingsScreen');
    await fireEvent.press(screen.getByTestId('official-website'));
    expect(open).toHaveBeenLastCalledWith('https://sabil-elmomneen.org/apps/muslim-shield');
    expect(WEBSITE_URL).toBe('https://sabil-elmomneen.org/apps/muslim-shield');
    open.mockRestore();
  });
});

describe('the Friday Kahf reminder in settings', () => {
  it('is on at 9 by default, its time can change, and it can be switched off', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('kahf-on').props.value).toBe(true);
    expect(screen.getByTestId('kahf-time-540').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('kahf-time-420'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ kahf: { on: true, minute: 420 } })));
    await fireEvent(screen.getByTestId('kahf-on'), 'valueChange', false);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ kahf: { on: false, minute: 420 } })));
    expect(screen.queryByTestId('kahf-time')).toBeNull();
  });
});

describe('«صامت وقت الصلاة» (25 Dec)', () => {
  it('is off at first; turned on, its two choices show and are saved', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.queryByTestId('silence-after')).toBeNull();
    await fireEvent(screen.getByTestId('silence-on'), 'valueChange', true);
    expect(screen.getByTestId('silence-after-5').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('silence-lasts-45'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ silence: { on: true, after: 5, lasts: 45 } })));
  });
});
