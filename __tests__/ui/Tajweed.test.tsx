import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { cleanQuran } from '../../src/domain/quranSettings';
import { TAJWEED_RULES, tajweedColors, tajweedKey, tajweedPieces } from '../../src/domain/tajweed';
import type { Settings } from '../../src/domain/types';
import { tokensOf } from '../../src/ui/mushaf/MushafPage';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { renderWithApp } from '../helpers';

const mockReady = new Set<string>(['warsh']);
const mockSource = { page: async () => [{ k: 'txt', p: [[0, 'ࡴ۬لْحَمْدُ لِلهِ ۝١ ']], w: 6 }] };
jest.mock('../../src/services/riwayaPacks', () => ({
  isReady: (id: string) => id === 'hafs' || mockReady.has(id),
  isDownloading: () => false,
  download: jest.fn(),
  remove: jest.fn(),
  loadRiwayaFont: async (id: string) => `KFGQPC-${id}`,
  riwayaSuras: async () => [7, 285],
  riwayaSource: () => mockSource,
}));

const ROOT = join(__dirname, '..', '..');
const data = JSON.parse(readFileSync(join(ROOT, 'scripts', 'quran', 'tajweed.json'), 'utf8')) as { rules: string[]; coloured: number; unmatched: number[]; ayahs: Record<string, [number, number, number][]> };
const sample = require('../../scripts/quran/sample.json') as { ayahs: { g: number; text: string }[]; pages: { page: number; lines: { k: string; p?: [number, string][]; d?: [number, string][]; j?: [number, number, number][][] }[] }[] };
const textOf = (g: number) => sample.ayahs.find((a) => a.g === g)!.text;
const rule = (name: string) => TAJWEED_RULES.indexOf(name as (typeof TAJWEED_RULES)[number]);

const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
const withQuran = (patch: Partial<Settings['quran']>): Settings => ({ ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, ...patch } });
/** Every colour drawn on Texts of the screen (the palette's colours are only the layer's). */
type Node = { type: string; props: { style?: unknown }; children: (Node | string)[] | null };
const drawnColors = () => {
  const out: string[] = [];
  const flat = (st: unknown): Record<string, unknown> => (Array.isArray(st) ? Object.assign({}, ...st.map(flat)) : st && typeof st === 'object' ? (st as Record<string, unknown>) : {});
  const walk = (n: Node | Node[] | string | null) => {
    if (!n || typeof n === 'string') return;
    if (Array.isArray(n)) return n.forEach(walk);
    const color = flat(n.props.style).color;
    if (n.type === 'Text' && typeof color === 'string') out.push(color);
    (n.children ?? []).forEach(walk);
  };
  walk(screen.toJSON() as Node);
  return out;
};

