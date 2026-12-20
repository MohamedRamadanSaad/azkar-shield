/**
 * 4 Dec (Mohamed): a green/red power button beside each zikr in «إعدادات الأذكار». Red
 * switches the zikr off: it leaves the azkar, the strip and the widget, and the session
 * completes without it; nothing is deleted, and the last zikr on cannot be switched off.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_HIDDEN, cleanHidden, toggleHidden, userAzkar } from '../../src/domain/azkarCounts';
import { essentialIndices, orderedIndices, visibleIndices } from '../../src/domain/essentials';
import { summarize } from '../../src/domain/progress';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { AzkarSettingsPanel } from '../../src/ui/components/AzkarSettingsPanel';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { renderWithApp } from '../helpers';

describe('إيقاف ذكر', () => {
  it('a hidden zikr keeps its index with repeat 0 and leaves every shown list', () => {
    const azkar = userAzkar({ counts: {}, essentials: null, hidden: ['z02'] });
    expect(azkar).toHaveLength(AZKAR.length);
    expect(azkar[1]).toMatchObject({ id: 'z02', repeat: 0, hidden: true, essential: false });
    expect(orderedIndices([], azkar)).not.toContain(1);
    expect(essentialIndices(azkar)).not.toContain(1);
    expect(visibleIndices(false, azkar)).toHaveLength(AZKAR.length - 1);
  });

  it('the session completes without it, and the totals leave it out', () => {
    const azkar = userAzkar({ counts: {}, essentials: null, hidden: ['z01'] });
    const counts = azkar.map((z) => z.repeat);
    const s = summarize({ buckets: { k: counts } } as never, 'k' as never, azkar);
    // Neither the switched-off zikr nor the opening line (z00, never counted) is in the totals.
    expect(s.total).toBe(AZKAR.length - 2);
    expect(s.complete).toBe(true);
    const none = summarize({ buckets: {} } as never, 'k' as never, azkar);
    expect(none.doneCount).toBe(0);
    expect(none.lit[0]).toBe(true);
  });

  it('never hides every zikr, and unknown ids are dropped', () => {
    expect(cleanHidden(['nope', 'z03', 'z03'])).toEqual(['z03']);
    expect(cleanHidden(AZKAR.map((z) => z.id))).toHaveLength(AZKAR.length - 1);
    expect(toggleHidden(['z03'], 'z03')).toEqual([]);
    expect(mergeSettings({ hidden: ['z05', 'x'] } as never).hidden).toEqual(['z05']);
  });

  it('the power button switches a zikr off and on, under «إعدادات الأذكار»', async () => {
    const { services } = await renderWithApp(<AzkarSettingsPanel />);
    expect(screen.getByText('إعدادات الأذكار')).toBeTruthy();
    expect(within(screen.getByTestId('azkar-settings')).getByTestId('counts-open')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('counts-open'));
    const power = screen.getByTestId('count-power-z04');
    expect(power.props.accessibilityState).toEqual({ checked: true, disabled: false });
    await fireEvent.press(power);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: ['z04', 'z00'] })));
    expect(screen.getByTestId('count-power-z04').props.accessibilityState.checked).toBe(false);
    expect(screen.getByTestId('count-sub-z04').props.children).toBe('متوقف، لا يظهر في الأذكار');
    expect(screen.getByTestId('count-star-z04').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('count-power-z04'));
    // The test app keeps the opening line (z00) off, as the 32 the screen tests were written for.
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: ['z00'] })));
  });

  it('«إظهار الكل» switches every zikr on, and off again to the book\'s default (Mohamed, 5 Dec)', async () => {
    const { services } = await renderWithApp(<AzkarSettingsPanel />, { settings: DEFAULT_SETTINGS });
    await fireEvent.press(screen.getByTestId('counts-open'));
    const box = await screen.findByTestId('counts-show-all');
    expect(box.props.accessibilityState).toEqual({ checked: false });
    expect(screen.getByTestId('counts-show-all-hint').props.children).toBe('الظاهر ٢٨ من ٣٣');
    await fireEvent.press(box);
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: [] })));
    expect(screen.getByTestId('counts-show-all').props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByTestId('counts-show-all-hint').props.children).toBe('الظاهر ٣٣ من ٣٣');
    await fireEvent.press(screen.getByTestId('counts-show-all'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: DEFAULT_HIDDEN })));
  });

  it('a tap on the title opens the zikr\'s text with its on/off button (Mohamed, 5 Dec)', async () => {
    const { services } = await renderWithApp(<AzkarSettingsPanel />);
    await fireEvent.press(screen.getByTestId('counts-open'));
    expect(screen.queryByTestId('counts-preview')).toBeNull();
    await fireEvent.press(screen.getByTestId('count-title-z09'));
    const pv = await screen.findByTestId('counts-preview');
    expect(within(pv).getByText('سيد الاستغفار')).toBeTruthy();
    expect(screen.getByTestId('counts-preview-arabic-text').props.children).toBe(AZKAR[8].text.m);
    expect(screen.getByTestId('counts-preview-state').props.children).toBe('يظهر في الأذكار');
    await fireEvent.press(screen.getByTestId('counts-preview-toggle'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: ['z09', 'z00'] })));
    expect(screen.getByTestId('counts-preview-state').props.children).toBe('متوقف');
    expect(within(pv).getByText('تشغيل الذكر')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('counts-preview-close'));
    expect(screen.queryByTestId('counts-preview')).toBeNull();
    expect(screen.getByTestId('count-power-z09').props.accessibilityState.checked).toBe(false);
  });

  it('«إلغاء» puts the azkar settings back as they were when the sheet opened; «تم» keeps them (Mohamed, 5 Dec)', async () => {
    const { services } = await renderWithApp(<AzkarSettingsPanel />, { settings: DEFAULT_SETTINGS });
    await fireEvent.press(screen.getByTestId('counts-open'));
    await screen.findByTestId('counts-editor');
    await fireEvent.press(screen.getByTestId('count-power-z09'));
    await fireEvent.press(screen.getByTestId('count-star-z04'));
    await waitFor(() => expect(services.saveSettings.mock.calls.at(-1)![0].hidden).toContain('z09'));
    await fireEvent.press(screen.getByTestId('counts-cancel'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: DEFAULT_HIDDEN, essentials: null })));
    expect(screen.queryByTestId('counts-editor')).toBeNull();
    // Re-open, change, and close with «تم»: the change stays.
    await fireEvent.press(screen.getByTestId('counts-open'));
    await screen.findByTestId('counts-editor');
    await fireEvent.press(screen.getByTestId('count-power-z09'));
    await fireEvent.press(screen.getByTestId('counts-close'));
    await waitFor(() => expect(services.saveSettings.mock.calls.at(-1)![0].hidden).toContain('z09'));
  });

  it('the last zikr on stays on', async () => {
    const all = AZKAR.map((z) => z.id).filter((id) => id !== 'z09');
    await renderWithApp(<AzkarSettingsPanel />, { settings: { ...DEFAULT_SETTINGS, hidden: all } });
    await fireEvent.press(screen.getByTestId('counts-open'));
    expect(screen.getByTestId('count-power-z09').props.accessibilityState).toEqual({ checked: true, disabled: true });
  });

  it('the azkar screen skips a hidden zikr', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, hidden: ['z01', 'z00'] } });
    await screen.findByTestId('azkar-screen');
    expect(screen.queryByText('الافتتاح')).toBeNull();
    expect(screen.queryByText('أول سورة البقرة')).toBeNull();
    expect(screen.getByText('آية الكرسي')).toBeTruthy();
  });
});
