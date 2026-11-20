import { AZKAR } from '../../src/data/azkar';
import { GEM_OUTLINE, STAR_PATH, iconPath } from '../../src/data/icons';
import { boardSvg, fillLevel, shieldSvg } from '../../src/widget/svg';

describe('shieldSvg', () => {
  it('is empty at 0% and full at 100%', () => {
    expect(fillLevel(0)).toBe(128);
    expect(fillLevel(100)).toBe(6);
    expect(fillLevel(50)).toBe(67);
  });

  it('clamps out-of-range percentages', () => {
    expect(fillLevel(-10)).toBe(128);
    expect(fillLevel(140)).toBe(6);
    expect(shieldSvg(140)).toContain('١٠٠٪');
  });

  it('writes the percentage in Arabic digits', () => {
    expect(shieldSvg(44)).toContain('٤٤٪');
  });

  it('switches the percentage text to dark ink once the gold covers it', () => {
    expect(shieldSvg(30)).toContain('fill="#FFFFFF">');
    expect(shieldSvg(60)).toContain('fill="#2E2106">');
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
  const cells = AZKAR.map((z, i) => ({ icon: z.icon, essential: z.essential, lit: i < 10 }));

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
    expect(svg.split(GEM_OUTLINE).length - 1).toBe(15);
    // Essentials among the first 10 (done): indices 0-5 → 6 glowing gems.
    expect(svg.match(/fill-opacity="0.35"/g)).toHaveLength(6);
  });

  it('uses the evening icon variant in the evening', () => {
    const svg = boardSvg(cells, 'e');
    expect(svg).toContain(iconPath('dawn', 'e'));
    expect(svg).not.toContain(iconPath('dawn', 'm'));
  });
});