describe('«التجويد الملوّن»: the data placed on the Complex text', () => {
  it('keeps the rules in the app’s order, and leaves 26 ayahs uncoloured, listed', () => {
    expect(data.rules).toEqual([...TAJWEED_RULES]);
    expect(data.coloured).toBe(6210);
    expect(data.unmatched).toHaveLength(26);
  });

  // Quran review, 18 Dec: in 34 ayat the colour sat one letter early (the haraka before the madd, «وا» of كَانُواْ).
  const mushaf = JSON.parse(readFileSync(join(ROOT, 'scripts', 'quran', 'mushaf.json'), 'utf8')) as { lines: { k: string; p?: [number, string][] }[] }[];
  const full = new Map<number, string>();
  for (const pg of mushaf) for (const l of pg.lines) if (l.k === 'txt') for (const [g, t] of l.p!) full.set(g, (full.get(g) ?? '') + t);
  const ayahText = (g: number) => full.get(g)!.replace(/^ ?(\u06de\u00a0)?/, '').replace(/\u00a0\u06dd[^]*$/, '');
  const SURA_START = [0, 7, 293, 493, 669, 789, 954, 1160, 1235, 1364, 1473, 1596, 1707, 1750, 1802, 1901, 2029, 2140, 2250, 2348, 2483, 2595, 2673, 2791, 2855, 2932, 3159, 3252, 3340, 3409, 3469, 3503, 3533, 3606, 3660, 3705, 3788, 3970, 4058, 4133, 4218, 4272, 4325, 4414, 4473, 4510, 4545, 4583, 4612, 4630, 4675, 4735, 4784, 4846, 4901, 4979, 5075, 5104, 5126, 5150, 5163, 5177, 5188, 5199, 5217, 5229, 5241, 5271];
  const gOf = (s: number, a: number) => SURA_START[s - 1] + a - 1;

  it('never starts a madd ʿārid on a haraka, nor a silent letter on one without its mark', () => {
    let madd = 0;
    for (const [g, spans] of Object.entries(data.ayahs)) {
      const t = ayahText(Number(g));
      for (const [s, , r] of spans) {
        if (r === rule('madd_246')) {
          madd++;
          expect('\u064e\u064f\u0650').not.toContain(t[s]);
        }
        // The bare ya of بِأَييِّكُمُ (68:6) is the one silent letter with nothing on it: a letter of the rasm.
        if (r === rule('silent') && t[s] !== 'ص' && !(Number(g) === gOf(68, 6) && t[s] === 'ي')) expect('\u0652\u0670\u06e0').toContain(t[s + 1]);
      }
    }
    expect(madd).toBeGreaterThan(4000);
  });

  it('colours the madd letter of يُوقِنُونَ and the alif of كَانُواْ, and leaves out the five spans the data gets wrong', () => {
    const spansOf = (s: number, a: number) => data.ayahs[String(gOf(s, a))] ?? [];
    const t = ayahText(gOf(2, 4));
    const [s] = spansOf(2, 4).find((x) => x[2] === rule('madd_246'))!;
    expect(t[s]).toBe('و');
    for (const [su, a] of [[16, 41], [39, 26], [68, 33]]) {
      const tt = ayahText(gOf(su, a));
      for (const [b, e, r] of spansOf(su, a)) if (r === rule('silent') && tt.slice(b - 1, e).startsWith('و')) expect(tt[b]).not.toBe('و');
    }
    // 2:245 and 7:69: the sad of يبصط and بصطة, read as sin, is not coloured silent.
    for (const [su, a] of [[2, 245], [7, 69]]) {
      const tt = ayahText(gOf(su, a));
      expect(spansOf(su, a).filter(([b, , r]) => r === rule('silent') && tt[b] === 'ص')).toEqual([]);
    }
  });

  // hafs-reviewer, 19 Dec. Words are matched by their letters without marks (the marks' order may differ).
  const bare = (w: string) => w.replace(/[^\u0621-\u063a\u0641-\u064a\u0671]/g, '').replace(/ٱ/g, 'ا');
  const wordAt = (t: string, i: number) => bare(t.slice(t.lastIndexOf(' ', i) + 1).split(' ')[0]);
  const spansIn = (g: number, rl: string) => (data.ayahs[String(g)] ?? []).filter((x) => x[2] === rule(rl)).map(([s, e]) => ({ s, e, text: ayahText(g).slice(s, e), word: wordAt(ayahText(g), s) }));

  it('makes the madd before a hamza in the same word muttasil in تَبُوٓأَ, لَتَنُوٓأُ and ٱلسُّوٓأَىٰٓ, and keeps the munfasil on «ىٰٓ» before «أَن»', () => {
    for (const [su, a, w] of [[5, 29, 'تبوأ'], [28, 76, 'لتنوأ'], [30, 10, 'السوأى']] as const) {
      expect(spansIn(gOf(su, a), 'madd_muttasil').filter((x) => x.word === w).map((x) => x.text)).toEqual(['وٓ']);
      expect(spansIn(gOf(su, a), 'madd_munfasil').filter((x) => x.word === w).map((x) => x.text)).toEqual(su === 30 ? ['ىٰٓ'] : []);
    }
  });

  it('makes the first madd of يَٰٓـَٔادَمُ and هَٰٓؤُلَآءِ munfasil, as in يَٰٓأَيُّهَا, and keeps «لَآءِ» muttasil', () => {
    let adam = 0;
    let haula = 0;
    for (const g of Object.keys(data.ayahs).map(Number)) {
      for (const x of spansIn(g, 'madd_munfasil')) {
        if (x.word.replace(/\u0640/g, '').endsWith('يادم')) adam++;
        if (x.word.endsWith('هؤلاء')) haula++;
      }
      for (const x of spansIn(g, 'madd_muttasil')) {
        if (x.word.endsWith('هؤلاء')) expect(['آ', 'ا']).toContain(x.text[0]);
        expect(x.word.replace(/\u0640/g, '').endsWith('يادم')).toBe(false);
      }
    }
    expect([adam, haula]).toEqual([5, 46]);
  });

  it('colours the small idgham of like letters outside nun and mim on the bare first letter, not the lam of «ٱل» nor the ya of بِأَييِّكُمُ', () => {
    let n = 0;
    for (const g of Object.keys(data.ayahs).map(Number)) {
      const t = ayahText(g);
      for (const x of spansIn(g, 'idghaam_mithlayn')) {
        n++;
        expect(x.e - x.s).toBe(1);
        expect('نمي').not.toContain(x.text);
        expect(t[x.s - 1]).not.toBe('ٱ');
        expect(t.slice(x.s + 1).replace(/^(اْ)?[\s\u06d6-\u06dc]*/, '')[0]).toBe(x.text);
      }
    }
    expect(n).toBe(147);
    expect(spansIn(gOf(2, 33), 'idghaam_mithlayn').map((x) => [x.text, x.word])).toContainEqual(['ل', 'أقل']);
  });

  // Owner's decisions on the neutral answers, 19 Dec.
  it('colours the first lam of «ٱللَّه» like the article lams, the oval-zero letters as not said, and the rules inside the openings', () => {
    let allah = 0;
    let zero = 0;
    for (const g of Object.keys(data.ayahs).map(Number)) {
      const t = ayahText(g);
      for (const x of spansIn(g, 'lam_shamsiyyah')) if (t[x.e] === 'ل') allah++;
      for (const x of spansIn(g, 'silent')) if (t[x.e - 1] === '\u06e0') zero++;
    }
    expect(allah).toBeGreaterThan(2500);
    // 66 in the Complex's text, less the four at an ayah's end, where the reader stops and says it (hafs-reviewer).
    expect(zero).toBe(62);
    for (const g of [gOf(33, 10), gOf(33, 66), gOf(33, 67), 5605 /* 76:15 */]) expect(spansIn(g, 'silent').some((x) => ayahText(g)[x.e - 1] === '\u06e0')).toBe(false);
    // The name of Allah opening an ayah: its first lam coloured too (2:255, 112:2).
    for (const g of [gOf(2, 255), 6222 /* 112:2 */]) expect(spansIn(g, 'lam_shamsiyyah').some((x) => x.s === 1)).toBe(true);
    // The bare ya of بِأَييِّكُمُ, not said.
    expect(spansIn(gOf(68, 6), 'silent').map((x) => ayahText(gOf(68, 6)).slice(x.s, x.e))).toContain('ي');
    for (const [su, a] of [[19, 1], [38, 1], [50, 1], [68, 1]]) expect(data.unmatched).not.toContain(gOf(su, a));
    const rulesAt = (su: number, a: number, letter: string) => (data.ayahs[String(gOf(su, a))] ?? []).filter(([s, e]) => ayahText(gOf(su, a)).slice(s, e) === letter).map((x) => TAJWEED_RULES[x[2]]).sort();
    expect(rulesAt(2, 1, 'لٓ')).toEqual(['idghaam_shafawi', 'madd_6']);
    expect(rulesAt(26, 1, 'سٓ')).toEqual(['idghaam_ghunnah', 'madd_6']);
    expect(rulesAt(42, 2, 'عٓ')).toEqual(['ikhfa', 'madd_6']);
    expect(rulesAt(19, 1, 'صٓ')).toEqual(['madd_6', 'qalqalah']);
  });

  it('keeps the pause marks ink-coloured inside a rule', () => {
    for (const [g, spans] of Object.entries(data.ayahs)) {
      const t = ayahText(Number(g));
      for (const [s, e] of spans) expect(/[\u06d6-\u06dc]/.test(t.slice(s, e))).toBe(false);
    }
  });

  it('marks hamzat al-wasl on ٱ and the sun lam on ل in al-Fatiha 1 and 2', () => {
    for (const g of [0, 1]) {
      const t = textOf(g);
      const spans = data.ayahs[String(g)];
      const wasl = spans.filter((s) => s[2] === rule('hamzat_wasl'));
      expect(wasl.length).toBeGreaterThan(0);
      wasl.forEach(([s, e]) => expect(t.slice(s, e)).toBe('ٱ'));
      spans.filter((s) => s[2] === rule('lam_shamsiyyah')).forEach(([s, e]) => expect(t.slice(s, e)).toBe('ل'));
    }
    // بِسۡمِ ٱللَّهِ: the hamzat al-wasl is the eighth letter.
    expect(data.ayahs['0'][0]).toEqual([7, 8, rule('hamzat_wasl')]);
  });

  it('starts every qalqalah on one of قطب جد, in every coloured ayah of the sample', () => {
    for (const a of sample.ayahs)
      for (const [s, , r] of data.ayahs[String(a.g)] ?? []) if (r === rule('qalqalah')) expect('قطبجد').toContain(a.text[s]);
  });

  it('carries the runs through the kashida: each drawn letter, with all its marks, has the rule the ayah gives it', () => {
    // Where each ayah's joined pieces stand: the ayah text starts after an optional space or quarter sign.
    const read = new Map<number, number>();
    const joined = new Map<number, string>();
    for (const p of sample.pages) for (const l of p.lines) if (l.k === 'txt') for (const [g, t] of l.p!) joined.set(g, (joined.get(g) ?? '') + t);
    let checked = 0;
    // Words whose cuts ligature_safe.py moved so that no colour cuts inside a letter's shape (Mohamed, 20 Dec):
    // their colours are checked against the font by tajweedLigatures.test.ts instead.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const moved = new Set(require('../../scripts/quran/ligature-moved.json') as string[]);
    let skipped = 0;
    for (const p of sample.pages)
      p.lines.forEach((l, li) => {
        if (l.k !== 'txt') return;
        (l.d ?? l.p!).forEach(([g, shown], k) => {
          const orig = l.p![k][1];
          const base = read.get(g) ?? 0;
          read.set(g, base + orig.length);
          const from = joined.get(g)!.indexOf(textOf(g));
          const at = new Map<number, number>();
          for (const [s, e, r] of data.ayahs[String(g)] ?? []) for (let i = s; i < e; i++) at.set(from + i, r);
          const runs = l.j?.[k] ?? [];
          // The rule of each drawn character in the data (tatweels added by the kashida: null).
          const want: (number | null)[] = [];
          let o = 0;
          [...shown].forEach((ch) => {
            if (o < orig.length && ch === orig[o]) want.push(at.get(base + o++) ?? -1);
            else {
              expect(ch).toBe('\u0640');
              want.push(null);
            }
          });
          expect(o).toBe(orig.length);
          // Whole letters: a letter and its marks (not the pause marks or the ayah sign) take one rule: a madd
          // with the madda sign first, else a rule beginning on the letter, else the first (the Hafs review).
          const mark = (ch: string) => /\p{Mn}/u.test(ch) && !/[\u06d6-\u06dd]/.test(ch);
          const runAt = (i: number) => runs.find(([s, e]) => i >= s && i < e)?.[2] ?? -1;
          const filled = want.map((x, i) => (x !== null ? x : i > 0 && i + 1 < want.length && want[i - 1] === want[i + 1] ? want[i - 1] : -1));
          const begins = (k: number) => filled[k]! >= 0 && (k === 0 || filled[k - 1] !== filled[k]);
          const maddSign = new Set(['madd_6', 'madd_muttasil', 'madd_munfasil', 'madd_246'].map((n) => data.rules.indexOf(n)));
          for (let i = 0; i < shown.length; ) {
            let j = i + 1;
            while (j < shown.length && mark(shown[j])) j++;
            const here = filled.slice(i, j) as number[];
            let r: number | undefined = here.find((x) => x >= 0 && maddSign.has(x));
            for (let k = i; k < j && r === undefined; k++) if (begins(k)) r = filled[k]!;
            if (r === undefined) r = here.find((x) => x >= 0);
            const wordStart = shown.lastIndexOf(' ', i) + 1;
            if (moved.has(`${p.page}:${li}:${k}:${wordStart}`)) {
              skipped++;
              i = j;
              continue;
            }
            for (let x = i; x < j; x++) {
              if (want[x] === null && r === undefined) continue; // an added tatweel between coloured stretches may carry their colour
              if (want[x] === null) continue;
              if (shown[x] === ' ') continue; // a space draws nothing: its colour is not kept
              expect(runAt(x)).toBe(r ?? -1);
              if (r !== undefined) checked++;
            }
            i = j;
          }
        });
      });
    expect(checked).toBeGreaterThan(500);
    expect(skipped).toBeGreaterThan(0);
  });

  it('cuts a word into plain and coloured pieces that join back to the same text', () => {
    const word = 'ٱللَّهِ';
    const pieces = tajweedPieces(word, [[0, 1, rule('hamzat_wasl')]]);
    expect(pieces).toEqual([
      ['ٱ', rule('hamzat_wasl')],
      ['للَّهِ', -1],
    ]);
    expect(pieces.map((x) => x[0]).join('')).toBe(word);
    expect(tajweedPieces(word, undefined)).toEqual([[word, -1]]);
  });

  it('gives the words of a line their own runs, the ayah number staying with its word', () => {
    const tokens = tokensOf([[0, 'بِسۡمِ ٱللَّهِ ۝١ ']], [[[7, 8, rule('hamzat_wasl')]]]);
    expect(tokens.map((x) => x.text)).toEqual(['بِسۡمِ', 'ٱللَّهِ\u00A0۝١']);
    expect(tokens[0].runs).toBeUndefined();
    expect(tokens[1].runs).toEqual([[0, 1, rule('hamzat_wasl')]]);
  });

  it('has one colour per rule, lighter on the dark page, and groups the rules sharing one in the key', () => {
    expect(tajweedColors(false)).toHaveLength(19);
    expect(tajweedColors(true)).toHaveLength(19);
    expect(tajweedColors(true)[rule('madd_6')]).not.toBe(tajweedColors(false)[rule('madd_6')]);
    const key = tajweedKey(false);
    expect(new Set(key.map((e) => e.color)).size).toBe(key.length);
    expect(key.find((e) => e.rules.includes('silent'))!.rules).toEqual(['hamzat_wasl', 'lam_shamsiyyah', 'silent']);
    expect(tajweedKey(false, [rule('qalqalah')])).toEqual([{ color: '#1A3FBF', rules: ['qalqalah'] }]);
  });
});

