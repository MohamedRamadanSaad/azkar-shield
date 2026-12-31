/** The deck of azkar (31 Dec): one number places every card, and its neighbours are ready before they are asked for. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Animated } from 'react-native';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { deferral } from '../../src/ui/deferred';
import { BESIDE, dragPlace, readyAround, REST_MS, slotStyle } from '../../src/ui/useDeck';
import * as Card from '../../src/ui/components/ZikrTicket';
import { renderWithApp } from '../helpers';

const at = (v: unknown) => (v as { __getValue: () => number }).__getValue();

describe('the deck', () => {
  it('goes with the finger, a card for a card’s width, and resists past its ends', () => {
    expect(dragPlace(3, 150, 300, true, 10)).toBe(3.5); // Arabic: dragged to the right, the next comes from the left
    expect(dragPlace(3, 150, 300, false, 10)).toBe(2.5);
    expect(dragPlace(0, -120, 300, true, 10)).toBeCloseTo(-0.1);
    expect(dragPlace(9, 120, 300, true, 10)).toBeCloseTo(9.1);
  });

  it('keeps the card read and its neighbours', () => {
    expect(readyAround(0, 5, 1)).toEqual([0, 1]);
    expect(readyAround(3, 6, 2)).toEqual([1, 2, 3, 4, 5]);
    expect(readyAround(3, 5, 0)).toEqual([3]);
  });

  it('puts the next card on the left in Arabic, small and faint, whole when it is read', () => {
    const place = new Animated.Value(2);
    const s = slotStyle(place, 3, 300, true);
    const [x, k] = s.card.transform as [{ translateX: unknown }, { scale: unknown }];
    expect([at(x.translateX), at(k.scale), at(s.card.opacity)]).toEqual([-300, BESIDE.scale, BESIDE.opacity]);
    place.setValue(3);
    expect([at(x.translateX), at(k.scale), at(s.card.opacity)]).toEqual([0, 1, 1]);
    expect(at((slotStyle(new Animated.Value(2), 3, 300, false).card.transform[0] as { translateX: unknown }).translateX)).toBe(300);
  });

  it('a count draws no card again, and a move makes only the one that comes near', async () => {
    deferral.on = true;
    const seam = jest.spyOn(Card, 'TicketSeam');
    try {
      await renderWithApp(<AzkarScreen initialKind="m" initialAt={3} />);
      expect(screen.getAllByTestId('zikr-text', { includeHiddenElements: true })).toHaveLength(1); // the page opens with its card alone
      for (let i = 0; i < 3; i += 1) await act(() => new Promise((ok) => setTimeout(ok, REST_MS + 60)));
      expect(screen.getAllByTestId('zikr-text', { includeHiddenElements: true })).toHaveLength(5);
      expect(screen.getAllByTestId('zikr-text')).toHaveLength(1);
      seam.mockClear();
      await fireEvent.press(screen.getByTestId('tap-counter'));
      await act(() => new Promise((ok) => setTimeout(ok, 60)));
      expect(seam).not.toHaveBeenCalled();
      const title = screen.getByTestId('zikr-title').props.children;
      await fireEvent.press(screen.getByTestId('next'));
      expect(screen.getByTestId('zikr-title').props.children).not.toBe(title);
      expect(seam).not.toHaveBeenCalled(); // the move itself makes nothing
      await act(() => new Promise((ok) => setTimeout(ok, REST_MS + 60)));
      expect(seam).toHaveBeenCalled();
      expect(screen.getAllByTestId('zikr-text', { includeHiddenElements: true })).toHaveLength(5);
    } finally {
      deferral.on = false;
      seam.mockRestore();
    }
  });
});
