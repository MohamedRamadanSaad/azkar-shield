import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TASMEE_BASE, TASMEE_MODEL, TASMEE_REFERENCE, TASMEE_VERIFIER } from '../../src/data/tasmeeModels';
import {
  addDone,
  addedBefore,
  applyEvents,
  ayatThisWeek,
  ayatToday,
  HOME_CARD_DAYS,
  homeCardOf,
  firstUndone,
  followedAyahs,
  progressOf,
  recitedSuras,
  suraDone,
  percentDone,
  releaseHold,
  promptHeld,
  promptedAyahs,
  ayahWords,
  cleanTasmee,
  countsOf,
  DEFAULT_TASMEE,
  EMPTY_LIVE,
  gOf,
  lookOf,
  mushafWord,
  nearWords,
  skeletonOf,
  recordTasmee,
  repeatedPlaces,
  twoWaysFits,
  TWO_WAYS,
  wordsBetween,
  type TasmeeEvent,
} from '../../src/domain/tasmee';
import { policyOf } from '../../src/services/tasmee';
import { wordIndexes } from '../../src/ui/mushaf/MushafPage';

// The helpers take the page's word (from 0) and send it as the engine does, counting from 1.
const pos = (surah: number, ayah: number, word: number, fromWord = 0, state: 'locked' | 'acquiring' = 'locked'): TasmeeEvent => ({
  type: 'position',
  state,
  observed: [{ word: { surah, ayah, word: word + 1 }, span: { start: { surah, ayah, word: fromWord + 1 }, end: { surah, ayah, word: word + 1 } } }],
});
const chk = (id: string, state: 'suspected' | 'confirmed' | 'resolved' | 'uncertain', errorClass: string, surah: number, ayah: number, word: number, due?: true): TasmeeEvent => ({
  type: 'checker',
  id,
  state,
  errorClass,
  location: { surah, ayah, word: word + 1 },
  ...(due ? { due } : {}),
});
// Al-Mulk: ayahs of 10, 14, 14 words (enough for these tests).
const MULK1 = gOf(67, 1);
const wordsOf = (g: number) => (g === MULK1 ? 10 : 14);
const range = { kind: 'range' as const, from: MULK1, to: MULK1 + 2 };

describe('«التسميع»: the engine files', () => {
  it('match the registry of the package the app ships', () => {
    const dir = join(__dirname, '../../node_modules/@tilawa/core');
    const reg = JSON.parse(readFileSync(join(dir, 'dist/models-v3.json'), 'utf8'));
    const lite = reg.tiers.find((x: { tier: string }) => x.tier === 'lite');
    expect(TASMEE_MODEL).toEqual({ key: `${lite.id}@${lite.version}/${lite.manifest.file}`, url: `${TASMEE_BASE}${lite.base}${lite.manifest.file}`, bytes: lite.bytes, sha256: lite.sha256 });
    const v = reg.verifier;
    expect(TASMEE_VERIFIER).toEqual({ key: `${v.id}@${v.version}/${v.file}`, url: `${TASMEE_BASE}${v.base}${v.file}`, bytes: v.bytes, sha256: v.sha256 });
    const defaults = readFileSync(join(dir, 'dist/defaults.js'), 'utf8');
    expect(defaults).toContain(`bytes: ${TASMEE_REFERENCE.bytes.toLocaleString('en').replace(/,/g, '_')}`);
    expect(defaults).toContain(TASMEE_REFERENCE.sha256);
    // The code and the v3 and v5 weights are MIT (the package's LICENSE and NOTICE).
    expect(readFileSync(join(dir, 'LICENSE'), 'utf8')).toMatch(/^MIT License/);
    expect(readFileSync(join(dir, 'NOTICE.md'), 'utf8')).toMatch(/MIT licence\]\(LICENSE\) covers Tilawa’s weights for the v5 word verifier .* both v3 trackers/);
  });

  it('asks only for the pronunciation kinds shown, and accepts every Hafs madd length', () => {
    // A mistake is decided 1.2 s after it, not the engine's 2.5 s (tasmee-lab, 20 Dec).
    expect(policyOf(false)).toEqual({ countSelfCorrections: false, confirm: { after: 'delay', ms: 1200 } });
    const p = policyOf(true) as { pronunciation: { classes: string[]; maddHarakat: Record<number, { min: number }> } };
    // Tafkhim is not asked for: on the lab's real recitations it was wrong far more than right (19 Dec).
    expect(p.pronunciation.classes.sort()).toEqual(['ghunna', 'long_vowel', 'madd_natural', 'missing_shadda', 'short_vowel', 'vowel_length']);
    expect(p.pronunciation.classes).not.toContain('qalqalah');
    expect(p.pronunciation.maddHarakat[2].min).toBe(4); // munfasil: 4 or 5
    expect(p.pronunciation.maddHarakat[5].min).toBe(2); // before a stop: 2, 4 or 6
    // What the note sheet says is not judged is not judged: the munfasil, the madd before a stop, the lin.
    const q = p.pronunciation as unknown as { maddShortByClass: Record<number, null>; articulatoryBelow: number };
    expect(q.maddShortByClass).toEqual({ 2: null, 5: null, 6: null });
    expect(q.articulatoryBelow).toBe(0.08);
  });
});

describe('«التسميع»: words', () => {
  it('maps the engine’s words (from 1) to the Complex’s (from 0), al-Hijr 7 included', () => {
    expect(mushafWord(67, 1, 1)).toEqual({ g: MULK1, w: 0 });
    expect(mushafWord(67, 1, 4)).toEqual({ g: MULK1, w: 3 });
    // «لَّوْ» (1) and «مَا» (2) are the Complex's «لَّوۡمَا» (0); «تَأْتِينَا» (3) is its second word.
    expect(mushafWord(15, 7, 1)).toEqual({ g: gOf(15, 7), w: 0 });
    expect(mushafWord(15, 7, 2)).toEqual({ g: gOf(15, 7), w: 0 });
    expect(mushafWord(15, 7, 3)).toEqual({ g: gOf(15, 7), w: 1 });
    expect(mushafWord(15, 7, 8)).toEqual({ g: gOf(15, 7), w: 6 });
  });

  it('counts words from 1, as the engine’s own reference does', () => {
    const ref = readFileSync(join(__dirname, '../../node_modules/@tilawa/core/dist/engine/reference.js'), 'utf8');
    expect(ref).toContain('word: i + 1');
    expect(readFileSync(join(__dirname, '../../node_modules/@tilawa/core/README.md'), 'utf8')).toMatch(/1-based word index/);
  });

  it('never goes past an ayah’s last word', () => {
    const all = wordsBetween({ g: MULK1, w: 8 }, { g: MULK1, w: 12 }, wordsOf);
    expect(all).toEqual([{ g: MULK1, w: 8 }, { g: MULK1, w: 9 }]);
  });

  it('counts an ayah’s words without the lone marks', () => {
    expect(ayahWords('تَبَٰرَكَ ٱلَّذِي بِيَدِهِ ٱلۡمُلۡكُ ۚ وَهُوَ')).toHaveLength(5);
  });

  it('places each token of a page in its ayah', () => {
    const lines = [
      [
        { g: 5, text: 'آخر' },
        { g: 5, text: 'كلمة\u00A0\u06DD٥' },
        { g: 6, text: 'أول' },
      ],
      [
        { g: 6, text: 'ۚ' },
        { g: 6, text: 'ثانية' },
      ],
    ];
    expect(wordIndexes(lines, (g) => (g === 5 ? 7 : 2), false)).toEqual([
      [5, 6, 0],
      [null, 1],
    ]);
  });
});

