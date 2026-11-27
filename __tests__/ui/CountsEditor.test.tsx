import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { AzkarSettingsPanel } from '../../src/ui/components/AzkarSettingsPanel';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { renderWithApp } from '../helpers';

describe('change each zikr\'s count', () => {
  it('opens the list from settings and saves a typed count at once', async () => {
    const { services } = await renderWithApp(<AzkarSettingsPanel />);
    expect(screen.getByTestId('counts-open-hint').props.children).toBe('كل الأذكار بأعدادها الأصلية');
    await fireEvent.press(screen.getByTestId('counts-open'));
    expect(screen.getByTestId('counts-editor')).toBeTruthy();
    expect(screen.getByTestId('count-input-z31').props.value).toBe('١٠٠');
    expect(screen.queryByTestId('counts-reset')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('count-input-z31'), '33');
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ counts: { z31: 33 } })));
    expect(screen.getByTestId('count-input-z31').props.value).toBe('٣٣');
    expect(screen.getByTestId('count-original-z31').props.children).toBe('الأصلي: ١٠٠');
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

  it('the azkar counter follows the changed count', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, counts: { z01: 3 } } });
    await screen.findByTestId('azkar-screen');
    expect(screen.getByTestId('remaining').props.children).toBe('٣');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(screen.getByTestId('remaining').props.children).toBe('٢');
  });
});
