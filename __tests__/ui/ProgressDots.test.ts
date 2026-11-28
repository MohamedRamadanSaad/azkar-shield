import { dotLayout } from '../../src/ui/components/ProgressDots';

describe('dotLayout', () => {
  it.each([[32, 160], [32, 240], [15, 180], [7, 300]])('fits %i dots in %ipx, the current one longer', (count, available) => {
    const { gap, size } = dotLayout(count, available);
    const used = size * (count - 1) + Math.round(size * 2.6) + gap * (count - 1);
    expect(used).toBeLessThanOrEqual(available + 1);
    expect(size).toBeGreaterThanOrEqual(3);
  });
});