describe('«التسميع»: what the page shows', () => {
  it('lights what is read and hides what comes after, for memorisation', () => {
    const s = applyEvents(EMPTY_LIVE, [pos(67, 1, 3)], wordsOf, false);
    expect(lookOf(s, { g: MULK1, w: 0 }, range, true)).toBe('read');
    expect(lookOf(s, { g: MULK1, w: 3 }, range, true)).toBe('current');
    expect(lookOf(s, { g: MULK1, w: 4 }, range, true)).toBe('hidden');
    expect(lookOf(s, { g: MULK1, w: 4 }, range, false)).toBe('plain');
    // After the passage, «مراجعة الحفظ» keeps the text veiled (Mohamed, 19 Dec: the next page showed);
    // with the text shown, and before the passage, the page stays as it is.
    expect(lookOf(s, { g: MULK1 + 5, w: 0 }, range, true)).toBe('hidden');
    expect(lookOf(s, { g: MULK1 + 5, w: 0 }, range, false)).toBe('plain');
    expect(lookOf(s, { g: MULK1 - 1, w: 0 }, range, true)).toBe('plain');
  });

  it('does not move before the place is found', () => {
    const s = applyEvents(EMPTY_LIVE, [pos(67, 1, 3, 0, 'acquiring')], wordsOf, false);
    expect(s.current).toBeNull();
    expect(s.read.size).toBe(0);
    expect(s.tracking).toBe('acquiring');
  });

  it('shows a mistake once confirmed, and takes it down when corrected', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 5), chk('a', 'suspected', 'wrong_word', 67, 1, 2)], wordsOf, false);
    expect(lookOf(s, { g: MULK1, w: 2 }, range, true)).toBe('read');
    s = applyEvents(s, [chk('a', 'confirmed', 'wrong_word', 67, 1, 2)], wordsOf, false);
    // A different word stops the page there (20 Dec): veiled with the text hidden, marked with it shown.
    expect(lookOf(s, { g: MULK1, w: 2 }, range, true)).toBe('different');
    expect(lookOf(s, { g: MULK1, w: 2 }, range, false)).toBe('different');
    s = applyEvents(s, [chk('a', 'resolved', 'wrong_word', 67, 1, 2)], wordsOf, false);
    expect(lookOf(s, { g: MULK1, w: 2 }, range, true)).toBe('read');
  });

  it('shows an omission the reader read past as not heard, and an addition as a mark before the word', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 6), chk('o', 'suspected', 'omitted_word', 67, 1, 4, true), chk('x', 'confirmed', 'added_word', 67, 1, 5)], wordsOf, false);
    // Stopped there (19 Dec): veiled while hidden, tinted as not heard with the text shown.
    expect(lookOf(s, { g: MULK1, w: 4 }, range, true)).toBe('hidden');
    expect(lookOf(s, { g: MULK1, w: 4 }, range, false)).toBe('notHeard');
    expect(addedBefore(s, { g: MULK1, w: 5 })).toBe(true);
    // A word passed and not heard, with no note, still shows (the reader passed it).
    s = applyEvents(s, [chk('o', 'uncertain', 'omitted_word', 67, 1, 4)], wordsOf, false);
    expect(lookOf(s, { g: MULK1, w: 4 }, range, true)).toBe('read');
    expect(countsOf(s.notes.values())).toEqual({ different: 0, notHeard: 0, added: 1, pron: 0 });
  });

  it('shows pronunciation notes only when turned on, and only of the kinds chosen', () => {
    const ev = [pos(67, 1, 6), chk('p', 'confirmed', 'madd_natural', 67, 1, 2), chk('q', 'confirmed', 'qalqalah', 67, 1, 3), chk('r', 'confirmed', 'consonant_qaf_kaf', 67, 1, 4)];
    expect(applyEvents(EMPTY_LIVE, ev, wordsOf, false).notes.size).toBe(0);
    const on = applyEvents(EMPTY_LIVE, ev, wordsOf, true);
    expect([...on.notes.values()].map((n) => [n.kind, n.pron])).toEqual([['pron', 'madd']]);
  });

  // Event sequences the engine sent on real recitations (tasmee-lab, 19 Dec).
  it('shows none of what the engine only suspected on a clean recitation', () => {
    // Al-Fatiha by al-Husary: a wrong word suspected, then resolved; never shown, not even for a moment.
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 4), chk('w', 'suspected', 'wrong_word', 67, 1, 3)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
    s = applyEvents(s, [pos(67, 1, 8), chk('w', 'resolved', 'wrong_word', 67, 1, 3)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
    // An omission the engine could not judge ends uncertain: nothing stays.
    s = applyEvents(s, [chk('o', 'suspected', 'omitted_word', 67, 1, 9), chk('o', 'uncertain', 'omitted_word', 67, 1, 9)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
  });

  it('notes a passage left out on its first word, once due and again when confirmed', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 1), chk('k', 'suspected', 'skipped_passage', 67, 2, 2)], wordsOf, false, range);
    expect(s.notes.size).toBe(0);
    s = applyEvents(s, [pos(67, 2, 8), chk('k', 'suspected', 'skipped_passage', 67, 2, 2, true)], wordsOf, false, range);
    // Stopped at the passage left out (19 Dec): veiled until the reader goes back or carries on.
    expect(lookOf(s, { g: MULK1 + 1, w: 2 }, range, true)).toBe('hidden');
    s = releaseHold(s);
    expect(lookOf(s, { g: MULK1 + 1, w: 2 }, range, true)).toBe('notHeard');
    s = applyEvents(s, [chk('k', 'confirmed', 'skipped_passage', 67, 2, 2)], wordsOf, false, range);
    expect(countsOf(s.notes.values()).notHeard).toBe(1);
  });

  it('shows no tafkhim note, which the engine is no longer asked for', () => {
    const s = applyEvents(EMPTY_LIVE, [pos(67, 1, 2), chk('t', 'confirmed', 'tafkheem', 67, 1, 0)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
  });

  it('gives the two-ways paragraph only to a pronunciation note on a listed word', () => {
    // «ضعف» in al-Rum 54, three times (Islamic review, 19 Dec): the 5th, 10th and 17th words.
    expect(gOf(30, 54)).toBe(3462);
    expect([...TWO_WAYS].sort()).toEqual(['3462:16', '3462:4', '3462:9', '4771:6']);
    // al-Tur 37, «ٱلۡمُصَۣيۡطِرُونَ»: ṣād or sīn. Not al-Ghashiya 22 «بِمُصَيۡطِرٍ» (ṣād only on this route).
    expect(twoWaysFits({ kind: 'pron' }, { g: gOf(52, 37), w: 6 })).toBe(true);
    // The sīn may be heard as another word: «كلمة مختلفة» on it carries the paragraph too (Islamic review, 19 Dec).
    expect(twoWaysFits({ kind: 'different' }, { g: gOf(52, 37), w: 6 })).toBe(true);
    expect(twoWaysFits({ kind: 'notHeard' }, { g: gOf(52, 37), w: 6 })).toBe(false);
    expect(twoWaysFits({ kind: 'pron' }, { g: gOf(52, 37), w: 5 })).toBe(false);
    expect(twoWaysFits({ kind: 'pron' }, { g: gOf(88, 22), w: 2 })).toBe(false);
    for (const w of [4, 9, 16]) expect(twoWaysFits({ kind: 'pron' }, { g: gOf(30, 54), w })).toBe(true);
    // Mohamed, 19 Dec: a haraka note on «يُوقِنُونَ» showed a paragraph about the rāʾ.
    expect(twoWaysFits({ kind: 'pron' }, { g: gOf(2, 4), w: 11 })).toBe(false);
    expect(twoWaysFits({ kind: 'pron' }, { g: gOf(30, 54), w: 5 })).toBe(false);
    expect(twoWaysFits({ kind: 'added' }, { g: gOf(30, 54), w: 4 })).toBe(false);
  });

  it('notes an addition only inside the chosen passage', () => {
    // «صدق الله العظيم» after the last ayah: the engine names the next ayah's first word.
    const after = applyEvents(EMPTY_LIVE, [pos(67, 3, 13), chk('x', 'confirmed', 'added_word', 67, 4, 0)], wordsOf, false, range);
    expect(after.notes.size).toBe(0);
    const inside = applyEvents(EMPTY_LIVE, [pos(67, 2, 4, 0), chk('y', 'confirmed', 'added_word', 67, 2, 3)], wordsOf, false, range);
    expect(inside.notes.size).toBe(1);
  });

  // Mohamed, 20 Dec: «لقيت كلمات اتحط تحتها خط وأنا بسمع وأنا لسه موصلتش للآية».
  it('keeps a note on a word not reached yet aside, unseen, until the reader comes near it', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 2, 0), chk('d', 'confirmed', 'wrong_word', 67, 2, 5), chk('p', 'confirmed', 'madd_natural', 67, 2, 6)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
    expect(s.deferred.size).toBe(2);
    expect(s.hold).toBeNull();
    expect(lookOf(s, { g: MULK1 + 1, w: 5 }, range, false)).toBe('plain');
    // The engine takes one back before the reader gets there: it never shows.
    s = applyEvents(s, [chk('p', 'resolved', 'madd_natural', 67, 2, 6)], wordsOf, true, range);
    expect(s.deferred.size).toBe(1);
    // Not while the reader is still in the ayah before it, even at its end.
    s = applyEvents(s, [pos(67, 1, 9, 3)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
    // In its ayah but words before it: still unseen (Mohamed, 21 Dec: «علامة على كلمة لسه مقرتهاش في نفس الآية»).
    s = applyEvents(s, [pos(67, 2, 2, 0)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
    s = applyEvents(s, [pos(67, 2, 3, 0)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
    // Not even on the word just before it (Mohamed, 21 Dec: «تتمنع تمامًا»).
    s = applyEvents(s, [pos(67, 2, 4, 0)], wordsOf, true, range);
    expect(s.notes.size).toBe(0);
    // Once the reader has passed its word, the word itself not heard: it shows.
    s = applyEvents(s, [pos(67, 2, 6, 0)], wordsOf, true, range);
    expect([...s.notes.keys()]).toEqual(['d']);
    expect(s.deferred.size).toBe(0);
  });

  it('never stops on a word left out that the reader has not reached', () => {
    const s = applyEvents(EMPTY_LIVE, [pos(67, 1, 1, 0), chk('o', 'suspected', 'omitted_word', 67, 3, 2, true)], wordsOf, false, range);
    expect(s.hold).toBeNull();
    expect(s.notes.size).toBe(0);
  });

  it('takes back words the engine withdraws', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 3)], wordsOf, false);
    s = applyEvents(s, [{ type: 'position', state: 'locked', observed: [], withdrawn: [{ surah: 67, ayah: 1, word: 2 }] }], wordsOf, false);
    expect(s.read.has(`${MULK1}:1`)).toBe(false);
  });
});