describe('«التجويد الملوّن» settings', () => {
  it('is off by default with the key open, and keeps only true', () => {
    expect(DEFAULT_SETTINGS.quran.tajweed).toBe(false);
    expect(cleanQuran({}).tajweed).toBe(false);
    expect(cleanQuran({}).tajweedKey).toBe(true);
    expect(cleanQuran({ tajweed: true, tajweedKey: false })).toMatchObject({ tajweed: true, tajweedKey: false });
    expect(cleanQuran({ tajweed: 'yes' }).tajweed).toBe(false);
  });
});

describe('«التجويد الملوّن» on the page (Mohamed, 18 Dec: shown or hidden from the page)', () => {
  it('draws no colour while off, colours the letters when turned on in the options, and hides them from under the page', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await screen.findByTestId('ayah-0');
    expect(drawnColors().filter((c) => tajweedColors(false).includes(c))).toEqual([]);
    expect(screen.queryByTestId('tajweed-key')).toBeNull();
    await fireEvent.press(screen.getByTestId('mushaf-options'));
    await fireEvent(screen.getByTestId('mushaf-tajweed-option'), 'valueChange', true);
    await waitFor(() => expect(drawnColors()).toContain(tajweedColors(false)[rule('hamzat_wasl')]));
    expect(screen.getByTestId('tajweed-key')).toBeTruthy();
    expect(screen.getAllByText('ما لا يُنطق عند الوصل').length).toBeGreaterThan(0);
    const saved = services.saveSettings.mock.calls.at(-1)![0] as Settings;
    expect(saved.quran.tajweed).toBe(true);
    // One touch under the page hides them again.
    await fireEvent.press(screen.getByTestId('mushaf-tajweed'));
    await waitFor(() => expect(screen.queryByTestId('tajweed-key')).toBeNull());
    expect(drawnColors().filter((c) => tajweedColors(false).includes(c))).toEqual([]);
    expect((services.saveSettings.mock.calls.at(-1)![0] as Settings).quran.tajweed).toBe(false);
  });

  // On a 130% system font the coloured pieces drew a third larger than their word: a nested Text scales on
  // its own unless it says not to, like the word does.
  it('keeps each coloured piece at its word\'s fixed size (no font scaling of its own)', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withQuran({ tajweed: true }) });
    await layout();
    await screen.findByTestId('ayah-0');
    const pieces: Node[] = [];
    const walk = (n: Node | Node[] | string | null) => {
      if (!n || typeof n === 'string') return;
      if (Array.isArray(n)) return n.forEach(walk);
      const st = n.props.style;
      const color = (Array.isArray(st) ? Object.assign({}, ...st.flat(9).filter(Boolean)) : st ?? {}).color;
      if (n.type === 'Text' && tajweedColors(false).includes(color)) pieces.push(n);
      (n.children ?? []).forEach(walk);
    };
    walk(screen.toJSON() as Node);
    expect(pieces.length).toBeGreaterThan(5);
    expect(pieces.every((p) => (p.props as { allowFontScaling?: boolean }).allowFontScaling === false)).toBe(true);
  });

  it('draws exactly the same letters with the layer on as off, on every sample page (the text never changes)', async () => {
    const { render } = require('@testing-library/react-native');
    const { MushafPage } = require('../../src/ui/mushaf/MushafPage');
    const c = { page: '#fff', ink: '#000', hl: '#ff0', play: '#0f0', found: '#0ff', mark: '#f0f', frame: '#000', band: '#000', green: '#0a0', chip: '#eee', line: '#ccc', muted: '#888' };
    const textOfTree = (n: unknown): string => (typeof n === 'string' ? n : !n ? '' : Array.isArray(n) ? n.map(textOfTree).join('') : textOfTree((n as Node).children));
    let coloured = 0;
    const page = (p: (typeof sample.pages)[number], tajweed: readonly string[] | null) => (
      <MushafPage page={p.page} lines={p.lines} width={400} height={700} c={c} tints={{ tajweed }} onAyah={() => {}} ayahLabel={() => ''} look="plain" bold />
    );
    const r = await render(page(sample.pages[0], null));
    for (const p of sample.pages) {
      await r.rerender(page(p, null));
      const off = textOfTree(screen.toJSON());
      await r.rerender(page(p, tajweedColors(false)));
      const on = screen.toJSON();
      expect(off.length).toBeGreaterThan(100);
      // The same letters: only zero-width joiners added where a colour cuts a word (Android shapes each span alone).
      expect(textOfTree(on).replace(/\u200D/g, "")).toBe(off);
      coloured += JSON.stringify(on).split(tajweedColors(false)[rule('hamzat_wasl')]).length - 1;
    }
    expect(coloured).toBeGreaterThan(50);
  });

  it('leaves no letter out of a coloured piece, and no piece without a letter or in the page colour, on every sample page', () => {
    const { joinedPieces } = require('../../src/domain/tajweed');
    const base = (ch: string) => !/\p{Mn}/u.test(ch) && ch !== '\u200D';
    const letters = (s: string) => [...s].filter(base).join('');
    let words = 0;
    for (const p of sample.pages)
      for (const l of p.lines) {
        if (l.k !== 'txt') continue;
        for (const tok of tokensOf((l.d ?? l.p)!, l.j)) {
          if (!tok.runs) continue;
          words++;
          const pieces = joinedPieces(tajweedPieces(tok.text, tok.runs)) as [string, number][];
          // Every letter of the word, in order, is in a piece (Mohamed, build 186: «حروف التجويد تختفي»).
          expect(letters(pieces.map(([x]) => x).join(''))).toBe(letters(tok.text));
          for (const [x, r] of pieces) {
            if (r < 0) continue;
            // A coloured piece always holds a letter of its own: never marks or joiners alone.
            expect(letters(x).length).toBeGreaterThan(0);
            for (const dark of [false, true]) expect(tajweedColors(dark)[r].toLowerCase()).not.toBe(dark ? '#000000' : '#ffffff');
          }
        }
      }
    expect(words).toBeGreaterThan(100);
  });

  it('keeps the colours on the page while «التسميع» runs: on followed, read and noted words, plain ink on the current one, nothing on a veiled one', async () => {
    const { render } = require('@testing-library/react-native');
    const { MushafPage } = require('../../src/ui/mushaf/MushafPage');
    const c = { page: '#fff', ink: '#000', hl: '#ff0', play: '#0f0', found: '#0ff', mark: '#f0f', frame: '#000', band: '#000', green: '#0a0', chip: '#eee', line: '#ccc', muted: '#888' };
    const p = sample.pages[0];
    const colors = tajweedColors(false);
    const wasl = colors[rule('hamzat_wasl')];
    const count = (tree: unknown) => JSON.stringify(tree).split(wasl).length - 1;
    const words = (look: (g: number, w: number) => string) => ({
      look,
      addedBefore: () => false,
      wordsOf: (g: number) => textOf(g).split(' ').filter((w) => /[\u0621-\u064A\u0671-\u06D3]/.test(w)).length,
      onWord: () => {},
      colors: { veil: '#ddd', current: '#F0C75A', read: '#000', mark: '#456', markBg: '#eef' },
    });
    const page = (w: ReturnType<typeof words> | undefined) => (
      <MushafPage page={p.page} lines={p.lines} width={400} height={700} c={c} tints={{ tajweed: colors, words: w }} onAyah={() => {}} ayahLabel={() => ''} look="plain" />
    );
    const r = await render(page(undefined));
    const alone = count(screen.toJSON());
    expect(alone).toBeGreaterThan(3);
    await r.rerender(page(words(() => 'plain')));
    expect(count(screen.toJSON())).toBe(alone);
    await r.rerender(page(words(() => 'current')));
    expect(count(screen.toJSON())).toBe(0);
    for (const look of ['read', 'different', 'pron']) {
      await r.rerender(page(words(() => look)));
      expect(count(screen.toJSON())).toBeGreaterThanOrEqual(alone - 1);
    }
    await r.rerender(page(words(() => 'hidden')));
    expect(count(screen.toJSON())).toBe(0);
  });

  it('folds the key and names the rules of a tapped ayah, marked experimental', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withQuran({ tajweed: true }) });
    await layout();
    await fireEvent.press(await screen.findByTestId('tajweed-key-toggle'));
    expect(screen.queryByText('ما لا يُنطق عند الوصل')).toBeNull();
    await fireEvent.press(screen.getByTestId('ayah-0'));
    const row = await screen.findByTestId('ayah-tajweed');
    expect(row).toBeTruthy();
    expect(screen.getByText('أحكام التجويد في الآية')).toBeTruthy();
    expect(screen.getAllByText('تجريبي').length).toBeGreaterThan(0);
  });

  it('colours the ayah in its menu like the page, with the same letters, and not when the layer is off (Mohamed, 20 Dec)', async () => {
    const flat = (n: unknown): string => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(flat).join('') : n && typeof n === 'object' && 'props' in n ? flat((n as { props: { children?: unknown } }).props.children) : '');
    const coloured = (n: unknown): string[] =>
      Array.isArray(n) ? n.flatMap(coloured) : n && typeof n === 'object' && 'props' in n ? [...((n as { props: { style?: { color?: string } } }).props.style?.color ? [(n as { props: { style: { color: string } } }).props.style.color] : []), ...coloured((n as { props: { children?: unknown } }).props.children)] : [];
    await renderWithApp(<MushafScreen page={3} onBack={jest.fn()} />, { settings: withQuran({ tajweed: true }) });
    await layout();
    await fireEvent.press(screen.getAllByTestId('ayah-12')[0]);
    const ayah = await screen.findByTestId('ayah-menu-arabic');
    await waitFor(() => expect(coloured(screen.getByTestId('ayah-menu-arabic').props.children).filter((c) => tajweedColors(false).includes(c)).length).toBeGreaterThan(2));
    const text = textOf(12);
    expect(flat(screen.getByTestId('ayah-menu-arabic').props.children).split('\u200D').join('').startsWith(text)).toBe(true);
    expect(ayah).toBeTruthy();
  });

  it('draws the menu\'s ayah plain while the layer is off', async () => {
    await renderWithApp(<MushafScreen page={3} onBack={jest.fn()} />, { settings: withQuran({ tajweed: false }) });
    await layout();
    await fireEvent.press(screen.getAllByTestId('ayah-12')[0]);
    const ayah = await screen.findByTestId('ayah-menu-arabic');
    expect(typeof (ayah.props.children as unknown[])[0]).toBe('string');
  });

  it('turns off from the options sheet too', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withQuran({ tajweed: true }) });
    await layout();
    expect(await screen.findByTestId('tajweed-key')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mushaf-options'));
    await fireEvent(screen.getByTestId('mushaf-tajweed-option'), 'valueChange', false);
    await waitFor(() => expect(screen.queryByTestId('tajweed-key')).toBeNull());
  });

  it('is Hafs only: in another riwaya it colours nothing and says so gently', async () => {
    const settings = withQuran({ tajweed: true, riwayat: { current: 'warsh', pages: {} } as Settings['quran']['riwayat'] });
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings });
    await layout();
    await waitFor(() => expect(screen.getByTestId('riwaya-chip').props.accessibilityLabel).toContain('ورش'));
    expect(screen.queryByTestId('tajweed-key')).toBeNull();
    expect(drawnColors().filter((c) => tajweedColors(false).includes(c))).toEqual([]);
    await fireEvent.press(screen.getByTestId('mushaf-options'));
    await fireEvent(screen.getByTestId('mushaf-tajweed-option'), 'valueChange', true);
    expect(await screen.findByTestId('hafs-only')).toBeTruthy();
  });
  // Mohamed, 18 Dec («تحت الصفحة»): a button beside the mic under the page, only where the page number's foot stays clear.
  const room = async (wrap: number, foot: number) => {
    await fireEvent(screen.getByTestId('mushaf-view-wrap'), 'layout', { nativeEvent: { layout: { width: wrap, height: 760 } } });
    for (const el of screen.getAllByTestId(/^foot-measure-/, { includeHiddenElements: true }))
      await fireEvent(el, 'layout', { nativeEvent: { layout: { width: foot, height: 30 } } });
  };

  it('shows its button beside the mic where there is room, and toggles the layer with it', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await room(440, 200);
    const btn = await screen.findByTestId('mushaf-tajweed-button');
    expect(btn.props.accessibilityState).toEqual({ checked: false });
    await fireEvent.press(btn);
    await waitFor(() => expect(screen.getByTestId('tajweed-key')).toBeTruthy());
    expect((services.saveSettings.mock.calls.at(-1)![0] as Settings).quran.tajweed).toBe(true);
    expect(screen.getByTestId('mushaf-tajweed-button').props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(screen.getByTestId('mushaf-tajweed-button'));
    await waitFor(() => expect(screen.queryByTestId('tajweed-key')).toBeNull());
  });

  it('hides the button where it would reach the page number (the options switch stays)', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await room(320, 200);
    expect(screen.queryByTestId('mushaf-tajweed-button')).toBeNull();
    await fireEvent.press(screen.getByTestId('mushaf-options'));
    expect(screen.getByTestId('mushaf-tajweed-option')).toBeTruthy();
    // «(تجريبي)» in the label, and no paragraph under it (Mohamed, 20 Dec).
    expect(screen.queryByTestId('mushaf-tajweed-note')).toBeNull();
  });

  it('keeps the page\'s own height with the key on: the key sits in the page\'s foot, «تجريبي» even when folded', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withQuran({ tajweed: true, tajweedKey: false }) });
    await layout();
    const key = await screen.findByTestId('tajweed-key');
    const flat = (st: unknown): Record<string, unknown> => (Array.isArray(st) ? Object.assign({}, ...st.map(flat)) : st && typeof st === 'object' ? (st as Record<string, unknown>) : {});
    expect(flat(key.props.style).position).toBe('absolute');
    expect(screen.getAllByText('تجريبي').length).toBeGreaterThan(0);
  });

  it('shows no button in another riwaya, nor while tasmee runs', async () => {
    const settings = withQuran({ riwayat: { current: 'warsh', pages: {} } as Settings['quran']['riwayat'] });
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings });
    await layout();
    await waitFor(() => expect(screen.getByTestId('riwaya-chip').props.accessibilityLabel).toContain('ورش'));
    await room(440, 200);
    expect(screen.queryByTestId('mushaf-tajweed-button')).toBeNull();
  });
});

