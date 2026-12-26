import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INFO_ORDER, TAJWEED_EXPLAIN, TAJWEED_REFS } from '../../src/data/tajweedInfo';
import { JAZARIYYA, TUHFA } from '../../src/data/tajweedMatn';
import { FATIHA_TEXT, WORD_NOTES, WORD_NOTE_TEXT } from '../../src/data/tajweedNotes';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { bareWord, izharIn, matnVerse, sheetNotes, suraAyahOf, wordRules } from '../../src/domain/wordTajweed';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { renderWithApp } from '../helpers';

const ROOT = join(__dirname, '..', '..');
const mushaf = JSON.parse(readFileSync(join(ROOT, 'scripts', 'quran', 'mushaf.json'), 'utf8')) as { lines: { k: string; p?: [number, string][] }[] }[];
const full = new Map<number, string>();
for (const pg of mushaf) for (const l of pg.lines) if (l.k === 'txt') for (const [g, t] of l.p!) full.set(g, (full.get(g) ?? '') + t);
const { SURAS } = require('../../src/data/quranMeta') as { SURAS: { start: number }[] };
const gOf = (s: number, a: number) => SURAS[s - 1].start + a - 1;
const LANGS = ['ar', 'en', 'fr', 'de', 'pt', 'ur'] as const;

describe('«تجويد الكلمة»: what the sheet says', () => {
  it('has an explanation in every language for every rule, and every verse it cites exists in the poems', () => {
    expect(TUHFA).toHaveLength(61);
    expect(JAZARIYYA).toHaveLength(109);
    for (const k of INFO_ORDER) {
      for (const l of LANGS) expect(TAJWEED_EXPLAIN[l][k].length).toBeGreaterThan(20);
      for (const r of TAJWEED_REFS[k]) expect(matnVerse(r)).not.toBeNull();
    }
    // The Tuhfa's second verse (dropped by the Shamela copy) is there: the numbers are the well-known ones.
    expect(TUHFA[1][0]).toContain('الْحَمْدُ لِلَّهِ');
    expect(matnVerse({ book: 'tuhfa', n: 47 })![0]).toContain('وَلاَزِمٌ');
    expect(matnVerse({ book: 'jazariyya', n: 70 })![0]).toContain('فَلَازِمٌ');
    for (const l of LANGS) for (const v of Object.values(WORD_NOTE_TEXT[l])) expect(v.length).toBeGreaterThan(20);
    for (const l of LANGS) expect(FATIHA_TEXT[l].general.length).toBeGreaterThan(40);
  });

  it('finds every hand note’s word in its ayah of the Complex’s text', () => {
    for (const n of WORD_NOTES) {
      const words = full.get(gOf(n.s, n.a))!.split(/[ \u00a0]/).map(bareWord);
      expect([`${n.s}:${n.a}`, words.includes(n.w)]).toEqual([`${n.s}:${n.a}`, true]);
    }
  });

  it('names the izhar the Complex marks: the nun with sukun before a throat letter, the stacked tanween, the mim with sukun, the moon lam', () => {
    expect(izharIn('مَنۡ', 'ءَامَنَ')).toEqual(['izhar_halqi']);
    expect(izharIn('عَلِيمٌ', 'حَكِيمٞ')).toEqual(['izhar_halqi']);
    expect(izharIn('عَلَيۡهِمۡ', 'وَلَا')).toEqual(['izhar_shafawi']);
    expect(izharIn('عَلَيۡهِمۡ', 'بِ')).toEqual([]);
    expect(izharIn('ٱلۡحَمۡدُ').sort()).toEqual(['izhar_shafawi', 'lam_qamariyya']);
    expect(wordRules([{ text: 'ٱلۡحَمۡدُ', runs: [[0, 1, 15]] }])).toEqual(['hamzat_wasl', 'izhar_shafawi', 'lam_qamariyya']);
  });

  it('gives Hafs’s two ways in «ضعف» (ar-Rum 54), the opening of Maryam, and the oval zero', () => {
    expect(suraAyahOf(gOf(30, 54))).toEqual([30, 54]);
    expect(sheetNotes(gOf(30, 54), [{ text: 'ضَعۡفٖ' }]).notes).toEqual(['daf']);
    const maryam = sheetNotes(gOf(19, 1), [{ text: 'كٓهيعٓصٓ\u00a0۝١' }]);
    expect(maryam.fatiha).toBe('kaf');
    expect(maryam.uncoloured).toBe(false);
    expect(sheetNotes(gOf(18, 38), [{ text: 'لَّٰكِنَّا۠' }]).notes).toContain('alifZero');
    expect(sheetNotes(gOf(2, 62), [{ text: 'إِنَّ' }]).uncoloured).toBe(true);
  });
});

const withQuran = (patch: Partial<Settings['quran']>): Settings => ({ ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, ...patch } });
const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });

describe('«تجويد الكلمة» on the page (design أ)', () => {
  it('shows the hint once, opens the sheet on a long press with the rules, the verses and the footer, and adds the next word', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withQuran({ tajweed: true }) });
    await layout();
    const word = await screen.findByTestId('ayah-1');
    // The hint is in the ayah menu (a plain touch still opens the menu, not the sheet), never over the page.
    await fireEvent.press(word);
    expect(await screen.findByTestId('word-tajweed-hint')).toBeTruthy();
    expect(screen.queryByTestId('word-tajweed-footer')).toBeNull();
    await fireEvent.press(screen.getByTestId('ayah-menu-backdrop'));
    await fireEvent(word, 'longPress');
    await screen.findByTestId('word-tajweed');
    expect(screen.getByText('تجويد الكلمة')).toBeTruthy();
    // ٱلۡحَمۡدُ: the moon lam and the mim with sukun, not coloured, named in words with their verses.
    expect(screen.getByTestId('word-tajweed-rule-lam_qamariyya')).toBeTruthy();
    expect(screen.getByTestId('word-tajweed-rule-izhar_shafawi')).toBeTruthy();
    expect(screen.getByTestId('word-tajweed-ref-tuhfa-24')).toBeTruthy();
    expect(screen.getByText(/تحفة الأطفال، للجمزوري، البيت ٢٤/)).toBeTruthy();
    expect(screen.getByText('لِلاَمِ أَلْ حَالاَنِ قَبْلَ الأَحْرُفِ')).toBeTruthy();
    expect(screen.getByTestId('word-tajweed-footer')).toBeTruthy();
    expect(screen.getByText(/ترقيم د\. أيمن رشدي سويد/)).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('word-tajweed-ayah')).toBeTruthy());
    await waitFor(() => expect((services.saveSettings.mock.calls.at(-1)![0] as Settings).quran.tajweedHint).toBe(true));
    await fireEvent.press(screen.getByTestId('word-tajweed-next'));
    expect(screen.getByTestId('word-tajweed-single')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('word-tajweed-close'));
    await waitFor(() => expect(screen.queryByTestId('word-tajweed-footer')).toBeNull());
  });

  it('opens on both words when the rule is between them («مِن قَبۡلِكَ», البقرة ٤: the ikhfa is the nun’s), from either word, with «الكلمة وحدها»', async () => {
    await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withQuran({ tajweed: true }) });
    await layout();
    await screen.findAllByTestId(/^ayah-/);
    // A word on the page, its drawn text maybe lengthened with tatweels (kashida).
    const onPage = (w: string) => new RegExp(`^[\\s\\u00a0]*${[...w].join('[\\u0640\\u200d]*')}[\\s\\u00a0]*$`);
    const word = screen.getAllByText(onPage('قَبۡلِكَ'))[0];
    await fireEvent(word, 'longPress');
    await screen.findByTestId('word-tajweed-pair');
    // Both words, the two lines under the nun and the qaf (the Text path underlines the marked words).
    expect(screen.getByTestId('word-tajweed-arabic-word-marked-0')).toBeTruthy();
    expect(screen.getByTestId('word-tajweed-arabic-word-marked-1')).toBeTruthy();
    // On the Text path the lines mark whole words (Islamic review, 20 Dec): solid under «مِن», dots under «قَبۡلِكَ».
    expect(screen.getByTestId('word-tajweed-arabic-word-marked-0').props.children).toBeUndefined();
    expect(React.Children.count(screen.getByTestId('word-tajweed-arabic-word-marked-1').props.children)).toBeGreaterThan(1);
    expect(screen.getByText('الكلمة التي فيها الحكم')).toBeTruthy();
    expect(screen.getByText('كلمة السبب')).toBeTruthy();
    expect(screen.getByTestId('word-tajweed-pair-between').props.children).toBe('بين كلمتين، عند الوصل');
    expect(screen.getByText(/النون الساكنة في «مِن»، وبعدها القاف في «قَبۡلِكَ»؛ فتُخفى النونُ عند الوصل بغنة مقدارها حركتان\./)).toBeTruthy();
    expect(screen.getByTestId('word-tajweed-rule-ikhfa')).toBeTruthy();
    expect(screen.getByTestId('word-tajweed-ref-tuhfa-14')).toBeTruthy();
    expect(screen.queryByTestId('word-tajweed-pair-pause')).toBeNull();
    // «الكلمة وحدها»: the word pressed, alone, with «الكلمتان معًا» to go back.
    await fireEvent.press(screen.getByTestId('word-tajweed-pair-single'));
    expect(screen.queryByTestId('word-tajweed-pair')).toBeNull();
    expect(screen.getByTestId('word-tajweed-prev')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('word-tajweed-pair-both'));
    expect(await screen.findByTestId('word-tajweed-pair')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('word-tajweed-close'));
    await waitFor(() => expect(screen.queryByTestId('word-tajweed-footer')).toBeNull());
    // The other word, «مِن», opens the same pair.
    const min = screen.getAllByText(onPage('مِن'));
    let opened = false;
    for (const m of min) {
      await fireEvent(m, 'longPress');
      if (screen.queryByText(/وبعدها القاف في «قَبۡلِكَ»/)) {
        opened = true;
        break;
      }
      if (screen.queryByTestId('word-tajweed-close')) await fireEvent.press(screen.getByTestId('word-tajweed-close'));
    }
    expect(opened).toBe(true);
  });

  it('opens nothing on a long press while the colours are off', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await fireEvent(await screen.findByTestId('ayah-1'), 'longPress');
    expect(screen.queryByTestId('word-tajweed-footer')).toBeNull();
    expect(screen.queryByTestId('word-tajweed-hint')).toBeNull();
  });
});
