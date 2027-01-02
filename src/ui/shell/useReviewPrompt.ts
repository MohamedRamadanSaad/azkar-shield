/**
 * When «قيِّم درع المسلم» shows (Mohamed, 21 Dec, design ب): each time the app comes to the
 * foreground it notes an open (domain/reviewPrompt says which count), then, on the home
 * page with nothing else up (the adhan screen, «المزيد», the first tour), after a short settle, asks
 * whether the rules allow the card now.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { answer, noteOpen, shouldAsk, type ReviewAnswer, type ReviewPromptState } from '../../domain/reviewPrompt';
import { requestReview } from '../../../modules/store-review';
import { IPHONE } from '../../phone';
import { loadReviewPrompt, saveReviewPrompt } from '../../services/reviewPrompt';
import { useOnForeground } from '../useOnForeground';

/** How long the home page settles before the card may show. */
export const REVIEW_SETTLE_MS = 2500;

export function useReviewPrompt(busy: boolean): { visible: boolean; went: boolean; answer: (a: ReviewAnswer) => void } {
  const state = useRef<ReviewPromptState | null>(null);
  const [visible, setVisible] = useState(false);
  // Gone to the store from this card: it waits behind it, and coming back he can say he has rated.
  const [went, setWent] = useState(false);
  const [opens, setOpens] = useState(0);

  const noteNow = useCallback(() => {
    void (async () => {
      const s = state.current ?? (await loadReviewPrompt());
      const next = noteOpen(s, Date.now());
      state.current = next;
      if (next !== s) saveReviewPrompt(next);
      setOpens(next.opens);
    })();
  }, []);
  useEffect(() => noteNow(), [noteNow]);
  useOnForeground(noteNow);

  useEffect(() => {
    if (busy || visible) return undefined;
    const timer = setTimeout(() => {
      const s = state.current;
      if (s && shouldAsk(s, Date.now(), false)) {
        // Apple allows its own sheet only, never a card of the app's (App Review Guidelines, 5.6.1); it shows it three times a year at most.
        if (IPHONE) {
          const next = answer(s, 'later', Date.now());
          state.current = next;
          saveReviewPrompt(next);
          void requestReview();
          return;
        }
        setWent(false);
        setVisible(true);
      }
    }, REVIEW_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [busy, opens, visible]);

  // Something else came up (the adhan, a notification's page): the card steps aside unanswered.
  useEffect(() => {
    if (busy && visible) setVisible(false);
  }, [busy, visible]);

  const onAnswer = useCallback((a: ReviewAnswer) => {
    if (a === 'rate') setWent(true);
    else setVisible(false);
    const s = state.current;
    // One card is one ask: put away after the store, it is not counted again.
    if (!s || (went && a !== 'rated')) return;
    const next = answer(s, a, Date.now());
    state.current = next;
    saveReviewPrompt(next);
  }, [went]);

  return { visible, went, answer: onAnswer };
}
