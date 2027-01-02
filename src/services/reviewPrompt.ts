/**
 * Where «قيِّم درع المسلم» (Mohamed, 21 Dec, design ب) keeps its count of opens: one small JSON in
 * AsyncStorage, on the phone only. The rules are in domain/reviewPrompt.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import { openStorePage, requestReview } from '../../modules/store-review';
import { APP_PAGE, rateUrl } from '../domain/store';
import { IPHONE } from '../phone';
import { reviewPromptOf, type ReviewPromptState } from '../domain/reviewPrompt';

export const REVIEW_PROMPT_KEY = 'reviewPrompt.v1';

export async function loadReviewPrompt(): Promise<ReviewPromptState> {
  try {
    const raw = await AsyncStorage.getItem(REVIEW_PROMPT_KEY);
    return reviewPromptOf(raw ? JSON.parse(raw) : null);
  } catch {
    return reviewPromptOf(null);
  }
}

export function saveReviewPrompt(s: ReviewPromptState): void {
  AsyncStorage.setItem(REVIEW_PROMPT_KEY, JSON.stringify(s)).catch(() => undefined);
}

const PACKAGE = 'com.mramadan.muslimshield';

/**
 * The app's page in the Play Store, where the stars are (Mohamed, 21 Dec: the in-app sheet showed nothing —
 * Play's quota, or an install not from Play — and the app can't tell): straight to the store page, always.
 */
export async function rateInStore(): Promise<void> {
  if (IPHONE) {
    // Apple's page once the app is in its store; before that (TestFlight) its own sheet.
    const url = rateUrl(true);
    if (url) await Linking.openURL(url).catch(() => undefined);
    else if ((await requestReview()) === 'unavailable') await Linking.openURL(APP_PAGE).catch(() => undefined);
    return;
  }
  if (openStorePage()) return;
  try {
    await Linking.openURL(`market://details?id=${PACKAGE}`);
  } catch {
    await Linking.openURL(`https://play.google.com/store/apps/details?id=${PACKAGE}`).catch(() => undefined);
  }
}
