/**
 * Live countdown to a moment. One tick per real second drives both the words
 * («بعد ٥ ساعات و١٨ دقيقة») and the clock («٥:١٨:٥٤»), so they always agree.
 * The tick is its own timer, aligned to the clock's second boundaries, and is
 * never restarted by the screen re-rendering (taps on the counter, etc.).
 * It only runs while the app is in the foreground.
 */
import { useEffect, useRef, useState } from 'react';
import { AppState, Text, type StyleProp, type TextStyle } from 'react-native';
import type { Fmt } from '../../i18n/format';

export function useNowMs(clock: () => Date, periodMs = 1000): number {
  const clockRef = useRef(clock);
  clockRef.current = clock;
  const [nowMs, setNowMs] = useState(() => clock().getTime());
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | null = null;
    // Each tick reads the clock and waits until just after the next period
    // boundary, so the display changes when the real second changes.
    const tick = () => {
      const t = clockRef.current().getTime();
      // The same second (or minute) again, as when a kept page is shown: nothing to redraw.
      setNowMs((was) => (Math.floor(was / periodMs) === Math.floor(t / periodMs) ? was : t));
      id = setTimeout(tick, periodMs - (t % periodMs) + 15);
    };
    const stop = () => {
      if (id) clearTimeout(id);
      id = null;
    };
    const start = () => {
      stop();
      tick();
    };
    start();
    const sub = AppState.addEventListener?.('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      stop();
      sub?.remove();
    };
  }, [periodMs]);
  return nowMs;
}

export function useCountdown(targetMs: number, clock: () => Date, f: Fmt) {
  const nowMs = useNowMs(clock);
  return { phrase: f.countdown(nowMs, targetMs), clock: f.countdownClock(nowMs, targetMs) };
}

interface Props {
  targetMs: number;
  clock: () => Date;
  f: Fmt;
  /** What to show: the h:mm:ss clock or the words. */
  show?: 'clock' | 'phrase';
  style?: StyleProp<TextStyle>;
  testID?: string;
}

export function LiveCountdown({ targetMs, clock, f, show = 'clock', style, testID }: Props) {
  const c = useCountdown(targetMs, clock, f);
  return (
    <Text testID={testID} style={style}>
      {show === 'clock' ? c.clock : c.phrase}
    </Text>
  );
}
