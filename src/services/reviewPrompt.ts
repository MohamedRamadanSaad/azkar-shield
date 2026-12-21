/**
 * Where «قيِّم درع المسلم» (Mohamed, 21 Dec, design ب) keeps its count of opens: one small JSON in
 * AsyncStorage, on the phone only. The rules are in domain/reviewPrompt.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import { rateApp } from '../../modules/store-review';
import { reviewPromptOf, type ReviewPromptState } from '../domain/reviewPrompt';
import { SUPPORT_EMAIL } from '../ui/links';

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

/** Play's rating sheet, else the app's page in the store. */
export const rateInStore = rateApp;

/** A note to the developer, in the phone's mail app. */
export function sendFeedback(subject: string, body: string): void {
  const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  Linking.openURL(url).catch(() => undefined);
}
