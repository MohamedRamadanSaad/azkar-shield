import { AZKAR } from '../../src/data/azkar';
import { GEM_OUTLINE, STAR_PATH, iconPath } from '../../src/data/icons';
import { boardSvg, fillLevel, shieldSvg } from '../../src/widget/svg';
import { EMERALD, RIM_GOLD, SHIELD_PATH, SHIELD_RIGHT, SHIELD_RIM, waveAmplitude, wavePath } from '../../src/art/shield';

describe('shieldSvg', () => {
  it('is empty at 0% and full at 100%', () => {
    expect(fillLevel(0)).toBe(128);
    expect(fillLevel(100)).toBe(6);
    expect(fillLevel(50)).toBe(67);
  });

  it('clamps out-of-range percentages', () => {
    expect(fillLevel(-10)).toBe(128);
    expect(fillLevel(140)).toBe(6);
    expect(shieldSvg(140)).toContain('>100%<');
  });

  it('writes the given (localized) label in white bold with a dark halo', () => {
    const svg = shieldSvg(44, 120, 'dark', '٤٤٪');
    expect(svg).toContain(`fill="#FFFFFF">٤٤٪<`);
    expect(svg).toContain(`fill="${EMERALD.ink}" stroke="${EMERALD.ink}"`);
    expect(svg.match(/>٤٤٪</g)).toHaveLength(2); // halo + face
    expect(svg).toContain('font-weight="900"');
    expect(svg).toContain('stroke-width="5"');
  });

  it('lights up like water rising: a back wave, the two facets and a gold crest; flat when empty or full', () => {
    expect(waveAmplitude(0)).toBe(0);
    expect(waveAmplitude(100)).toBe(0);
    expect(waveAmplitude(50)).toBeGreaterThan(2);
    const half = shieldSvg(50);
    // The back wave, then the same water once per facet (the right one through the right half).
    expect(half.match(/L240 140 L0 140 Z/g)).toHaveLength(3);
    expect(half).toContain('<g clip-path="url(#sx)">');
    expect(half).toContain(`stroke="${RIM_GOLD.light}" stroke-opacity="0.9"`);
    expect(shieldSvg(100)).not.toContain('stroke-opacity="0.9"');
    expect(shieldSvg(0)).not.toContain('clip-path=');
  });

  it('is the app icon\'s shield: its outline, emerald facets and a gold rim line', () => {
    const svg = shieldSvg(60);
    expect(svg).toContain(`<clipPath id="sc"><path d="${SHIELD_PATH}"/></clipPath>`);
    expect(svg).toContain(`<clipPath id="sx"><path d="${SHIELD_RIGHT}"/></clipPath>`);
    expect(svg).toContain(`stop-color="${EMERALD.leftTop}"`);
    expect(svg).toContain(`stop-color="${EMERALD.rightBottom}"`);
    expect(svg).toContain(`<path d="${SHIELD_RIM}" fill="none" stroke="url(#sg)"`);
    // The facets keep their colours at every level: the gradients span the shield, not the water.
    expect(svg).toContain('gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="128"');
  });

  it('draws the rim line as the outline at 0.87 about the middle', () => {
    const points = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const outline = points(SHIELD_PATH);
    const rim = points(SHIELD_RIM);
    expect(rim).toHaveLength(outline.length);
    outline.forEach(([x, y], i) => {
      expect(rim[i]![0]).toBeCloseTo(60 + (x! - 60) * 0.87, 0);
      expect(rim[i]![1]).toBeCloseTo(67 + (y! - 67) * 0.87, 0);
    });
    // The right half is the outline's first half, closed down the middle.
    expect(SHIELD_PATH.startsWith(SHIELD_RIGHT.replace(/ Z$/, ''))).toBe(true);
  });

  it('tints the unlit part a little more on a light background', () => {
    expect(shieldSvg(30, 120, 'dark')).toContain(`fill="${EMERALD.glass}" fill-opacity="0.17"`);
    expect(shieldSvg(30, 120, 'light')).toContain(`fill="${EMERALD.glass}" fill-opacity="0.24"`);
  });

  it('wave shape loops seamlessly over one period', () => {
    const d = wavePath(60, 3, 0);
    const ys = [...d.matchAll(/L?(\d+\.\d) (\d+\.\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const at = (x: number) => ys.find(([xx]) => xx === x)?.[1];
    expect(at(0)).toBeCloseTo(at(120)!, 5);
    expect(at(30)).toBeCloseTo(at(150)!, 5);
  });

  it('produces well-formed SVG', () => {
    const svg = shieldSvg(75, 96);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('width="96"');
    expect(svg.match(/<g/g)?.length).toBe(svg.match(/<\/g>/g)?.length);
  });
});

describe('boardSvg', () => {
  // The board's medallions: every zikr but the opening line, which has none.
  const cells = AZKAR.filter((z) => z.virtue).map((z, i) => ({ icon: z.icon, essential: z.essential, lit: i < 10 }));

  it('draws one medallion per zikr in an 8x4 grid', () => {
    const svg = boardSvg(cells, 'm');
    expect(svg.split(STAR_PATH).length - 1).toBe(32);
    expect(svg).toContain('width="348"'); // 8*40 + 7*4
    expect(svg).toContain('height="178"'); // 6 + 4*40 + 3*4
  });

  it('lights exactly the done azkar', () => {
    const svg = boardSvg(cells, 'm');
    expect(svg.match(/fill="#E9C35A" fill-opacity="1"/g)).toHaveLength(10);
  });

  it('puts a sapphire on each essential zikr, glowing only when done', () => {
    const svg = boardSvg(cells, 'm');
    expect(svg.split(GEM_OUTLINE).length - 1).toBe(13);
    // Essentials among the first 10 (done): indices 0-5 → 6 glowing gems.
    expect(svg.match(/fill-opacity="0.35"/g)).toHaveLength(6);
  });

  it('lays the first zikr at the top-right in Arabic', () => {
    const ltr = boardSvg(cells, 'm', 8, 40, 4, 'dark', false);
    const rtl = boardSvg(cells, 'm', 8, 40, 4, 'dark', true);
    expect(ltr.indexOf('translate(0 6)')).toBeGreaterThan(-1);
    expect(rtl.indexOf('translate(308 6)')).toBeLessThan(rtl.indexOf('translate(264 6)'));
    expect(rtl.split('<g transform="translate(')[1].startsWith('308 6')).toBe(true);
  });

  it('gives each gem a small shine', () => {
    expect(boardSvg(cells, 'm').split('M7 3h5l-3.5 5.5H3z').length - 1).toBe(13);
  });

  it('uses the evening icon variant in the evening', () => {
    const svg = boardSvg(cells, 'e');
    expect(svg).toContain(iconPath('dawn', 'e'));
    expect(svg).not.toContain(iconPath('dawn', 'm'));
  });
});
