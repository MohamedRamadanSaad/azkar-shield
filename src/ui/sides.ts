/**
 * Placing a drawing on a physical side. On the phone (Fabric) a right-to-left layout swaps
 * `left` and `right` (I18nManager.doLeftAndRightSwapInRTL), while the web preview takes them
 * as written: the same style put the «المصحف المعلّم» drawing on opposite sides of the two
 * (Mohamed's phone, 15 Dec). These give the same place on both.
 */
import { Platform } from 'react-native';

const swaps = Platform.OS !== 'web';

/** `n` from the physical left edge. */
export const physicalLeft = (rtl: boolean, n: number | `${number}%`) => (rtl && swaps ? { right: n } : { left: n });
/** `n` from the physical right edge. */
export const physicalRight = (rtl: boolean, n: number | `${number}%`) => (rtl && swaps ? { left: n } : { right: n });
/** `n` from the side where a line ends: the left in Arabic, the right in the other languages. */
export const atEnd = (rtl: boolean, n: number) => (rtl ? physicalLeft(rtl, n) : physicalRight(rtl, n));