// Mohamed, 19 Dec: «لما اعدي كلمات في الآية وأنساها بيكمل عادي، المفروض يقف ويعمل فيبريشن».
describe('«التسميع»: a word left out stops the page', () => {
  it('stops at the first word left out: nothing after it is lit, counted or unveiled', () => {
    // al-Mulk 2: the reader skips its 4th word (page word 3) and reads on to the 9th.
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 3, 1)], wordsOf, false, range);
    s = applyEvents(s, [pos(67, 2, 6, 5), chk('o', 'suspected', 'omitted_word', 67, 2, 3)], wordsOf, false, range);
    expect(s.hold).toEqual({ id: 'o', at: { g: MULK1 + 1, w: 3 }, kind: 'notHeard' });
    s = applyEvents(s, [pos(67, 2, 8, 5)], wordsOf, false, range);
    expect(s.current).toEqual({ g: MULK1 + 1, w: 2 });
    expect(s.furthest).toEqual({ g: MULK1 + 1, w: 2 });
    for (let w = 3; w <= 8; w++) {
      expect(s.read.has(`${MULK1 + 1}:${w}`)).toBe(false);
      expect(lookOf(s, { g: MULK1 + 1, w }, range, true)).toBe('hidden');
    }
    // With the text shown, the word left out is tinted; what follows stays plain, not lit.
    expect(lookOf(s, { g: MULK1 + 1, w: 3 }, range, false)).toBe('notHeard');
    expect(lookOf(s, { g: MULK1 + 1, w: 5 }, range, false)).toBe('plain');
  });

  it('goes on when the reader goes back to the word, dropping what was followed past it', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 3, 1)], wordsOf, false, range);
    s = applyEvents(s, [pos(67, 2, 6, 5), chk('o', 'suspected', 'omitted_word', 67, 2, 3)], wordsOf, false, range);
    s = applyEvents(s, [pos(67, 2, 3, 3)], wordsOf, false, range);
    expect(s.hold).toBeNull();
    expect(s.current).toEqual({ g: MULK1 + 1, w: 3 });
    expect(s.read.has(`${MULK1 + 1}:5`)).toBe(false);
    s = applyEvents(s, [chk('o', 'resolved', 'omitted_word', 67, 2, 3), pos(67, 2, 6, 3)], wordsOf, false, range);
    expect(s.read.has(`${MULK1 + 1}:5`)).toBe(true);
    expect(s.notes.size).toBe(0);
  });

  it('goes on, counting what was followed, when the engine drops the suspicion or the reader carries on', () => {
    const held = applyEvents(applyEvents(EMPTY_LIVE, [pos(67, 2, 3, 1)], wordsOf, false, range), [pos(67, 2, 8, 5), chk('o', 'suspected', 'omitted_word', 67, 2, 3)], wordsOf, false, range);
    const dropped = applyEvents(held, [chk('o', 'uncertain', 'omitted_word', 67, 2, 3)], wordsOf, false, range);
    expect(dropped.hold).toBeNull();
    expect(dropped.furthest).toEqual({ g: MULK1 + 1, w: 8 });
    expect(dropped.read.has(`${MULK1 + 1}:6`)).toBe(true);
    const carried = releaseHold(held);
    expect(carried.hold).toBeNull();
    expect(carried.current).toEqual({ g: MULK1 + 1, w: 8 });
    // One stop per place: the same place is not held again.
    const again = applyEvents(carried, [chk('p', 'suspected', 'omitted_word', 67, 2, 3)], wordsOf, false, range);
    expect(again.hold).toBeNull();
  });

  it('lets go when the engine finds a different word there rather than a word left out', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 2, 1), chk('k', 'suspected', 'skipped_passage', 67, 1, 3)], wordsOf, false, range);
    expect(s.hold?.at).toEqual({ g: MULK1, w: 3 });
    s = applyEvents(s, [pos(67, 1, 5, 4), chk('w', 'confirmed', 'wrong_word', 67, 1, 3)], wordsOf, false, range);
    expect(s.hold).toBeNull();
    expect(countsOf(s.notes.values()).different).toBe(1);
  });

  it('shows the word left out on request, and keeps it shown after the stop', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 3, 1)], wordsOf, false, range);
    s = applyEvents(s, [pos(67, 2, 6, 5), chk('o', 'suspected', 'omitted_word', 67, 2, 3)], wordsOf, false, range);
    s = promptHeld(s);
    expect(lookOf(s, { g: MULK1 + 1, w: 3 }, range, true)).toBe('notHeard');
    expect(lookOf(s, { g: MULK1 + 1, w: 4 }, range, true)).toBe('hidden');
    expect([...promptedAyahs(s)]).toEqual([MULK1 + 1]);
    s = releaseHold(s);
    expect(lookOf(s, { g: MULK1 + 1, w: 3 }, range, true)).toBe('notHeard');
    expect(cleanTasmee({ history: [{ at: 1, from: 5, to: 9, memo: 0, pron: 0, prompted: 2 }] }).history[0].prompted).toBe(2);
  });

  // Islamic review, 20 Dec: a word shown at a stop on a different word looks different, as the card and the bar say.
  it('shows a word stopped on as different with the different look, before and after the stop', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 4, 1)], wordsOf, false, range);
    s = applyEvents(s, [pos(67, 2, 6, 5), chk('w', 'confirmed', 'wrong_word', 67, 2, 4)], wordsOf, false, range);
    expect(s.hold?.kind).toBe('different');
    s = promptHeld(s);
    expect(lookOf(s, { g: MULK1 + 1, w: 4 }, range, true)).toBe('different');
    s = releaseHold(s);
    expect(lookOf(s, { g: MULK1 + 1, w: 4 }, range, true)).toBe('different');
  });

  // Mohamed, 20 Dec: «لو غلط في كلمة مش بيقف وبيكمل عادي، وأحيانًا بيقف».
  it('stops at a different word too, in both modes, until the reader reads it again or carries on', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 4, 1)], wordsOf, false, range);
    s = applyEvents(s, [pos(67, 2, 6, 5), chk('w', 'confirmed', 'wrong_word', 67, 2, 4)], wordsOf, false, range);
    expect(s.hold).toEqual({ id: 'w', at: { g: MULK1 + 1, w: 4 }, kind: 'different' });
    expect(s.furthest).toEqual({ g: MULK1 + 1, w: 4 });
    expect(s.read.has(`${MULK1 + 1}:5`)).toBe(false);
    expect(lookOf(s, { g: MULK1 + 1, w: 4 }, range, true)).toBe('different');
    expect(lookOf(s, { g: MULK1 + 1, w: 4 }, range, false)).toBe('different');
    expect(lookOf(s, { g: MULK1 + 1, w: 6 }, range, false)).toBe('plain');
    // Reading the word again lets go.
    const again = applyEvents(s, [pos(67, 2, 4, 4)], wordsOf, false, range);
    expect(again.hold).toBeNull();
    // «تابِع» lets go and counts what was followed meanwhile.
    expect(releaseHold(s).furthest).toEqual({ g: MULK1 + 1, w: 6 });
    // Not on a word Hafs reads in two correct ways (al-Tur 37, «ٱلۡمُصَۣيۡطِرُونَ»).
    const tur = { kind: 'range' as const, from: gOf(52, 37), to: gOf(52, 37) };
    const two = applyEvents(EMPTY_LIVE, [pos(52, 37, 7, 0), chk('t', 'confirmed', 'wrong_word', 52, 37, 6)], () => 10, false, tur);
    expect(two.hold).toBeNull();
    expect(two.notes.size).toBe(1);
  });

  it('never stops on a clean recitation, where the engine only suspects wrong words and resolves them', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 4, 1), chk('w', 'suspected', 'wrong_word', 67, 1, 3)], wordsOf, false, range);
    s = applyEvents(s, [chk('w', 'resolved', 'wrong_word', 67, 1, 3), pos(67, 1, 9, 1)], wordsOf, false, range);
    expect(s.hold).toBeNull();
    expect(s.furthest).toEqual({ g: MULK1, w: 9 });
  });
});

