/**
 * When «قيِّم درع المسلم» shows (Mohamed, 21 Dec, design ب): each time the app comes to the
 * foreground it notes an open (domain/reviewPrompt counts one per 4 hours at most), then, on the home
 * page with nothing else up (the adhan screen, «المزيد», the first tour), after a short settle, asks
 * whether the rules allow the card now.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { answer, noteOpen, shouldAsk, type ReviewAnswer, type ReviewPromptState } from '../../domain/reviewPrompt';
import { loadReviewPrompt, saveReviewPrompt } from '../../services/reviewPrompt';
import { useOnForeground } from '../useOnForeground';

/** How long the home page settles before the card may show. */
export const REVIEW_SETTLE_MS = 2500;

export function useReviewPrompt(busy: boolean): { visible: boolean; answer: (a: ReviewAnswer) => void } {
  const state = useRef<ReviewPromptState | null>(null);
  const [visible, setVisible] = useState(false);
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
      if (s && shouldAsk(s, Date.now(), false)) setVisible(true);
    }, REVIEW_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [busy, opens, visible]);

  // Something else came up (the adhan, a notification's page): the card steps aside unanswered.
  useEffect(() => {
    if (busy && visible) setVisible(false);
  }, [busy, visible]);

  const onAnswer = useCallback((a: ReviewAnswer) => {
    setVisible(false);
    const s = state.current;
    if (!s) return;
    const next = answer(s, a);
    state.current = next;
    saveReviewPrompt(next);
  }, []);

  return { visible, answer: onAnswer };
}
