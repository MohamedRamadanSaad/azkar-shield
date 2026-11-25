import { sessionPalette, tokensFor } from '../../src/ui/theme';
import { THEMES } from '../../src/ui/themes';

describe('session palettes follow the appearance switch', () => {
  it('keeps the evening light in light mode and dark in dark mode, only the accent changes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const t = tokensFor('emerald', mode);
      const evening = sessionPalette('e', t);
      expect(evening.bg).toBe(t.bg);
      expect(evening.card).toBe(t.card);
      expect(evening.ink).toBe(t.ink);
      expect(evening.accent).toBe(THEMES[0].evening[mode].accent);
      expect(evening.accent).not.toBe(t.accent);
      expect(sessionPalette('m', t)).toBe(t);
    }
    expect(sessionPalette('e', tokensFor('emerald', 'light')).bg).not.toBe(sessionPalette('e', tokensFor('emerald', 'dark')).bg);
  });

  it('gives the evening every theme its own second colour for the current mode', () => {
    for (const theme of THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const set = theme.evening[mode];
        const evening = sessionPalette('e', tokensFor(theme.id, mode));
        expect(evening).toMatchObject({ accent: set.accent, onAccent: set.onAccent, chip: set.chip, chipInk: set.chipInk });
      }
    }
  });
});