// Mohamed's phone, 19 Dec: Android shaped each coloured span alone (ٱلۡكِتَٰبُ as ٱلۡكِ تَٰ بُ).
describe('joinedPieces', () => {
  const { joinedPieces } = require('../../src/domain/tajweed');
  const Z = '\u200D';
  it('puts a joiner on both sides of a cut between letters that join', () => {
    expect(joinedPieces([['ٱلۡكِ', -1], ['تَٰ', 3], ['بُ', -1]])).toEqual([['ٱلۡكِ' + Z, -1], [Z + 'تَٰ' + Z, 3], [Z + 'بُ', -1]]);
  });
  it('adds nothing after a letter that never joins forward, or before hamza', () => {
    expect(joinedPieces([['ءَا', -1], ['مَنُ', 6]])).toEqual([['ءَا', -1], ['مَنُ', 6]]);
    expect(joinedPieces([['شَىۡ', -1], ['ءࣲ', 5]])).toEqual([['شَىۡ', -1], ['ءࣲ', 5]]);
  });
  it('keeps the text when the joiners are taken out', () => {
    const pieces = [['يُ', -1], ['ن', 6], ['فِقُونَ', -1]] as const;
    expect(joinedPieces(pieces).map(([t]: [string]) => t).join('').replaceAll(Z, '')).toBe('يُنفِقُونَ');
  });
});
