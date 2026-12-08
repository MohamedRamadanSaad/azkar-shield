/**
 * Phones whose makers stop apps in the background (Mohamed, 8 Dec: the adhan sounded only while
 * the app was still open in the background). Android keeps the app's alarm-clock alarms when it is
 * closed, but a force stop clears them, and these makers force-stop on a swipe from the recent apps
 * unless the app may «auto start». The groups decide which steps and buttons the app shows.
 */
export type MakerGroup = 'xiaomi' | 'huawei' | 'oppo' | 'vivo' | 'samsung' | 'transsion' | 'other';

const GROUPS: readonly (readonly [MakerGroup, readonly string[]])[] = [
  ['xiaomi', ['xiaomi', 'redmi', 'poco', 'blackshark']],
  ['huawei', ['huawei', 'honor']],
  ['oppo', ['oppo', 'realme', 'oneplus']],
  ['vivo', ['vivo', 'iqoo']],
  ['samsung', ['samsung']],
  ['transsion', ['infinix', 'tecno', 'itel', 'transsion']],
];

export function makerGroup(maker: string): MakerGroup {
  const m = maker.trim().toLowerCase();
  for (const [group, names] of GROUPS) if (names.some((n) => m.includes(n))) return group;
  return 'other';
}

/** Makers that have an «auto start» page the app can open (KeepAlive.kt). */
export const hasAutostart = (g: MakerGroup): boolean => g !== 'samsung' && g !== 'other';
