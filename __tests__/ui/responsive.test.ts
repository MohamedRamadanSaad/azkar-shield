import { fitMedal } from '../../src/ui/components/MedallionBoard';
import { textSize } from '../../src/ui/screens/MisbahaScreen';
import { widgetScale } from '../../src/widget/ShieldWidgets';

describe('sizes that follow the screen', () => {
  it('fits a row of medals to the width, never larger than asked', () => {
    expect(fitMedal(19, 16, 2, 400)).toBe(19);
    expect(fitMedal(19, 16, 2, 296)).toBe(16);
    expect(fitMedal(32, 8, 4, 252)).toBe(28);
    expect(fitMedal(19, 16, 2, 100)).toBe(12);
    expect(fitMedal(19, 16, 2)).toBe(19);
  });

  it('scales widgets down on small cells, never up', () => {
    expect(widgetScale(undefined)).toBe(1);
    expect(widgetScale({ width: 400, height: 400 })).toBe(1);
    expect(widgetScale({ width: 300, height: 150 }, 183)).toBeCloseTo(300 / 368);
    expect(widgetScale({ width: 200, height: 100 }, 183)).toBe(0.72);
  });

  it('sizes the tasbeeh by its letters and the room the phone has', () => {
    expect(textSize('سُبْحَانَ اللَّهِ')).toBe(46);
    expect(textSize('سُبْحَانَ اللَّهِ', 320, 568)).toBeLessThan(46);
    expect(textSize('x'.repeat(300), 320, 568)).toBe(18);
  });
});
