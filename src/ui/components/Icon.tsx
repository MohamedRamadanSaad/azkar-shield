/** Line icons used across the app (24×24, 2 px stroke). */
import Svg, { Path } from 'react-native-svg';

export const ICONS = {
  home: 'M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  azkar: 'M12 2.8l2.6 2.6h3.6v3.6L20.8 12l-2.6 2.6v3.6h-3.6L12 20.8l-2.6-2.6H5.8v-3.6L3.2 12l2.6-2.6V5.8h3.6zM12 8.5v7M8.5 12h7',
  // Prayer beads on a loop with a tassel (eight beads, open at the bottom).
  misbaha: 'M7.05 15.63a1.7 1.7 0 1 0 3.40 0a1.7 1.7 0 1 0 -3.40 0zM4.09 11.92a1.7 1.7 0 1 0 3.40 0a1.7 1.7 0 1 0 -3.40 0zM4.44 7.18a1.7 1.7 0 1 0 3.40 0a1.7 1.7 0 1 0 -3.40 0zM7.93 3.95a1.7 1.7 0 1 0 3.40 0a1.7 1.7 0 1 0 -3.40 0zM12.67 3.95a1.7 1.7 0 1 0 3.40 0a1.7 1.7 0 1 0 -3.40 0zM16.16 7.18a1.7 1.7 0 1 0 3.40 0a1.7 1.7 0 1 0 -3.40 0zM16.51 11.92a1.7 1.7 0 1 0 3.40 0a1.7 1.7 0 1 0 -3.40 0zM13.55 15.63a1.7 1.7 0 1 0 3.40 0a1.7 1.7 0 1 0 -3.40 0zM10.45 16.2L12 17L13.55 16.2M12 17v1.7M12 18.7l-1.6 3M12 18.7l1.6 3',
  stats: 'M5 20V12M10 20V6M15 20v-9M20 20V9M3 20.5h18',
  qibla: 'M4 8.5 12 5l8 3.5v9L12 21l-8-3.5zM4 8.5 12 12l8-3.5M12 12v9M7 10.2v3',
  calendar: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10h16M8 3.5V7M16 3.5V7M8 14h2M14 14h2M8 17h2',
  // Eight identical teeth computed around the centre (12, 12), so the gear is exactly symmetric.
  settings: 'M10.02 4.87 L10.25 2.56 L13.75 2.56 L13.98 4.87 L15.64 5.56 L17.44 4.09 L19.91 6.56 L18.44 8.36 L19.13 10.02 L21.44 10.25 L21.44 13.75 L19.13 13.98 L18.44 15.64 L19.91 17.44 L17.44 19.91 L15.64 18.44 L13.98 19.13 L13.75 21.44 L10.25 21.44 L10.02 19.13 L8.36 18.44 L6.56 19.91 L4.09 17.44 L5.56 15.64 L4.87 13.98 L2.56 13.75 L2.56 10.25 L4.87 10.02 L5.56 8.36 L4.09 6.56 L6.56 4.09 L8.36 5.56ZM12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9h17M3.5 15h17M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4',
  pin: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  flame: 'M12 21c3.6 0 6-2.4 6-5.8 0-3.4-2.6-5.4-3.6-8.7-1.6 1.2-2.2 2.7-2.2 4.2-1.2-.8-1.9-2.2-1.9-3.7C7.6 9 6 11.8 6 15.2 6 18.6 8.4 21 12 21z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  restart: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7',
  close: 'M6 6l12 12M18 6 6 18',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  hisn: 'M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6zM8.5 10.5c1.2-.5 2.4-.5 3.5.4 1.1-.9 2.3-.9 3.5-.4v4.6c-1.2-.5-2.4-.5-3.5.4-1.1-.9-2.3-.9-3.5-.4zM12 10.9v4.6',
  more: 'M4 7h16M4 12h16M4 17h16',
  search: 'M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM16 16l4 4',
  bookmark: 'M7 4h10v16l-5-3-5 3z',
  share: 'M8.2 11 15.8 7M8.2 13l7.6 4M8.4 12a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0zM20.4 6a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0zM20.4 18a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0z',
  star: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
} as const;

export type IconName = keyof typeof ICONS;

interface Props {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
  fill?: string;
  testID?: string;
}

export function Icon({ name, size = 24, color, strokeWidth = 2, fill = 'none', testID }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" testID={testID}>
      <Path d={ICONS[name]} fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
