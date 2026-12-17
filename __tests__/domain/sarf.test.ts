import { fromBuckwalter, readSarf, rowWords, type SarfRow } from '../../src/domain/sarf';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const sample = (require('../../scripts/quran/sample.json') as { ayahs: { g: number; text: string; sarf: SarfRow[] }[] }).ayahs;
const ayah = (g: number) => sample.find((a) => a.g === g)!;

describe('the Quranic Arabic Corpus, read for «الصرف» (17 Dec)', () => {
  it('reads its Buckwalter letters into Arabic', () => {
    expect(fromBuckwalter('Hmd')).toBe('حمد');
    expect(fromBuckwalter('{ll~ah')).toBe('\u0671\u0644\u0644\u0651\u064e\u0647');
    expect(fromBuckwalter('Ea`lamiyn')).toBe('عَٰلَمِين');
  });

  it('reads الحمد لله رب العالمين word by word', () => {
    const rows = ayah(1).sarf;
    expect(rows.map((r) => rowWords(ayah(1).text, r))).toEqual(ayah(1).text.split(' ').filter((w) => /[\u0621-\u064A\u0671]/.test(w)));
    const hamd = readSarf(rows[0]);
    expect(hamd).toMatchObject({ parts: ['DET', 'N'], kinds: ['N'], root: 'ح م د', lemma: 'حَمْد', caseOf: 'NOM', gender: 'M' });
    expect(readSarf(rows[1])).toMatchObject({ parts: ['P', 'PN'], caseOf: 'GEN' });
    expect(readSarf(rows[3])).toMatchObject({ kinds: ['N'], gender: 'M', number: 'P', caseOf: 'GEN' });
  });

  it('reads a verb: aspect, mood, attached pronoun', () => {
    const verb = readSarf({ tokens: [0], segs: [['yu&omi', 'V', 'STEM|POS:V|IMPF|(IV)|LEM:'],['nuwna', 'PRON', 'SUFFIX|PRON:3MP']] as unknown as SarfRow['segs'] });
    expect(verb).toMatchObject({ kinds: ['V'], aspect: 'IMPF', parts: ['V', 'PRON'] });
    // The indicative is not marked in the corpus, and nothing is inferred (an imperfect with nūn al-tawkīd is indeclinable).
    expect(verb.mood).toBeUndefined();
    const subj = readSarf({ tokens: [0], segs: [['ta', 'V', 'STEM|POS:V|IMPF|LEM:x|ROOT:xyz|2MS|MOOD:SUBJ']] });
    expect(subj).toMatchObject({ mood: 'SUBJ', gender: 'M', number: 'S' });
    const pass = readSarf({ tokens: [0], segs: [['u', 'V', 'STEM|POS:V|PERF|PASS|LEM:x|ROOT:xyz|3MS']] });
    expect(pass.passive).toBe(true);
    const pcpl = readSarf({ tokens: [0], segs: [['m', 'N', 'STEM|POS:N|PASS|PCPL|LEM:x|ROOT:xyz|MS|GEN']] });
    expect(pcpl).toMatchObject({ derivation: 'PASS_PCPL', caseOf: 'GEN' });
    expect(pcpl.passive).toBeUndefined();
  });

  it('never calls the speaker exalting Himself «plural», and shows a hamza radical as «أ»', () => {
    const nahnu = readSarf({ tokens: [0], segs: [['naHonu', 'PRON', 'STEM|POS:PRON|1P']] });
    expect(nahnu).toMatchObject({ person: '1P' });
    expect(nahnu.number).toBeUndefined();
    expect(readSarf({ tokens: [0], segs: [['qara>a', 'V', 'STEM|POS:V|PERF|LEM:qara>a|ROOT:qrA|3MS']] }).root).toBe('ق ر أ');
    const allah = readSarf({ tokens: [0], segs: [['{ll~ahu', 'PN', 'STEM|POS:PN|LEM:{ll~ah|ROOT:Alh|NOM']] });
    expect(allah).toMatchObject({ allah: true, caseOf: 'NOM' });
    expect(allah.root).toBeUndefined();
  });

  it('keeps the words of the Complex text when two of them are one word in the corpus', () => {
    const row: SarfRow = { tokens: [2, 3], segs: [['baEoda', 'T', 'STEM|POS:T|LEM:baEod|ROOT:bEd'], ['maA', 'SUB', 'STEM|POS:SUB|LEM:maA']] };
    expect(rowWords('فَمَنۢ بَدَّلَهُۥ بَعۡدَ مَا سَمِعَهُۥ', row)).toBe('بَعۡدَ مَا');
    expect(readSarf(row).kinds).toEqual(['T', 'SUB']);
  });
});