// Mohamed, 20 Dec: «احنا ما نعلمش على بعد الآية اللي … كان بيسمع فيها … احنا عارفين هو واقف عند ايه».
describe('«التسميع»: nothing is marked past the ayah the reader is in', () => {
  it('marks nothing when the engine jumps to the next ayah on a shared word, and goes on in order', () => {
    // al-Mulk 1 and 2 both have «الذي»: the engine may place the reader in 67:2 while they are still in 67:1.
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 4, 0)], wordsOf, false, range);
    s = applyEvents(s, [pos(67, 2, 0, 0), pos(67, 2, 1, 0)], wordsOf, false, range);
    expect(s.current).toEqual({ g: MULK1, w: 4 });
    expect(s.furthest).toEqual({ g: MULK1, w: 4 });
    for (let w = 0; w < 14; w++) {
      expect(s.read.has(`${MULK1 + 1}:${w}`)).toBe(false);
      expect(lookOf(s, { g: MULK1 + 1, w }, range, true)).toBe('hidden');
    }
    // The reader is heard going on in 67:1: that is followed, and the jump forgotten.
    s = applyEvents(s, [pos(67, 1, 9, 4)], wordsOf, false, range);
    expect(s.furthest).toEqual({ g: MULK1, w: 9 });
    expect(s.jump).toBeNull();
    // Then 67:2 from its first word, in order.
    s = applyEvents(s, [pos(67, 2, 3, 0)], wordsOf, false, range);
    expect(s.furthest).toEqual({ g: MULK1 + 1, w: 3 });
    expect(s.read.has(`${MULK1 + 1}:0`)).toBe(true);
  });

  it('still stops at an ayah left out whole, on its first word', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 9, 0)], wordsOf, false, range);
    // The reader goes from 67:1 to 67:3: nothing of 67:3 is marked while it is a jump.
    s = applyEvents(s, [pos(67, 3, 2, 0)], wordsOf, false, range);
    expect(s.furthest).toEqual({ g: MULK1, w: 9 });
    expect(s.read.has(`${MULK1 + 2}:0`)).toBe(false);
    s = applyEvents(s, [pos(67, 3, 6, 0), chk('k', 'suspected', 'skipped_passage', 67, 2, 0, true)], wordsOf, false, range);
    expect(s.hold).toEqual({ id: 'k', at: { g: MULK1 + 1, w: 0 }, kind: 'notHeard' });
    expect(s.current).toEqual({ g: MULK1, w: 9 });
    for (let w = 0; w < 14; w++) expect(lookOf(s, { g: MULK1 + 2, w }, range, true)).toBe('hidden');
    // «تابِع»: what was followed past it counts then.
    expect(releaseHold(s).furthest).toEqual({ g: MULK1 + 2, w: 6 });
  });

  it('keeps a note in the next ayah aside, even a word or two ahead, until the reader is in that ayah', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 1, 8, 0), chk('d', 'confirmed', 'wrong_word', 67, 2, 1)], wordsOf, false, range);
    expect(s.notes.size).toBe(0);
    expect(s.deferred.size).toBe(1);
    expect(s.hold).toBeNull();
    expect(lookOf(s, { g: MULK1 + 1, w: 0 }, range, false)).toBe('plain');
    s = applyEvents(s, [pos(67, 1, 9, 8)], wordsOf, false, range);
    expect(s.notes.size).toBe(0);
    // Its first word alone is not yet the reader in it (the engine runs a word ahead at an ayah's end); its second is.
    const alone = applyEvents({ ...s, deferred: new Map() }, [pos(67, 2, 0, 0)], wordsOf, false, range);
    expect(alone.furthest).toEqual({ g: MULK1, w: 9 });
    s = applyEvents(s, [pos(67, 2, 2, 0)], wordsOf, false, range);
    expect(s.read.has(`${MULK1 + 1}:0`)).toBe(true);
    expect([...s.notes.keys()]).toEqual(['d']);
    expect(s.deferred.size).toBe(0);
  });
});

