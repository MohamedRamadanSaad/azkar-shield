/** Where the app is got and rated: Google Play, or Apple's App Store on an iPhone. */
export const PLAY_PAGE = 'https://play.google.com/store/apps/details?id=com.mramadan.muslimshield';
/** The app's page on سبيل المؤمنين, which leads to both. */
export const APP_PAGE = 'https://sabil-elmomneen.org/apps/muslim-shield';
/** The number Apple gives the app when it is made in App Store Connect; '' until then. */
export const APP_STORE_ID = '';

/** The address to share: never one store's page from the other's phone. */
export const shareUrl = (iphone: boolean): string => (iphone ? (APP_STORE_ID ? `https://apps.apple.com/app/id${APP_STORE_ID}` : APP_PAGE) : PLAY_PAGE);
/** The page where the stars are; null where Apple has none yet, and its own sheet asks instead. */
export const rateUrl = (iphone: boolean): string | null => (iphone ? (APP_STORE_ID ? `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review` : null) : PLAY_PAGE);
