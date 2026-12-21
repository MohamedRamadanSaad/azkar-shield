/** Line icons used across the app (24×24, 2 px stroke). */
import Svg, { Path } from 'react-native-svg';

export const ICONS = {
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0',
  bellOff: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0M4 4l16 16',
  music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  mic: 'M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3zM5 10a7 7 0 0 0 14 0M12 17v5',
  play: 'M6 4l14 8-14 8z',
  /** Listening to a tasmee recording. */
  pause: 'M7 4h3v16H7zM14 4h3v16h-3z',
  sliders: 'M4 7h10M18 7h2M14 4.5v5M4 12h3M11 12h9M7 9.5v5M4 17h12M20 17h0M16 14.5v5',
  power: 'M18.4 6.6a9 9 0 1 1-12.8 0M12 2v10',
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
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  /** Ending a Talib programme (Mohamed, 21 Dec). */
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  restart: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7',
  close: 'M6 6l12 12M18 6 6 18',
  /** Chevrons for «go» affordances; `back`/`forward` are logical and flipped for RTL by the caller. */
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2',
  chevronRight: 'M9 5l7 7-7 7',
  chevronLeft: 'M15 5l-7 7 7 7',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  hisn: 'M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6zM8.5 10.5c1.2-.5 2.4-.5 3.5.4 1.1-.9 2.3-.9 3.5-.4v4.6c-1.2-.5-2.4-.5-3.5.4-1.1-.9-2.3-.9-3.5-.4zM12 10.9v4.6',
  more: 'M4 7h16M4 12h16M4 17h16',
  contents: 'M4 5.5h2v2H4zM4 11h2v2H4zM4 16.5h2v2H4zM9.5 6.5H20M9.5 12H20M9.5 17.5H20',
  search: 'M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM16 16l4 4',
  bookmark: 'M7 4h10v16l-5-3-5 3z',
  share: 'M8.2 11 15.8 7M8.2 13l7.6 4M8.4 12a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0zM20.4 6a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0zM20.4 18a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0z',
  star: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  // موسوعة الأحاديث: the tab and the seven root topics.
  // رياض الصالحين: an open book with a young plant growing from it (a garden of the righteous).
  riyadh: 'M3.5 13.2c2.8-.9 5.6-.6 8.5 1 2.9-1.6 5.7-1.9 8.5-1v6.3c-2.8-1-5.6-.7-8.5 1-2.9-1.7-5.7-2-8.5-1zM12 14.2v6.3M12 14V7.2M12 10.2c-2.7.1-4.4-1.4-4.6-4.1 2.7-.1 4.4 1.4 4.6 4.1zM12 8.6c.3-2.6 2-4.1 4.7-4-.2 2.7-1.9 4.1-4.7 4z',
  hadith: 'M4 5.5c2.6-1 5.3-1 8 .8 2.7-1.8 5.4-1.8 8-.8V19c-2.6-1-5.3-1-8 .8-2.7-1.8-5.4-1.8-8-.8zM12 6.3v13.5M7 9.2c1-.2 2-.1 3 .3M7 12.2c1-.2 2-.1 3 .3M14 9.5c1-.4 2-.5 3-.3M14 12.5c1-.4 2-.5 3-.3',
  quran: 'M6 3.5h10.5A1.5 1.5 0 0 1 18 5v15.5H7.5A1.5 1.5 0 0 1 6 19zM6 18a1.5 1.5 0 0 1 1.5-1.5H18M12 7l1.1 2.2 2.4.3-1.8 1.6.5 2.4L12 12.3l-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z',
  scroll: 'M7 4h11a2 2 0 0 1 0 4h-1v10a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h1zM17 8V6M7 16V6M10 9h4M10 12h4',
  creed: 'M12 3 4.5 7v5c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V7zM15 10.5A3.5 3.5 0 1 1 11 7a2.8 2.8 0 1 0 4 3.5z',
  scale: 'M12 4v16M8 20h8M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0zM12 4a1.3 1.3 0 1 0 0 .01',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  dawah: 'M4 10v4a1 1 0 0 0 1 1h2l5 4V5L7 9H5a1 1 0 0 0-1 1zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11',
  history: 'M4 20h16M5 20V10l7-5 7 5v10M9 20v-5h6v5M12 5V3',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  /** Two speech bubbles: our page on social media. */
  community: 'M4 5h11a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1H9l-3.5 3v-3H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM18 9h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-1.5v2.6L15.5 17H11a1 1 0 0 1-1-1v-.5',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  textSmaller: 'M3 18 7.5 6 12 18M4.6 14h5.8M15 12h6',
  textLarger: 'M3 18 7.5 6 12 18M4.6 14h5.8M15 12h6M18 9v6',
  /** «التجويد الملوّن»: a painter's palette (no letter shapes, which could read as Quran text). */
  palette: 'M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-.6-.3-1-.6-1.4-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3zM7.5 12a1 1 0 1 0 0 .01M10 7.5a1 1 0 1 0 0 .01M14.5 7.5a1 1 0 1 0 0 .01M17 11a1 1 0 1 0 0 .01',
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
