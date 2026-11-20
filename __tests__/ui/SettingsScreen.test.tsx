import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { renderWithApp } from '../helpers';

describe('SettingsScreen', () => {
  it('shows each prayer with its alert mode selected', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('alert-fajr-adhan').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('alert-fajr-silent').props.accessibilityState.selected).toBe(false);
  });

  it('changes an alert, saves it and re-plans notifications', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    services.reschedule.mockClear();

    await fireEvent.press(screen.getByTestId('alert-isha-silent'));

    expect(screen.getByTestId('alert-isha-silent').props.accessibilityState.selected).toBe(true);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ alerts: expect.objectContaining({ isha: 'silent' }) }),
    ));
    expect(services.reschedule).toHaveBeenCalledTimes(1);
  });

  it('toggles the azkar reminders', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent(screen.getByTestId('morning-reminder'), 'valueChange', false);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ morningReminder: false, eveningReminder: true }),
    ));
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
    expect(screen.getByTestId('font-size').props.children).toBe('٢٤');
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

  it('previews a voice and stops it on the second tap or when switching', async () => {
    const onPreview = jest.fn();
    const onStop = jest.fn();
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={onPreview} onStopPreview={onStop} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('preview-tobar'));
    expect(onPreview).toHaveBeenLastCalledWith('tobar');
    expect(screen.getByLabelText('إيقاف نصر الدين طوبار')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('preview-surayhi'));
    expect(onPreview).toHaveBeenLastCalledWith('surayhi');
    await fireEvent.press(screen.getByTestId('preview-surayhi'));
    expect(onStop).toHaveBeenCalled();
    expect(screen.getByLabelText('استماع عبدالمجيد السريحي')).toBeTruthy();
  });

  it('stops any preview when leaving the screen', async () => {
    const onStop = jest.fn();
    const view = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={onStop} />);
    await screen.findByTestId('settings-screen');
    await view.unmount();
    expect(onStop).toHaveBeenCalled();
  });

  it('turns the special Fajr adhan off', async () => {
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent(screen.getByTestId('fajr-variant'), 'valueChange', false);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ fajrVariant: false })));
  });
});

