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
const data = JSON.parse(readFileSync(join(ROOT, 'scripts', 'quran', 'tajweed.json'), 'utf8')) as { rules: string[]; coloured: number; ayahs: Record<string, [number, number, number][]> };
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
  it('keeps the rules in the app’s order, and leaves 28 ayahs uncoloured', () => {
    expect(data.rules).toEqual([...TAJWEED_RULES]);
    expect(data.coloured).toBe(6208);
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

  it('carries the runs through the kashida: each coloured letter on the drawn line has that rule in the ayah', () => {
    // Where each ayah's joined pieces stand: the ayah text starts after an optional space or quarter sign.
    const read = new Map<number, number>();
    const joined = new Map<number, string>();
    for (const p of sample.pages) for (const l of p.lines) if (l.k === 'txt') for (const [g, t] of l.p!) joined.set(g, (joined.get(g) ?? '') + t);
    let checked = 0;
    for (const p of sample.pages)
      for (const l of p.lines) {
        if (l.k !== 'txt') continue;
        (l.d ?? l.p!).forEach(([g, shown], k) => {
          const orig = l.p![k][1];
          const base = read.get(g) ?? 0;
          read.set(g, base + orig.length);
          const from = joined.get(g)!.indexOf(textOf(g));
          const at = new Map<number, number>();
          for (const [s, e, r] of data.ayahs[String(g)] ?? []) for (let i = s; i < e; i++) at.set(from + i, r);
          const runs = l.j?.[k] ?? [];
          let o = 0;
          [...shown].forEach((ch, i) => {
            const run = runs.find(([s, e]) => i >= s && i < e);
            if (o < orig.length && ch === orig[o]) {
              expect(run ? run[2] : -1).toBe(at.get(base + o) ?? -1);
              if (run) checked++;
              o++;
            } else expect(ch).toBe('\u0640');
          });
          expect(o).toBe(orig.length);
        });
      }
    expect(checked).toBeGreaterThan(500);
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
    expect(tajweedColors(false)).toHaveLength(18);
    expect(tajweedColors(true)).toHaveLength(18);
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
    expect(screen.getAllByText('همزة وصل، لام شمسية، حرف لا يُنطق').length).toBeGreaterThan(0);
    const saved = services.saveSettings.mock.calls.at(-1)![0] as Settings;
    expect(saved.quran.tajweed).toBe(true);
    // One touch under the page hides them again.
    await fireEvent.press(screen.getByTestId('mushaf-tajweed'));
    await waitFor(() => expect(screen.queryByTestId('tajweed-key')).toBeNull());
    expect(drawnColors().filter((c) => tajweedColors(false).includes(c))).toEqual([]);
    expect((services.saveSettings.mock.calls.at(-1)![0] as Settings).quran.tajweed).toBe(false);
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
      expect(textOfTree(on)).toBe(off);
      coloured += JSON.stringify(on).split(tajweedColors(false)[rule('hamzat_wasl')]).length - 1;
    }
    expect(coloured).toBeGreaterThan(50);
  });

  it('folds the key and names the rules of a tapped ayah, marked experimental', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withQuran({ tajweed: true }) });
    await layout();
    await fireEvent.press(await screen.findByTestId('tajweed-key-toggle'));
    expect(screen.queryByText('همزة وصل، لام شمسية، حرف لا يُنطق')).toBeNull();
    await fireEvent.press(screen.getByTestId('ayah-0'));
    const row = await screen.findByTestId('ayah-tajweed');
    expect(row).toBeTruthy();
    expect(screen.getByText('أحكام التجويد في الآية')).toBeTruthy();
    expect(screen.getAllByText('تجريبي').length).toBeGreaterThan(0);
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
});
