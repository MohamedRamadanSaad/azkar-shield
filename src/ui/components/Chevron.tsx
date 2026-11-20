/**
 * Arrow icon drawn as SVG. Text glyphs like "›" get mirrored by the bidi
 * algorithm in RTL layouts, so arrows are drawn instead and point exactly
 * where they are told to.
 */
import Svg, { Path } from 'react-native-svg';

interface Props {
  direction: 'left' | 'right';
  color: string;
  size?: number;
  testID?: string;
}

export function Chevron({ direction, color, size = 20, testID }: Props) {
  return (
    <Svg testID={testID} width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      <Path
        testID={testID ? `${testID}-path` : undefined}
        d={direction === 'right' ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}
        fill="none"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