// Mohamed, 20 Dec: «يومنون» said for «يُوقِنُونَ» (al-Baqarah 4) sent the place back to «يُؤۡمِنُونَ», and no stop came.
describe('«التسميع»: the engine going back', () => {
  // al-Mulk 2 stands in for al-Baqarah 4: its 2nd word «يُؤۡمِنُونَ», its 6th «يُوقِنُونَ», its 4th and 7th «أُنزِلَ».
  const TEXT: Record<string, string> = { [`${MULK1 + 1}:1`]: 'يُؤۡمِنُونَ', [`${MULK1 + 1}:5`]: 'يُوقِنُونَ', [`${MULK1 + 1}:3`]: 'أُنزِلَ', [`${MULK1 + 1}:6`]: 'أُنزِلَ' };
  const textOf = (w: { g: number; w: number }) => TEXT[`${w.g}:${w.w}`];

  it('tells words a reader may say one for the other from the same word twice', () => {
    expect(nearWords('يُؤۡمِنُونَ', 'يُوقِنُونَ')).toBe(true);
    expect(nearWords('أُنزِلَ', 'أُنزِلَ')).toBe(false);
    expect(nearWords('ٱلۡكِتَٰبُ', 'يُوقِنُونَ')).toBe(false);
    expect(skeletonOf('يُؤۡمِنُونَ')).toBe('يومنون');
  });

  it('stops on a word said in another’s place when the engine went back to a word close to it', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 4, 0)], wordsOf, false, range, textOf);
    s = applyEvents(s, [pos(67, 2, 1, 1)], wordsOf, false, range, textOf);
    // The place stays at the word expected.
    expect(s.current).toEqual({ g: MULK1 + 1, w: 4 });
    expect(s.hold).toBeNull();
    // The reader goes on past it: a different word there, stopped as when the engine confirms one.
    s = applyEvents(s, [pos(67, 2, 7, 6)], wordsOf, false, range, textOf);
    expect(s.hold).toEqual({ id: `sub:${MULK1 + 1}:5`, at: { g: MULK1 + 1, w: 5 }, kind: 'different' });
    expect(countsOf(s.notes.values()).different).toBe(1);
    expect(s.read.has(`${MULK1 + 1}:5`)).toBe(false);
    expect(s.read.has(`${MULK1 + 1}:6`)).toBe(false);
    expect(lookOf(s, { g: MULK1 + 1, w: 5 }, range, true)).toBe('different');
    expect(lookOf(s, { g: MULK1 + 1, w: 5 }, range, false)).toBe('different');
    // The engine judging it too leaves one note, and the stop stands.
    s = applyEvents(s, [chk('w', 'confirmed', 'wrong_word', 67, 2, 5)], wordsOf, false, range, textOf);
    expect(countsOf(s.notes.values()).different).toBe(1);
    expect(s.hold?.at).toEqual({ g: MULK1 + 1, w: 5 });
    // Saying the word again lets go.
    expect(applyEvents(s, [pos(67, 2, 5, 5)], wordsOf, false, range, textOf).hold).toBeNull();
  });

  it('finds it a word or two on, when the engine left the words before it unplaced', () => {
    // The lab, 20 Dec: «هُمۡ» unplaced, then «يومنون» for «يُوقِنُونَ».
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 3, 0)], wordsOf, false, range, textOf);
    s = applyEvents(s, [pos(67, 2, 1, 1)], wordsOf, false, range, textOf);
    s = applyEvents(s, [pos(67, 2, 7, 5)], wordsOf, false, range, textOf);
    expect(s.hold?.at).toEqual({ g: MULK1 + 1, w: 5 });
    expect(s.read.has(`${MULK1 + 1}:4`)).toBe(true);
    expect(s.furthest).toEqual({ g: MULK1 + 1, w: 4 });
  });

  it('follows a real repeat once the reader is heard going on from where they went back', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 8, 0)], wordsOf, false, range, textOf);
    s = applyEvents(s, [pos(67, 2, 0, 0), pos(67, 2, 1, 0)], wordsOf, false, range, textOf);
    expect(s.current).toEqual({ g: MULK1 + 1, w: 8 });
    s = applyEvents(s, [pos(67, 2, 2, 0)], wordsOf, false, range, textOf);
    expect(s.current).toEqual({ g: MULK1 + 1, w: 2 });
    s = applyEvents(s, [pos(67, 2, 5, 0)], wordsOf, false, range, textOf);
    expect(s.current).toEqual({ g: MULK1 + 1, w: 5 });
    s = applyEvents(s, [pos(67, 2, 11, 0)], wordsOf, false, range, textOf);
    expect(s.furthest).toEqual({ g: MULK1 + 1, w: 11 });
    expect(s.hold).toBeNull();
    expect(s.notes.size).toBe(0);
  });

  it('does not take the same word twice for a word said in another’s place', () => {
    let s = applyEvents(EMPTY_LIVE, [pos(67, 2, 5, 0)], wordsOf, false, range, textOf);
    // Expected the 7th, «أُنزِلَ»; the engine goes back to the 4th, also «أُنزِلَ», then on.
    s = applyEvents(s, [pos(67, 2, 3, 3)], wordsOf, false, range, textOf);
    s = applyEvents(s, [pos(67, 2, 8, 6)], wordsOf, false, range, textOf);
    expect(s.hold).toBeNull();
    expect(s.notes.size).toBe(0);
    expect(s.furthest).toEqual({ g: MULK1 + 1, w: 8 });
  });
});

