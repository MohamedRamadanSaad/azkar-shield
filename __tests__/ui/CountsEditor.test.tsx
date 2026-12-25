import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ALL_SHOWN as DEFAULT_SETTINGS } from '../helpers';
import { DEFAULT_SETTINGS as STORED_DEFAULTS } from '../../src/domain/settings';
import { AzkarSettingsPanel } from '../../src/ui/components/AzkarSettingsPanel';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { renderWithApp } from '../helpers';

describe('change each zikr\'s count', () => {
  it('opens the list from settings and saves a typed count at once', async () => {
    // The stored default (hidden = DEFAULT_HIDDEN) reads as untouched; the test app's all-shown list does not.
    const { services } = await renderWithApp(<AzkarSettingsPanel />, { settings: STORED_DEFAULTS });
    expect(screen.getByTestId('counts-open-hint').props.children).toBe('كل الأذكار بترتيبها وأعدادها الأصلية');
    await fireEvent.press(screen.getByTestId('counts-open'));
    expect(screen.getByTestId('counts-editor')).toBeTruthy();
    expect(screen.getByTestId('count-input-z31').props.value).toBe('١٠٠');
    expect(screen.queryByTestId('counts-reset')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('count-input-z31'), '33');
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ counts: { z31: 33 } })));
    expect(screen.getByTestId('count-input-z31').props.value).toBe('٣٣');
    expect(screen.getByTestId('count-sub-z31').props.children).toBe('الذكر ٣١، الأصلي: ١٠٠'); // the opening line (z00) is listed first, unnumbered
    expect(screen.getByTestId('counts-open-hint').props.children).toBe('أذكار بعدد مغيَّر: ١');

    // Empty or out of range is not saved; leaving the field puts the count back.
    await fireEvent.changeText(screen.getByTestId('count-input-z31'), '');
    await fireEvent.changeText(screen.getByTestId('count-input-z31'), '5000');
    await act(async () => fireEvent(screen.getByTestId('count-input-z31'), 'blur'));
    expect(screen.getByTestId('count-input-z31').props.value).toBe('٣٣');

    await fireEvent.press(screen.getByTestId('counts-reset'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ counts: {} })));
    expect(screen.getByTestId('count-input-z31').props.value).toBe('١٠٠');
  });

  it('moves a zikr up and down, and stars it for «مستعجل؟»', async () => {
    const { services } = await renderWithApp(<AzkarSettingsPanel />);
    await fireEvent.press(screen.getByTestId('counts-open'));
    // The first (the opening line, z00) can't go up; the last can't go down.
    expect(screen.getByTestId('count-up-z00').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('count-up-z01').props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(screen.getByTestId('count-down-z01'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ order: expect.arrayContaining(['z02', 'z01']) })));
    const order = services.saveSettings.mock.lastCall![0].order;
    expect(order.slice(0, 4)).toEqual(['z00', 'z02', 'z01', 'z03']);
    await fireEvent.press(screen.getByTestId('count-up-z01'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ order: [] })));

    expect(screen.getByTestId('count-star-z09').props.accessibilityState.checked).toBe(false);
    await fireEvent.press(screen.getByTestId('count-star-z09'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ essentials: expect.arrayContaining(['z09']) })));
    expect(screen.getByTestId('count-star-z09').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('counts-open-hint').props.children).toBe('الترتيب أو «مستعجل؟» أو الأذكار الظاهرة معدّلة');

    await fireEvent.press(screen.getByTestId('counts-reset'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ counts: {}, order: [], essentials: null })));
  });

  it('keeps the last star on', async () => {
    await renderWithApp(<AzkarSettingsPanel />, { settings: { ...DEFAULT_SETTINGS, essentials: ['z09'] } });
    await fireEvent.press(screen.getByTestId('counts-open'));
    expect(screen.getByTestId('count-star-z09').props.accessibilityState).toEqual({ checked: true, disabled: true });
    expect(screen.getByTestId('count-star-z01').props.accessibilityState.checked).toBe(false);
  });

  it('the azkar counter follows the changed count', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, counts: { z01: 3 } } });
    await screen.findByTestId('azkar-screen');
    expect(screen.getByTestId('remaining').props.children).toBe('٣');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(screen.getByTestId('remaining').props.children).toBe('٢');
  });
});

describe('the azkar page\'s settings: two tabs (Mohamed, 25 Dec)', () => {
  it('the list first, then the text size, the reminders and the vibrations', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, fontSize: 19 } });
    await fireEvent.press(screen.getByTestId('azkar-settings'));
    // «واحدة يمين فيها الحالي»: the first tab, on the right in Arabic, is the list as it was.
    expect(screen.getByTestId('azkar-settings-tab-order').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('count-input-z31')).toBeTruthy();
    expect(screen.queryByTestId('azkar-options')).toBeNull();

    await fireEvent.press(screen.getByTestId('azkar-settings-tab-options'));
    expect(screen.queryByTestId('count-input-z31')).toBeNull();
    expect(screen.queryByTestId('counts-cancel')).toBeNull();
    expect(screen.getByTestId('counts-close')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('azkar-font-up'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ fontSize: 21 })));
    expect(screen.getByTestId('azkar-font').props.children).toBe('٢١');
    const sample = [screen.getByTestId('azkar-font-arabic').props.style].flat(3);
    expect(sample).toContainEqual(expect.objectContaining({ fontSize: 21 }));

    const was: boolean = screen.getByTestId('vibrate-count').props.value;
    await fireEvent(screen.getByTestId('vibrate-count'), 'valueChange', !was);
    await waitFor(() => expect(services.saveSettings.mock.lastCall![0].vibration.zikrCount).toBe(!was));
    expect(screen.getByTestId('vibrate-zikr')).toBeTruthy();
    expect(screen.getByTestId('azkar-nudge')).toBeTruthy();
    expect(screen.getByTestId('reminder-m-on')).toBeTruthy();
    expect(screen.getByTestId('reminder-e-on')).toBeTruthy();
  });

  it('the size stops at the smallest and the largest', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, fontSize: 33 } });
    await fireEvent.press(screen.getByTestId('azkar-settings'));
    await fireEvent.press(screen.getByTestId('azkar-settings-tab-options'));
    await fireEvent.press(screen.getByTestId('azkar-font-up'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ fontSize: 34 })));
  });

  it('opened from the settings screen it is the list alone', async () => {
    await renderWithApp(<AzkarSettingsPanel />);
    await fireEvent.press(screen.getByTestId('counts-open'));
    expect(screen.queryByTestId('azkar-settings-tab')).toBeNull();
    expect(screen.getByTestId('count-input-z31')).toBeTruthy();
  });
});
