import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { ALIKE, findDhikr, foldWords, spell } from '../../src/domain/findDhikr';
import { listIndices, orderedIndices } from '../../src/domain/essentials';
import { allAzkar, changedSlots, cleanOwn, dropOwn, putOwn, shortName, titleName } from '../../src/domain/own';
import { userAzkar } from '../../src/domain/azkarCounts';
import { createProgressReducer, EMPTY_PROGRESS, sanitizeProgress, summarize } from '../../src/domain/progress';
import { mergeSettings } from '../../src/domain/settings';
import { OWN_TEXT } from '../../src/i18n/own';
import * as tashkeel from '../../src/services/tashkeel';
import { AzkarSettingsPanel } from '../../src/ui/components/AzkarSettingsPanel';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { ALL_SHOWN as DEFAULT_SETTINGS, renderWithApp } from '../helpers';

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const MINE = { name: 'دعاء للوالدين', text: 'اللَّهُمَّ ارْحَمْ وَالِدَيَّ', count: 2, when: 'both' as const, essential: false, off: false };
const last = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls.at(-1)?.[0];

describe('the azkar the user adds (Mohamed, 31 Dec)', () => {
  it('keep their slots, and what is not one of them is dropped', () => {
    const two = putOwn(putOwn([], MINE), { ...MINE, name: 'ثان', text: 'نص ثان' });
    expect(two.map((d) => d?.id)).toEqual(['u1', 'u2']);
    const one = dropOwn(two, 'u1');
    expect(one.map((d) => d?.id ?? null)).toEqual([null, 'u2']);
    expect(putOwn(one, MINE).map((d) => d?.id)).toEqual(['u1', 'u2']);
    expect(changedSlots(two, one)).toEqual([0]);
    expect(dropOwn(one, 'u2')).toEqual([]);
    expect(cleanOwn([{ text: ' ' }, { text: 'سبحان الله', count: 9999, when: 'x' }, 7])).toEqual([null, expect.objectContaining({ id: 'u2', name: 'سبحان الله', count: 1000, when: 'both', off: false })]);
    expect(cleanOwn('x')).toEqual([]);
    expect(mergeSettings({ own: [MINE] } as never).own[0]).toMatchObject({ id: 'u1', count: 2 });
    expect(shortName('اللَّهُمَّ ارْحَمْ وَالِدَيَّ كَمَا رَبَّيَانِي')).toBe('اللهم ارحم والدي كما');
    expect(titleName('الذِّكْرُ بَعْدَ الفَرَاغِ مِنَ الوُضُوءِ')).toBe('الذكر بعد الفراغ من الوضوء');
    expect(titleName('كلمة '.repeat(20)).length).toBeLessThanOrEqual(40);
  });

  it('stand in the reader where he put them, in the sessions he chose, and stay out of the book’s lists', () => {
    const s = { ...DEFAULT_SETTINGS, own: putOwn(putOwn([], MINE), { ...MINE, text: 'صباحي', when: 'm' }) };
    const [u1, u2] = [AZKAR.length, AZKAR.length + 1];
    expect(orderedIndices([], allAzkar(s, 'm')).slice(-2)).toEqual([u1, u2]);
    expect(orderedIndices([], allAzkar(s, 'e'))).not.toContain(u2);
    expect(listIndices(['u1', 'z02'], allAzkar(s)).slice(0, 3)).toEqual([AZKAR.findIndex((z) => z.id === 'z00'), u1, AZKAR.findIndex((z) => z.id === 'z02')]);
    expect(orderedIndices(['u1', 'z02'], userAzkar(s))).not.toContain(u1);
    expect(allAzkar(s, 'm')).toBe(allAzkar(s, 'm'));
  });

  it('are counted for the day, beside counts kept before them', () => {
    const reducer = createProgressReducer(AZKAR);
    const at = AZKAR.length + 1;
    const before = reducer(EMPTY_PROGRESS, { type: 'tap', key: 'm:2026-12-31', index: 1 });
    expect(before.buckets['m:2026-12-31']).toHaveLength(AZKAR.length);
    const after = reducer(before, { type: 'tap', key: 'm:2026-12-31', index: at, max: 2 });
    expect(after.buckets['m:2026-12-31'][at]).toBe(1);
    expect(after.buckets['m:2026-12-31'][1]).toBe(1);
    expect(sanitizeProgress(after, AZKAR).buckets['m:2026-12-31'][at]).toBe(1);
    expect(reducer(after, { type: 'tap', key: 'm:2026-12-31', index: AZKAR.length + 20, max: 2 })).toBe(after);
    // The book's own summary does not see it.
    expect(summarize(after, 'm:2026-12-31', AZKAR).doneCount).toBe(1);
  });

  it('a dhikr of حصن المسلم is found through its mistakes, and a dua of one’s own is not taken for another', () => {
    expect(findDhikr('سبحانك الهم وبحمدك اشهد ان لا اله الا انت استغفرك واتوب اليك')?.text).toContain('أَسْتَغْفِرُكَ وَأَتُوبُ إِلَيْكَ');
    expect(findDhikr('اللهم اني اعوز بك من الخبس والخبائس')?.text).toContain('الخُبْثِ وَالخَبَائِثِ');
    expect(findDhikr('اللهم انت ربي لا اله الا انت خلقتني وانا عبدك وانا علي عهدك ووعدك مااستطعت اعوذ بك من شر ماصنعت ابوء لك بنعمتك علي وابوء بذنبي فاغفر لي فانه لا يغفر الذنوب الا انت')).toMatchObject({ from: 'azkar', title: 'سيد الاستغفار' });
    for (const own of ['اللهم اجعل ابني من الصالحين وارزقه حفظ كتابك', 'يا رب اشف امي وعافها من كل مرض', 'اللهم ارزقني زوجة صالحة وذرية طيبة', 'اللهم ارحم والدي كما ربياني صغيرا', 'سبحان']) expect(findDhikr(own)).toBeNull();
    expect(ALIKE).toBeGreaterThan(0.6);
    expect(foldWords('إِلَـٰهَ، الصَّلَاةَ')).toBe('اله الصلاه');
  });

  it('the letters people leave out are put right before the vowels, and no other letter changes', () => {
    expect(spell('اللهم انى اسالك العافيه فى الدنيا والاخره')).toBe('اللهم إني أسألك العافية في الدنيا والآخرة');
    expect(spell('اشهد ان لا اله الا الله')).toBe('أشهد أن لا إله إلا الله');
    for (const right of ['اللهم ارحم والدي كما ربياني صغيرا', 'يا رب ارحم أمي', 'اللهم اغفر لي وارحمني واهدني وارزقني', 'رب اجعلني مقيم الصلاة', 'اللهم انصر أهل غزة', 'اللهم افتح لي أبواب رحمتك']) expect(spell(right)).toBe(right);
    expect(spell('اللهم صل علي محمد')).toBe('اللهم صل على محمد');
    // Of himself after «أن» and «لا», and a verb that describes the word before it (his screenshot, 31 Dec).
    expect(spell('اللهم اني اعوذ بك من ان اشرك بك شيئا اعلمه واستغفرك لما لا اعلمه')).toBe('اللهم إني أعوذ بك من أن أشرك بك شيئا أعلمه وأستغفرك لما لا أعلمه');
    for (const right of ['لا إله إلا الله', 'لا اكراه في الدين', 'يا ربنا ارحمه', 'هذا ارحمه']) expect(spell(right)).toBe(right);
    expect(spell('الله اكبر، رب اعوذ بك، يا الله اصلح لي شاني، اللهم اعني')).toBe('الله أكبر، رب أعوذ بك، يا الله أصلح لي شأني، اللهم أعني');
    expect(spell('يا الله ارحم والدي')).toBe('يا الله ارحم والدي');
    expect(spell('الي الله، وتب علي')).toBe('إلى الله، وتب علي');
    for (const own of ['اللهم اجعل ابني من الصالحين وارزقه حفظ كتابك', 'اللهم ارحم والدي كما ربياني صغيرا', 'يا رب اشف امي وعافها من كل مرض، آمين']) expect(foldWords(spell(own))).toBe(foldWords(own));
  });

  it('only the same words come back from the service', async () => {
    const answer = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
    expect(await tashkeel.vowelled('رب اشرح لي', answer({ text: 'رَبِّ اشْرَحْ لِي' }))).toBe('رَبِّ اشْرَحْ لِي');
    expect(await tashkeel.vowelled('رب اشرح لي', answer({ text: 'رَبِّ اغْفِرْ لِي' }))).toBeNull();
    expect(await tashkeel.vowelled('رب اشرح لي', answer({}, false))).toBeNull();
    expect(await tashkeel.vowelled('رب', (async () => { throw new Error('offline'); }) as unknown as typeof fetch)).toBeNull();
    const sent: string[] = [];
    const long = Array.from({ length: 220 }, () => 'رب ارحم').join(' ');
    const echo = (async (_: string, o: { body: string }) => (sent.push(JSON.parse(o.body).text), { ok: true, json: async () => JSON.parse(o.body) })) as unknown as typeof fetch;
    expect(await tashkeel.vowelled(long, echo)).toBe(long);
    expect(sent.length).toBe(3);
    expect(Math.max(...sent.map((x) => x.length))).toBeLessThanOrEqual(tashkeel.TASHKEEL_MAX);
  });

  it('is written plain, vowelled, read, added at the end and saved', async () => {
    const spy = jest.spyOn(tashkeel, 'vowelled').mockResolvedValue('اللَّهُمَّ ارْحَمْ وَالِدَيَّ كَمَا رَبَّيَانِي صَغِيرًا');
    const { services } = await renderWithApp(<AzkarSettingsPanel />);
    await press('counts-open');
    await press('counts-add');
    expect(screen.getByTestId('new-add').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('new-typed'), 'اللهم ارحم والدي كما ربياني صغيرا');
    await press('new-vowels');
    await waitFor(() => expect(screen.getByTestId('new-check')).toBeTruthy());
    expect(screen.getByTestId('new-name').props.value).toBe('اللهم ارحم والدي كما');
    await fireEvent.changeText(screen.getByTestId('new-name'), 'دعاء للوالدين');
    await press('new-more');
    await press('new-gem');
    await press('new-add');
    expect(screen.queryByTestId('new-dhikr')).toBeNull();
    expect(screen.getByTestId('count-sub-u1').props.children).toBe('مرتان، أضفته أنت');
    await press('counts-save');
    await waitFor(() => expect(last(services)?.own).toEqual([expect.objectContaining({ id: 'u1', name: 'دعاء للوالدين', count: 2, essential: true, when: 'both' })]));
    spy.mockRestore();
  });

  it('known in حصن المسلم, its own text is offered first; refused, his words go to be vowelled', async () => {
    const spy = jest.spyOn(tashkeel, 'vowelled').mockResolvedValue(null);
    await renderWithApp(<AzkarSettingsPanel />);
    await press('counts-open');
    await press('counts-add');
    await fireEvent.changeText(screen.getByTestId('new-typed'), 'سبحانك الهم وبحمدك اشهد ان لا اله الا انت استغفرك واتوب اليك');
    await press('new-vowels');
    await waitFor(() => expect(screen.getByTestId('new-found')).toBeTruthy());
    expect(spy).not.toHaveBeenCalled();
    await press('new-found-no');
    await waitFor(() => expect(screen.getByTestId('new-offline')).toBeTruthy());
    await press('new-vowels');
    await waitFor(() => expect(screen.getByTestId('new-found')).toBeTruthy());
    await press('new-found-yes');
    expect(screen.getByTestId('new-checked')).toBeTruthy();
    expect(screen.getByTestId('new-text').props.children).toContain('أَسْتَغْفِرُكَ');
    spy.mockRestore();
  });

  it('is read and counted in its session, then changed and removed', async () => {
    const settings = { ...DEFAULT_SETTINGS, onboarded: true, own: putOwn([], MINE), order: ['u1'] };
    const app = await renderWithApp(<AzkarScreen initialKind="m" initialAt={AZKAR.length} />, { settings });
    expect(screen.getAllByText('دعاء للوالدين').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('kind-chip')[0]).toBeTruthy();
    expect(screen.getByTestId('remaining').props.children).toBe('٢');
    await press('tap-counter');
    expect(screen.getByTestId('remaining').props.children).toBe('١');
    await press('azkar-settings');
    await press('count-title-u1');
    await press('own-edit');
    expect(screen.getByTestId('new-typed').props.value).toBe(MINE.text);
    await act(async () => void fireEvent.press(screen.getByTestId('new-back')));
    await press('count-title-u1');
    await press('own-remove');
    expect(screen.queryByTestId('count-row-u1')).toBeNull();
    await press('counts-save');
    await waitFor(() => expect(last(app.services)?.own).toEqual([]));
  });

  it('is written in every language', () => {
    for (const w of Object.values(OWN_TEXT)) for (const x of Object.values(w)) expect((typeof x === 'function' ? (x as (a: string, b: string) => string)('A', '1') : x).trim()).not.toBe('');
  });
});