describe('«التسميع»: what is kept on the phone', () => {
  it('cleans what it reads back', () => {
    expect(cleanTasmee(undefined)).toEqual(DEFAULT_TASMEE);
    expect(cleanTasmee({ hide: false, pron: true, ready: true, history: [{ at: 1, from: 5, to: 9, memo: 2, pron: 0 }, { at: 'x' }, { at: 2, from: 9, to: 5, memo: 0, pron: 0 }], weak: { '5:2': 3, bad: 1, '6:1': -1 } })).toEqual({
      hide: false,
      pron: true,
      ready: true,
      history: [{ at: 1, from: 5, to: 9, memo: 2, pron: 0 }],
      weak: { '5:2': 3 },
      record: 'ask',
      keepDays: 30,
      done: [],
      lastSura: 0,
      homeCard: true,
      buzz: true,
    });
    // Design أ (18 Dec): the recording choice, the days kept, the progress and the sura in progress.
    expect(
      cleanTasmee({ record: 'yes', keepDays: 7, done: [[10, 12], [11, 20], [30, 30], [5, 'x'], [9, 3]], lastSura: 2, history: [{ at: 1, from: 5, to: 9, memo: 2, pron: 0, id: 'tab', ms: 60000, rec: true, counts: { different: 1, notHeard: 1, added: 0, pron: 0 } }] }),
    ).toMatchObject({
      record: 'yes',
      keepDays: 7,
      done: [
        [10, 20],
        [30, 30],
      ],
      lastSura: 2,
      homeCard: true,
      history: [{ at: 1, from: 5, to: 9, memo: 2, pron: 0, id: 'tab', ms: 60000, rec: true, counts: { different: 1, notHeard: 1, added: 0, pron: 0 } }],
    });
    expect(cleanTasmee({ record: 'maybe', keepDays: 5, lastSura: 200 })).toMatchObject({ record: 'ask', keepDays: 30, lastSura: 0 });
  });

  it('records a tasmee and the places that recur, with no sound and no text', () => {
    const notes = [
      { id: 'a', kind: 'different' as const, at: { g: 5, w: 2 } },
      { id: 'b', kind: 'pron' as const, at: { g: 5, w: 3 }, pron: 'madd' as const },
    ];
    let t = recordTasmee(DEFAULT_TASMEE, 100, 5, 9, notes);
    t = recordTasmee(t, 200, 5, 9, notes.slice(0, 1));
    expect(t.history).toEqual([
      { at: 200, from: 5, to: 9, memo: 1, pron: 0, counts: { different: 1, notHeard: 0, added: 0, pron: 0 }, notes: [{ k: 'different', g: 5, w: 2 }] },
      {
        at: 100,
        from: 5,
        to: 9,
        memo: 1,
        pron: 1,
        counts: { different: 1, notHeard: 0, added: 0, pron: 1 },
        notes: [
          { k: 'different', g: 5, w: 2 },
          { k: 'pron', g: 5, w: 3, p: 'madd' },
        ],
      },
    ]);
    // With a kept recording: its id and length.
    const r = recordTasmee(DEFAULT_TASMEE, 300, 5, 9, [], { id: 'tq', ms: 61234.6, rec: true });
    expect(r.history[0]).toMatchObject({ id: 'tq', ms: 61235, rec: true });
    expect(repeatedPlaces(t)).toEqual([{ at: { g: 5, w: 2 }, times: 2 }]);
  });

  // «تفاصيل التسميع» (Mohamed, 20 Dec, design ب): the places are kept with the time to play each from.
  it('keeps the places in mushaf order, each with the time to play it from when the recording was kept', () => {
    const notes = [
      { id: 'b', kind: 'notHeard' as const, at: { g: 10, w: 11 } },
      { id: 'a', kind: 'different' as const, at: { g: 9, w: 6 } },
    ];
    const timeline = [
      [0, 9, 0],
      [5000, 9, 6],
      [24000, 10, 10],
      [26000, 11, 0],
    ] as const;
    const kept = recordTasmee(DEFAULT_TASMEE, 1, 9, 11, notes, { id: 'r', rec: true, timeline: timeline.map((x) => [...x] as [number, number, number]) });
    // A word not heard is never reached: its time is when the engine passed it; 1.5 s before, to hear where it was.
    expect(kept.history[0].notes).toEqual([
      { k: 'different', g: 9, w: 6, t: 3500 },
      { k: 'notHeard', g: 10, w: 11, t: 24500 },
    ]);
    // No recording kept: nothing to play, so no times.
    const plain = recordTasmee(DEFAULT_TASMEE, 1, 9, 11, notes, { timeline: timeline.map((x) => [...x] as [number, number, number]) });
    expect(plain.history[0].notes).toEqual([
      { k: 'different', g: 9, w: 6 },
      { k: 'notHeard', g: 10, w: 11 },
    ]);
  });

  it('reads back older records without places, and drops places that do not hold', () => {
    const t = cleanTasmee({
      history: [
        { at: 1, from: 9, to: 11, memo: 1, pron: 0 },
        { at: 2, from: 9, to: 11, memo: 1, pron: 0, notes: [] },
        { at: 3, from: 9, to: 11, memo: 2, pron: 1, notes: [{ k: 'different', g: 9, w: 6, t: 3500 }, { k: 'x', g: 9, w: 1 }, { k: 'pron', g: 10, w: 2, p: 'madd' }, { k: 'pron', g: 10, w: 3, p: 'tafkhim' }, { k: 'added', g: 99999, w: 0 }, 'bad'] },
      ],
    });
    expect(t.history[0]).not.toHaveProperty('notes');
    expect(t.history[1].notes).toEqual([]);
    expect(t.history[2].notes).toEqual([
      { k: 'different', g: 9, w: 6, t: 3500 },
      { k: 'pron', g: 10, w: 2, p: 'madd' },
      { k: 'pron', g: 10, w: 3 },
    ]);
  });
});

