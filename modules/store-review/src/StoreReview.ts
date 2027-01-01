/**
 * Rating the app on Google Play (Mohamed, 21 Dec): Play's in-app review sheet, with the store page as
 * the fallback. Android only; absent on iOS and in tests, where every call does nothing.
 *
 * Limits (Google's, not ours): Play decides whether the sheet appears (a quota, and only for installs
 * from Play, the internal testing track included); the app never learns whether the user rated.
 */
import { requireOptionalNativeModule } from 'expo';

export type ReviewOutcome = 'shown' | 'unavailable';

interface Native {
  requestReview(): Promise<ReviewOutcome>;
  openStorePage(): boolean;
  sharePicture?(uri: string, text: string, title: string): boolean;
}

const native = requireOptionalNativeModule<Native>('StoreReview');

/** Play's rating sheet; 'unavailable' when Play gave none (not from Play, quota, no Play services). */
export async function requestReview(): Promise<ReviewOutcome> {
  if (!native) return 'unavailable';
  try {
    return await native.requestReview();
  } catch {
    return 'unavailable';
  }
}

/** A picture with words under it, in the phone's sharing sheet. False where it could not be (an older build, iOS). */
export function sharePictureWith(uri: string, text: string, title: string): boolean {
  try {
    return native?.sharePicture?.(uri, text, title) === true;
  } catch {
    return false;
  }
}

/** The app's page in the Play Store app (or on the web). False when nothing could open it. */
export function openStorePage(): boolean {
  if (!native) return false;
  try {
    return native.openStorePage();
  } catch {
    return false;
  }
}

/** The sheet if Play gives one, else the store page. */
export async function rateApp(): Promise<'sheet' | 'store' | 'none'> {
  if ((await requestReview()) === 'shown') return 'sheet';
  return openStorePage() ? 'store' : 'none';
}
