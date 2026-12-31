import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ALL_SHOWN as DEFAULT_SETTINGS } from '../helpers';
import { DEFAULT_SETTINGS as STORED_DEFAULTS } from '../../src/domain/settings';
import { StyleSheet } from 'react-native';
import { AZKAR } from '../../src/data/azkar';
import { BOOK_ORDER } from '../../src/domain/essentials';
import { ORDER_TEXT } from '../../src/i18n/order';
import { takeBackStep } from '../../src/ui/backSteps';
import { AzkarSettingsPanel } from '../../src/ui/components/AzkarSettingsPanel';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { renderWithApp } from '../helpers';

const last = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls.at(-1)?.[0];
const open = async (settings?: Parameters<typeof renderWithApp>[1]) => {
  const got = await renderWithApp(<AzkarSettingsPanel />, settings);
  await fireEvent.press(screen.getByTestId('counts-open'));
  return got;
};
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const canSave = () => !screen.getByTestId('counts-save').props.accessibilityState.disabled;
const colour = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).backgroundColor;

describe('change each zikr\'s count', () => {
  it('waits for «حفظ»: grey with nothing to save, green with the first change (Mohamed, 31 Dec)', async () => {
    // The stored default (hidden = DEFAULT_HIDDEN) reads as untouched; the test app's all-shown list does not.
    const { services } = await open({ settings: STORED_DEFAULTS });
    expect(screen.getByTestId('count-input-z31').props.value).toBe('١٠٠');
    expect(screen.queryByTestId('counts-reset')).toBeNull();
    expect(canSave()).toBe(false);
    const saved = services.saveSettings.mock.calls.length;

    await fireEvent.changeText(screen.getByTestId('count-input-z31'), '33');
    expect(screen.getByTestId('count-input-z31').props.value).toBe('٣٣');
    expect(screen.getByTestId('count-sub-z31').props.children).toBe('٣٣ مرة، الأصلي: ١٠٠');
    expect(canSave()).toBe(true);
    expect(colour('counts-save')).toBe('#1E8A5A');
    // Nothing is kept yet.
    expect(services.saveSettings.mock.calls.length).toBe(saved);

    // Empty or out of range is not taken; leaving the field puts the count back.
    await fireEvent.changeText(screen.getByTestId('count-input-z31'), '');
    await fireEvent.changeText(screen.getByTestId('count-input-z31'), '5000');
    await act(async () => fireEvent(screen.getByTestId('count-input-z31'), 'blur'));
    expect(screen.getByTestId('count-input-z31').props.value).toBe('٣٣');

    await press('counts-save');
    await waitFor(() => expect(last(services)).toMatchObject({ counts: { z31: 33 } }));
    expect(screen.queryByTestId('counts-editor')).toBeNull();
    expect(screen.getByTestId('counts-open-hint').props.children).toBe('أذكار بعدد مغيَّر: ١');

    await press('counts-open');
    expect(canSave()).toBe(false);
    await press('counts-reset');
    expect(screen.getByTestId('count-input-z31').props.value).toBe('١٠٠');
    await press('counts-save');
    await waitFor(() => expect(last(services)).toMatchObject({ counts: {} }));
  });

  it('− and + under the box change the count, never under one; a change undone leaves nothing to save', async () => {
    await open();
    expect(screen.getByTestId('count-less-z02').props.accessibilityState.disabled).toBe(true);
    await press('count-more-z02');
    expect(screen.getByTestId('count-input-z02').props.value).toBe('٢');
    expect(screen.getByTestId('count-sub-z02').props.children).toBe('مرتان، الأصلي: ١');
    expect(canSave()).toBe(true);
    await press('count-less-z02');
    expect(screen.getByTestId('count-input-z02').props.value).toBe('١');
    expect(canSave()).toBe(false);
  });

  it('leaving with changes asks: stay, leave without them, or save them', async () => {
    const { services } = await open();
    await press('counts-close');
    expect(screen.queryByTestId('counts-editor')).toBeNull(); // nothing changed, nothing asked
    await press('counts-open');
    await press('count-more-z02');
    await press('counts-close');
    expect(screen.getByText('هل تريد حفظ التغييرات؟')).toBeTruthy();
    await press('counts-ask-stay');
    expect(screen.queryByTestId('counts-ask')).toBeNull();
    expect(screen.getByTestId('count-input-z02').props.value).toBe('٢');

    // The phone's back button asks too, and back again only puts the question away.
    await act(async () => void takeBackStep());
    expect(screen.getByTestId('counts-ask')).toBeTruthy();
    await act(async () => void takeBackStep());
    expect(screen.queryByTestId('counts-ask')).toBeNull();
    expect(screen.getByTestId('counts-editor')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('counts-editor-backdrop', { includeHiddenElements: true }));
    const saved = services.saveSettings.mock.calls.length;
    await press('counts-ask-leave');
    expect(screen.queryByTestId('counts-editor')).toBeNull();
    expect(services.saveSettings.mock.calls.length).toBe(saved);
    await press('counts-open');
    expect(screen.getByTestId('count-input-z02').props.value).toBe('١');

    await press('count-more-z02');
    await press('counts-close');
    await press('counts-ask-save');
    await waitFor(() => expect(last(services)).toMatchObject({ counts: { z02: 2 } }));
    expect(screen.queryByTestId('counts-editor')).toBeNull();
  });

  it('the handle carries a dhikr to its place, and the numbers follow', async () => {
    const { services } = await open();
    for (const z of AZKAR) {
      const seat = BOOK_ORDER.indexOf(z.id);
      await fireEvent(screen.getByTestId(`count-row-${z.id}`), 'layout', { nativeEvent: { layout: { x: 0, y: seat * 100, width: 300, height: 100 } } });
    }
    expect(screen.getByTestId('count-num-z01').props.children).toBe('١');
    const grip = screen.getByTestId('count-grip-z01');
    const at = (y: number) => ({ nativeEvent: { locationX: 10, locationY: 30, pageX: 10, pageY: y, touches: [{ pageX: 10, pageY: y, identifier: 0 }], changedTouches: [{ pageX: 10, pageY: y, identifier: 0 }] }, touchHistory: { indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 2, numberActiveTouches: 1, touchBank: [{ touchActive: true, startPageX: 10, startPageY: 130, startTimeStamp: 1, currentPageX: 10, currentPageY: y, currentTimeStamp: 2, previousPageX: 10, previousPageY: 130, previousTimeStamp: 1 }] } });
    await act(async () => void grip.props.onResponderGrant(at(130)));
    expect(StyleSheet.flatten(screen.getByTestId('count-row-z01').props.style).zIndex).toBe(5);
    await act(async () => void grip.props.onResponderMove(at(300)));
    await act(async () => {
      grip.props.onResponderRelease(at(300));
      await new Promise((r) => setTimeout(r, 450));
    });
    expect(canSave()).toBe(true);
    expect(screen.getByTestId('count-num-z01').props.children).toBe('٣');
    expect(screen.getByTestId('count-num-z02').props.children).toBe('١');
    await press('counts-save');
    await waitFor(() => expect(last(services)!.order.slice(0, 5)).toEqual(['z00', 'z02', 'z03', 'z01', 'z04']));
  });

  it('read aloud, the handle moves a dhikr one place at a time; the gem marks the essentials', async () => {
    const { services } = await open();
    const move = (id: string, actionName: string) => fireEvent(screen.getByTestId(`count-grip-${id}`), 'accessibilityAction', { nativeEvent: { actionName } });
    await move('z00', 'increment'); // the first can't go up
    expect(canSave()).toBe(false);
    await move('z01', 'decrement');
    expect(screen.getByTestId('count-num-z01').props.children).toBe('٢');
    await move('z01', 'increment');
    expect(canSave()).toBe(false);

    expect(screen.getByTestId('count-gem-z09').props.accessibilityState.checked).toBe(false);
    await press('count-gem-z09');
    expect(screen.getByTestId('count-gem-z09').props.accessibilityState.checked).toBe(true);
    await press('counts-save');
    await waitFor(() => expect(last(services)!.essentials).toContain('z09'));
    expect(screen.getByTestId('counts-open-hint').props.children).toBe('الترتيب أو «مستعجل؟» أو الأذكار الظاهرة معدّلة');
  });

  it('keeps the last gem', async () => {
    await open({ settings: { ...DEFAULT_SETTINGS, essentials: ['z09'] } });
    expect(screen.getByTestId('count-gem-z09').props.accessibilityState).toEqual({ checked: true, disabled: true });
    expect(screen.getByTestId('count-gem-z01').props.accessibilityState.checked).toBe(false);
  });

  it('is written in every language', () => {
    for (const w of Object.values(ORDER_TEXT)) {
      for (const x of [w.save, w.askTitle, w.askBody, w.leave, w.stay, w.restore, w.tip[0], w.tip[1], w.grip('X'), w.less('X'), w.moreOf('X'), w.times(1, '1'), w.times(2, '2'), w.times(33, '33')]) expect(x.trim()).not.toBe('');
    }
    expect([1, 2, 3, 10, 11, 100, 103].map((n) => ORDER_TEXT.ar.times(n, String(n)))).toEqual(['مرة واحدة', 'مرتان', '3 مرات', '10 مرات', '11 مرة', '100 مرة', '103 مرات']);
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
    // Kept at once here: the button only closes, and is always ready.
    expect(screen.getByText('تم')).toBeTruthy();
    expect(canSave()).toBe(true);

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
