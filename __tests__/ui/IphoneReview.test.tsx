/** On the iPhone the rating is asked for by Apple's own sheet, and the app's card never shows. */
import { renderHook } from '@testing-library/react-native';
import { act } from 'react';

jest.mock('../../src/phone', () => ({ IPHONE: true }));
const mockAsk = jest.fn(async () => 'shown');
jest.mock('../../modules/store-review', () => ({ requestReview: () => mockAsk() }));
const mockSave = jest.fn();
jest.mock('../../src/services/reviewPrompt', () => ({
  loadReviewPrompt: async () => ({ opens: 9, firstAt: 1, lastAt: 1, asks: 0, nextAt: 4, askedAt: 0, closed: null }),
  saveReviewPrompt: (s: unknown) => mockSave(s),
}));
// eslint-disable-next-line import/first
import { REVIEW_SETTLE_MS, useReviewPrompt } from '../../src/ui/shell/useReviewPrompt';

test('asks once through Apple, with no card', async () => {
  jest.useFakeTimers();
  const { result } = await renderHook(() => useReviewPrompt(false));
  await act(async () => { await jest.advanceTimersByTimeAsync(REVIEW_SETTLE_MS + 100); });
  await act(async () => { await jest.advanceTimersByTimeAsync(REVIEW_SETTLE_MS * 4); });
  expect(mockAsk).toHaveBeenCalledTimes(1);
  expect(result.current.visible).toBe(false);
  expect(mockSave).toHaveBeenLastCalledWith(expect.objectContaining({ asks: 1 }));
  jest.useRealTimers();
});
