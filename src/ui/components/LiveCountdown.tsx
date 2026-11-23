/**
 * Live countdown to a moment. One 1-second tick drives both the words
 * («بعد ٥ ساعات و١٨ دقيقة») and the clock («٥:١٨:٥٤»), so they always agree.
 * The tick only runs while the app is in the foreground.
 */
import { useEffect, useState } from 'react';
import { AppState, Text, type StyleProp, type TextStyle } from 'react-native';
import type { Fmt } from '../../i18n/format';

export function useNowMs(clock: () => Date, periodMs = 1000): number {
  const [nowMs, setNowMs] = useState(() => clock().getTime());
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (id) clearInterval(id);
      setNowMs(clock().getTime());
      id = setInterval(() => setNowMs(clock().getTime()), periodMs);
    };
    const stop = () => {
      if (id) clearInterval(id);
      id = null;
    };
    start();
    const sub = AppState.addEventListener?.('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      stop();
      sub?.remove();
    };
  }, [clock, periodMs]);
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