describe('«التسميع»: the progress (Mohamed, 18 Dec)', () => {
  // Al-Fatiha: 0–6; Al-Baqarah: 7–292.
  it('merges the ayahs recited and counts them by sura and over the Quran', () => {
    let done = addDone([], [0, 1, 2]);
    done = addDone(done, [3, 4, 5, 6, 7, 9]);
    expect(done).toEqual([
      [0, 7],
      [9, 9],
    ]);
    const p = progressOf(done);
    expect(p.suras).toBe(1);
    expect(p.ayat).toBe(9);
    // 9 of 6236 is 0.14%: shown «أقل من ١٪», never rounded up to 1% (Islamic review, 18 Dec).
    expect(p.percent).toBe(0);
    expect(p.underOne).toBe(true);
    expect(progressOf([[0, 99]])).toMatchObject({ percent: 1, underOne: false });
    expect(p.bySura).toEqual([
      { sura: 1, done: 7, of: 7 },
      { sura: 2, done: 2, of: 286 },
    ]);
    expect(progressOf([])).toMatchObject({ percent: 0, underOne: false });
    expect(progressOf([[0, 6235]])).toMatchObject({ suras: 114, percent: 100 });
  });

  // Mohamed, 19 Dec: «عاوز يظهر قرا كام في الميه منها»: what was recited, not what is left.
  it('says how much of a sura was recited, and where to go on', () => {
    expect(suraDone([[7, 149]], 2)).toEqual({ n: 143, of: 286, pct: 50 });
    expect(suraDone([[7, 7]], 2)).toEqual({ n: 1, of: 286, pct: null }); // 0.35%: «أقل من ١٪», never 0
    expect(suraDone([[7, 9]], 2)).toEqual({ n: 3, of: 286, pct: 1 });
    expect(suraDone([[7, 291]], 2)?.pct).toBe(99); // one ayah left never reads 100
    expect(suraDone([[7, 292]], 2)).toBeNull(); // complete
    expect(suraDone([], 2)).toBeNull(); // not started
    expect(percentDone(0, 7)).toBe(0);
    expect(percentDone(7, 7)).toBe(100);
    expect(firstUndone([[7, 10]], 2)).toBe(11);
    expect(firstUndone([[0, 6]], 1)).toBeNull();
  });

  it('counts an ayah only when the phone followed every word of it', () => {
    const read = new Set(['5:0', '5:1', '5:2', '6:0', '6:2']);
    expect(followedAyahs(read, 5, 6, () => 3)).toEqual([5]);
    expect(ayatThisWeek({ ...DEFAULT_TASMEE, history: [{ at: 6 * 864e5, from: 0, to: 6, memo: 0, pron: 0, hide: true }, { at: 0, from: 7, to: 9, memo: 0, pron: 0, hide: true }] }, 7.5 * 864e5)).toBe(7);
  });

  // Islamic review, 18 Dec: reading with the text shown is not tasmee: it never counts as recited
  // from memory, and records from before the two modes count for neither.
  it('counts the week and the day from memory only, and reading with the text apart', () => {
    const day = 864e5;
    const t = {
      ...DEFAULT_TASMEE,
      history: [
        { at: 6 * day, from: 0, to: 6, memo: 0, pron: 0, hide: true },
        { at: 6 * day + 1000, from: 7, to: 9, memo: 0, pron: 0, hide: false },
        { at: 6 * day + 2000, from: 10, to: 19, memo: 0, pron: 0 },
      ],
    };
    expect(ayatThisWeek(t, 7 * day)).toBe(7);
    expect(ayatThisWeek(t, 7 * day, false)).toBe(3);
    expect(ayatToday(t, 6 * day + 5000)).toBe(7);
    expect(cleanTasmee(t).history.map((h) => h.hide)).toEqual([true, false, undefined]);
  });

  it('shows the home card of a sura recited from memory, until hidden or 14 days without it', () => {
    const day = 864e5;
    const base = { ...DEFAULT_TASMEE, done: [[7, 20]] as [number, number][], lastSura: 2 };
    const memo = { at: 10 * day, from: 7, to: 20, memo: 0, pron: 0, hide: true };
    expect(homeCardOf({ ...base, history: [memo] }, 11 * day)).toEqual({ sura: 2, done: { n: 14, of: 286, pct: 4 }, next: 21 });
    expect(homeCardOf({ ...base, history: [memo], homeCard: false }, 11 * day)).toBeNull();
    expect(homeCardOf({ ...base, history: [memo] }, 10 * day + HOME_CARD_DAYS * day + 1)).toBeNull();
    expect(homeCardOf({ ...base, history: [{ ...memo, hide: false }] }, 11 * day)).toBeNull();
    expect(homeCardOf({ ...base, history: [memo], done: [[7, 292]] }, 11 * day)).toBeNull();
  });
});

