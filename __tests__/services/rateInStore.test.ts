/**
 * «قيِّم في المتجر» goes straight to the app's page in the Play Store (Mohamed, 21 Dec: Play's in-app sheet
 * showed nothing), never through the in-app review sheet.
 */
import { Linking } from 'react-native';

const mockOpenStore = jest.fn<boolean, []>();
const mockRequestReview = jest.fn();
jest.mock('../../modules/store-review', () => ({
  openStorePage: () => mockOpenStore(),
  requestReview: () => mockRequestReview(),
}));

import { rateInStore } from '../../src/services/reviewPrompt';

describe('rateInStore', () => {
  beforeEach(() => {
    mockOpenStore.mockReset();
    mockRequestReview.mockReset();
    jest.spyOn(Linking, 'openURL').mockReset();
  });

  it('opens the store page with the native module, without the in-app sheet', async () => {
    mockOpenStore.mockReturnValue(true);
    await rateInStore();
    expect(mockOpenStore).toHaveBeenCalledTimes(1);
    expect(mockRequestReview).not.toHaveBeenCalled();
  });

  it('falls back to the market link, then the web page', async () => {
    mockOpenStore.mockReturnValue(false);
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('no store')).mockResolvedValueOnce(undefined);
    await rateInStore();
    expect(open).toHaveBeenNthCalledWith(1, 'market://details?id=com.mramadan.muslimshield');
    expect(open).toHaveBeenNthCalledWith(2, 'https://play.google.com/store/apps/details?id=com.mramadan.muslimshield');
  });
});
