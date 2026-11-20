/** Ticks every second until the target time: "٢:٠٥:٠٩". */
import { useEffect, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { formatCountdownClock } from '../../domain/arabic';

interface Props {
  targetMs: number;
  clock: () => Date;
  style?: StyleProp<TextStyle>;
  testID?: string;
}

export function LiveCountdown({ targetMs, clock, style, testID }: Props) {
  const [nowMs, setNowMs] = useState(() => clock().getTime());
  useEffect(() => {
    setNowMs(clock().getTime());
    const id = setInterval(() => setNowMs(clock().getTime()), 1000);
    return () => clearInterval(id);
  }, [clock, targetMs]);
  return (
    <Text testID={testID} style={style} accessibilityLiveRegion="none">
      {formatCountdownClock(nowMs, targetMs)}
    </Text>
  );
}
