import { claimsSwipe, dragIntent, enterFrom, ENTER_OFFSET, SWIPE_MIN, swipeIntent } from '../../src/ui/useSwipeCards';

describe('swiping between zikr cards', () => {
  it('claims only clearly horizontal drags, so the text still scrolls and taps still count', () => {
    expect(claimsSwipe(40, 5)).toBe(true);
    expect(claimsSwipe(-40, 10)).toBe(true);
    expect(claimsSwipe(8, 0)).toBe(false); // a tap that wobbles
    expect(claimsSwipe(30, 40)).toBe(false); // vertical scroll
  });

  it('follows the reading direction: in Arabic dragging right brings the next card', () => {
    expect(dragIntent(50, true)).toBe('next');
    expect(dragIntent(-50, true)).toBe('prev');
    expect(dragIntent(-50, false)).toBe('next');
    expect(dragIntent(50, false)).toBe('prev');
  });

  it('commits on distance or a quick fling, and springs back on a short drag', () => {
    expect(swipeIntent(SWIPE_MIN, 0, true)).toBe('next');
    expect(swipeIntent(-SWIPE_MIN, 0, true)).toBe('prev');
    expect(swipeIntent(30, 0.1, true)).toBeNull();
    expect(swipeIntent(30, 0.8, true)).toBe('next');
    expect(swipeIntent(30, -0.8, true)).toBeNull(); // flung back the other way
    expect(swipeIntent(15, 2, true)).toBeNull();
  });

  it('brings the next card in from the end side and the previous from the start side', () => {
    expect(enterFrom('next', true)).toBe(-ENTER_OFFSET); // Arabic: next comes from the left
    expect(enterFrom('prev', true)).toBe(ENTER_OFFSET);
    expect(enterFrom('next', false)).toBe(ENTER_OFFSET);
    expect(enterFrom('prev', false)).toBe(-ENTER_OFFSET);
  });
});