describe('«التسميع»: the suras recited in (Mohamed, 19 Dec)', () => {
  const H = (at: number, from: number, to: number, hide = true) => ({ at, from, to, memo: 0, pron: 0, hide });
  // Al-Fatiha whole (0-6), al-Baqara 1-5 (7-11), al-Mulk 1-3.
  const done: [number, number][] = [
    [0, 6],
    [7, 11],
    [MULK1, MULK1 + 2],
  ];
  const history = [H(300, MULK1, MULK1 + 2), H(200, 0, 6), H(250, 0, 3, false), H(100, 7, 11)];

  it('lists each sura with its ayahs recited, the last tasmee from memory and where to go on', () => {
    const list = recitedSuras({ done, history });
    expect(list.map((x) => [x.sura, x.done, x.of, x.last, x.next])).toEqual([
      [1, 7, 7, 200, null],
      [2, 5, 286, 100, 12],
      [67, 3, 30, 300, MULK1 + 3],
    ]);
  });

  it('sorts the latest first, and lists nothing before a tasmee from memory', () => {
    expect(recitedSuras({ done, history }, 'recent').map((x) => x.sura)).toEqual([67, 1, 2]);
    // A sura whose tasmees left the history goes last.
    expect(recitedSuras({ done, history: [H(5, 7, 11)] }, 'recent').map((x) => x.sura)).toEqual([2, 1, 67]);
    expect(recitedSuras({ done: [], history })).toEqual([]);
    // A record from before the modes (no «hide») is not a tasmee from memory, as in the week's count.
    const old = { at: 900, from: 0, to: 6, memo: 0, pron: 0 };
    expect(recitedSuras({ done, history: [old, ...history] })[0].last).toBe(200);
  });
});

describe('«التسميع»: phrases set aside, and the licence shown', () => {
  it('sets aside the engine’s phrases and three more, written in its own sound symbols', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { TASMEE_PHRASES, EXTRA_PHRASES } = require('../../src/data/tasmeePhrases');
    const ref = JSON.parse(readFileSync(join(__dirname, '../../node_modules/@tilawa/core/assets/ref-v3.json'), 'utf8'));
    const symbols = new Set<string>(ref.inventory.vocab.map((v: { char: string }) => v.char).filter((c: string) => c && c !== '|'));
    expect(TASMEE_PHRASES.phrases.map((p: { name: string }) => p.name)).toEqual(expect.arrayContaining(['istiadha', 'takbir', 'amin', 'sadaqa', 'istiadha_samee', 'tahlil_takbir']));
    for (const p of EXTRA_PHRASES) expect([...p.p].every((c) => symbols.has(c))).toBe(true);
  });

  it('shows the engine’s MIT licence word for word', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { TILAWA_LICENSE } = require('../../src/data/tasmeeModels');
    expect(TILAWA_LICENSE).toBe(readFileSync(join(__dirname, '../../node_modules/@tilawa/core/LICENSE'), 'utf8').replace(/\n+$/, ''));
    expect(TILAWA_LICENSE).toMatch(/^MIT License\n\nCopyright \(c\) 2026 yazinsai/);
  });
});

// Mohamed, 27 Dec: «لو عاد الآية وقرأ الكلمة اللي أخطأ فيها صح المفروض الخطأ يتشال، بس تكون متسجلة إنه أخطأ فيها وصححها».
// What the engine sent on real recitations with a mistake cut into them, then said again (tasmee-lab/fix.mjs).
describe('«التسميع»: a mistake corrected in the same tasmee', () => {
  const wrong = [pos(67, 1, 4, 4), chk('d', 'confirmed', 'wrong_word', 67, 1, 2)];
  const after = (...events: TasmeeEvent[]) => events.reduce((s, e) => applyEvents(s, [e], wordsOf, true, range), applyEvents(EMPTY_LIVE, wrong, wordsOf, true, range));

  it('goes from the page once he goes back and the word itself is heard, and is kept as corrected', () => {
    const noted = after();
    expect([noted.notes.size, noted.hold?.kind]).toEqual([1, 'different']);
    const s = after(pos(67, 1, 1, 1), pos(67, 1, 2, 2), pos(67, 1, 3, 3));
    expect([s.notes.size, s.hold]).toEqual([0, null]);
    expect([...s.fixed!.values()]).toEqual([{ id: 'd', kind: 'different', at: { g: MULK1, w: 2 }, fixed: true }]);
    expect(lookOf(s, { g: MULK1, w: 2 }, range, true)).toBe('read');
    // Said from the word itself on, too.
    expect(after(pos(67, 1, 3, 2)).fixed!.size).toBe(1);
  });

  it('stays when he reads on, or goes back and the engine passes over the word again', () => {
    for (const s of [after(pos(67, 1, 5, 5), pos(67, 1, 6, 6)), after(pos(67, 1, 1, 1), pos(67, 1, 3, 0), pos(67, 1, 4, 2))]) {
      expect([...s.notes.keys()]).toEqual(['d']);
      expect(s.fixed!.size).toBe(0);
    }
  });

  it('comes back when he says it wrongly once more', () => {
    const s = after(pos(67, 1, 1, 1), pos(67, 1, 2, 2), pos(67, 1, 4, 4), chk('e', 'confirmed', 'wrong_word', 67, 1, 2));
    expect([[...s.notes.keys()], s.fixed!.size, s.hold?.id]).toEqual([['e'], 0, 'e']);
  });

  it('is apart in the counts and in the saved record, and survives being saved', () => {
    const s = after(pos(67, 1, 1, 1), pos(67, 1, 2, 2));
    const notes = [...s.fixed!.values(), { id: 'x', kind: 'notHeard' as const, at: { g: MULK1, w: 7 } }];
    expect(countsOf(notes)).toEqual({ different: 0, notHeard: 1, added: 0, pron: 0 });
    const t = recordTasmee(DEFAULT_TASMEE, 1, MULK1, MULK1, notes);
    expect(t.history[0]).toMatchObject({ memo: 1, pron: 0, fixed: 1, notes: [{ k: 'different', w: 2, f: true }, { k: 'notHeard', w: 7 }] });
    expect(cleanTasmee(JSON.parse(JSON.stringify(t))).history[0]).toEqual(t.history[0]);
  });
});

