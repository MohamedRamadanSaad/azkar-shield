import { EVENING_ACCENT, sessionPalette, tokensFor } from '../../src/ui/theme';

describe('session palettes follow the appearance switch', () => {
  it('keeps the evening light in light mode and dark in dark mode, only the accent turns gold', () => {
    for (const mode of ['light', 'dark'] as const) {
      const t = tokensFor('emerald', mode);
      const evening = sessionPalette('e', t);
      expect(evening.bg).toBe(t.bg);
      expect(evening.card).toBe(t.card);
      expect(evening.ink).toBe(t.ink);
      expect(evening.accent).toBe(EVENING_ACCENT[mode].accent);
      expect(sessionPalette('m', t)).toBe(t);
    }
    expect(sessionPalette('e', tokensFor('emerald', 'light')).bg).not.toBe(sessionPalette('e', tokensFor('emerald', 'dark')).bg);
  });
});
