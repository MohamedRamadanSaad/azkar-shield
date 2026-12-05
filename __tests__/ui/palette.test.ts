import { DEFAULT_THEME_ID } from '../../src/domain/settings';
/**
 * Colour rules for every theme × appearance: text on each coloured button is
 * white or near-black (whichever reads better) at WCAG AA, and the accents
 * stand out from the surfaces they sit on.
 */
import { contrastRatio, INK, luminance, readableOn, sessionPalette, tokensFor } from '../../src/ui/theme';
import { THEMES, type AccentSet } from '../../src/ui/themes';

const MODES = ['light', 'dark'] as const;
const HEX = /^#[0-9A-F]{6}$/;

/** Hue (0–360) and HSL saturation (0–1) of a `#RRGGBB` colour. */
function hueSat(hex: string): { h: number; s: number; l: number } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return { h: h < 0 ? h + 360 : h, s, l };
}

describe('readableOn', () => {
  it('picks white on dark fills and near-black on light fills', () => {
    expect(readableOn('#000000')).toBe(INK.white);
    expect(readableOn('#0B6E4F')).toBe(INK.white);
    expect(readableOn('#FFFFFF')).toBe(INK.black);
    expect(readableOn('#F6DC8C')).toBe(INK.black);
    // mid tones get white text too (the owner's rule)
    expect(readableOn('#9D84DC')).toBe(INK.white);
    expect(readableOn('#D46F5F')).toBe(INK.white);
  });

  it('computes WCAG contrast', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
    expect(luminance('#FFFFFF')).toBeCloseTo(1, 5);
  });
});

describe('theme palettes', () => {
  it('keeps the emerald default first and adds the lavender and purple themes', () => {
    expect(THEMES[0].id).toBe('emerald');
    // A fresh install starts navy (Mohamed, 5 Dec); the list still begins with emerald.
    expect(DEFAULT_THEME_ID).toBe('navy-ivory');
    expect(THEMES.some((th) => th.id === DEFAULT_THEME_ID)).toBe(true);
    const ids = THEMES.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(['lavender', 'purple']));
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of THEMES) {
      expect(t.nameAr).not.toBe('');
      expect(t.nameEn).not.toBe('');
    }
  });

  it('uses hex colours everywhere and shows the primary and evening accents in the swatch', () => {
    for (const t of THEMES) {
      expect(t.swatch[0]).toBe(t.light.accent);
      expect(t.swatch[1]).toBe(t.evening.light.accent);
      for (const mode of MODES) {
        for (const v of [...Object.values(t[mode]), ...Object.values(t.evening[mode])]) expect(v).toMatch(HEX);
      }
    }
  });

  it('makes the default evening a soft lavender', () => {
    for (const mode of MODES) {
      const { h, s } = hueSat(THEMES[0].evening[mode].accent);
      expect(h).toBeGreaterThanOrEqual(245);
      expect(h).toBeLessThanOrEqual(275);
      expect(s).toBeGreaterThan(0.4);
    }
    // the purple theme is a real purple, the lavender theme a light lavender
    const purple = THEMES.find((t) => t.id === 'purple')!;
    const lavender = THEMES.find((t) => t.id === 'lavender')!;
    expect(hueSat(purple.light.accent).h).toBeGreaterThan(260);
    expect(hueSat(purple.light.accent).h).toBeLessThan(290);
    expect(hueSat(lavender.light.bg).h).toBeGreaterThan(240);
    expect(hueSat(lavender.light.bg).h).toBeLessThan(280);
  });

  it('never uses a muddy brown or khaki as a second colour', () => {
    // brown = orange/yellow hue (20°–60°) that is dull or dark
    for (const t of THEMES) {
      for (const mode of MODES) {
        const { h, s, l } = hueSat(t.evening[mode].accent);
        const brownish = h >= 20 && h <= 60 && (s < 0.6 || l < 0.5);
        expect({ theme: t.id, mode, brownish }).toEqual({ theme: t.id, mode, brownish: false });
      }
    }
  });
});

describe.each(THEMES.flatMap((t) => MODES.map((mode) => [t.id, mode] as const)))('%s / %s', (id, mode) => {
  const tokens = tokensFor(id, mode);
  const theme = THEMES.find((t) => t.id === id)!;
  const accents: Array<[string, AccentSet | { accent: string; onAccent: string; chip: string; chipInk: string }]> = [
    ['primary', tokens],
    ['evening', theme.evening[mode]],
  ];

  it.each(accents)('%s accent: white text on mid/dark colours (>= 3:1), near-black only on light ones (>= 4.5:1)', (_name, set) => {
    expect(set.onAccent).toBe(readableOn(set.accent));
    if (set.onAccent === INK.white) expect(contrastRatio(INK.white, set.accent)).toBeGreaterThanOrEqual(3);
    else {
      expect(contrastRatio(INK.white, set.accent)).toBeLessThan(3);
      expect(contrastRatio(INK.black, set.accent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  // The evening lavender was made lighter at the owner's request: it keeps 3:1 on the cards it sits on
  // and stays just under it (>= 2.8) on the page background.
  it.each(accents)('%s accent stands out from the background and cards', (name, set) => {
    expect(contrastRatio(set.accent, tokens.bg)).toBeGreaterThanOrEqual(name === 'evening' ? 2.8 : 3);
    expect(contrastRatio(set.accent, tokens.card)).toBeGreaterThanOrEqual(3);
  });

  it.each(accents)('%s chip text reads on the chip and on the card (4.5:1)', (_name, set) => {
    expect(contrastRatio(set.chipInk, set.chip)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(set.chipInk, tokens.card)).toBeGreaterThanOrEqual(4.5);
    // chip ink sits on the same side as the button ink would: dark on light chips, light on dark chips
    expect(luminance(set.chipInk) < luminance(set.chip)).toBe(readableOn(set.chip) === INK.black);
  });

  it('primary accent is dark/light enough to be used as text on the cards (4.5:1)', () => {
    expect(contrastRatio(tokens.accent, tokens.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens.accent, tokens.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('body text and muted text read on every surface', () => {
    for (const surface of [tokens.bg, tokens.card, tokens.cardAlt]) {
      expect(contrastRatio(tokens.ink, surface)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(tokens.muted, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('evening session palette uses this set', () => {
    expect(sessionPalette('e', tokens).accent).toBe(theme.evening[mode].accent);
  });
});
