import {
  ASK_AT_OPENS,
  FIRST_DAY_MS,
  MAX_ASKS,
  OPEN_GAP_MS,
  REVIEW_PROMPT_DEFAULT,
  SNOOZE_OPENS,
  answer,
  noteOpen,
  reviewPromptOf,
  shouldAsk,
  type ReviewPromptState,
} from '../../src/domain/reviewPrompt';

const H = 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 21, 6);

/** n opens spaced `gap` apart from T0. */
function opens(n: number, gap = 6 * H, s: ReviewPromptState = REVIEW_PROMPT_DEFAULT, from = T0): { s: ReviewPromptState; at: number } {
  let at = from;
  for (let i = 0; i < n; i++) {
    s = noteOpen(s, at);
    if (i < n - 1) at += gap;
  }
  return { s, at };
}

describe('counting opens', () => {
  it('counts a return only after the gap', () => {
    let s = noteOpen(REVIEW_PROMPT_DEFAULT, T0);
    s = noteOpen(s, T0 + H);
    s = noteOpen(s, T0 + 3 * H);
    expect(s.opens).toBe(1);
    s = noteOpen(s, T0 + OPEN_GAP_MS);
    expect(s.opens).toBe(2);
    expect(s.firstAt).toBe(T0);
  });

  it('counts again when the clock went back', () => {
    const s = noteOpen(noteOpen(REVIEW_PROMPT_DEFAULT, T0), T0 - H);
    expect(s.opens).toBe(2);
  });
});

describe('when to ask', () => {
  it(`asks at the ${ASK_AT_OPENS}th open, not before`, () => {
    const three = opens(ASK_AT_OPENS - 1, 12 * H);
    expect(shouldAsk(three.s, three.at)).toBe(false);
    const four = opens(ASK_AT_OPENS, 12 * H);
    expect(shouldAsk(four.s, four.at)).toBe(true);
  });

  it('never on the first day, even after many opens', () => {
    const { s, at } = opens(ASK_AT_OPENS, OPEN_GAP_MS);
    expect(at - s.firstAt).toBeLessThan(FIRST_DAY_MS);
    expect(shouldAsk(s, at)).toBe(false);
    expect(shouldAsk(s, s.firstAt + FIRST_DAY_MS)).toBe(true);
  });

  it('never while the adhan or the azkar nudge is up', () => {
    const { s, at } = opens(ASK_AT_OPENS, 12 * H);
    expect(shouldAsk(s, at, true)).toBe(false);
  });

  it('«later» waits more opens, then asks again; at most MAX_ASKS times', () => {
    let { s, at } = opens(ASK_AT_OPENS, 12 * H);
    for (let i = 0; i < MAX_ASKS; i++) {
      expect(shouldAsk(s, at)).toBe(true);
      s = answer(s, 'later');
      expect(shouldAsk(s, at)).toBe(false);
      const more = opens(SNOOZE_OPENS, 12 * H, s, at + 12 * H);
      s = more.s;
      at = more.at;
    }
    expect(s.asks).toBe(MAX_ASKS);
    expect(shouldAsk(s, at)).toBe(false);
  });

  it('never again after rating or «never»', () => {
    const { s, at } = opens(ASK_AT_OPENS, 12 * H);
    for (const a of ['rate', 'never'] as const) {
      const after = opens(20, 12 * H, answer(s, a), at + 12 * H);
      expect(shouldAsk(after.s, after.at)).toBe(false);
    }
  });
});

describe('stored state', () => {
  it('fills missing or broken fields', () => {
    expect(reviewPromptOf(undefined)).toEqual(REVIEW_PROMPT_DEFAULT);
    expect(reviewPromptOf({ opens: -1, asks: 'x', closed: 'maybe', nextAt: NaN })).toEqual(REVIEW_PROMPT_DEFAULT);
    expect(reviewPromptOf({ opens: 5, closed: 'never' })).toMatchObject({ opens: 5, closed: 'never' });
  });
});
