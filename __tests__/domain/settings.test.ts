import { mergeSettings } from '../../src/domain/settings';

describe('widget text size', () => {
  it('keeps 0.1 steps between 0.8 and 1.4, and 1 when unset or broken', () => {
    expect(mergeSettings({}).widgetFont).toBe(1);
    expect(mergeSettings({ widgetFont: 1.23 }).widgetFont).toBe(1.2);
    expect(mergeSettings({ widgetFont: 3 }).widgetFont).toBe(1.4);
    expect(mergeSettings({ widgetFont: 0.1 }).widgetFont).toBe(0.8);
    expect(mergeSettings({ widgetFont: 'x' }).widgetFont).toBe(1);
  });
});
