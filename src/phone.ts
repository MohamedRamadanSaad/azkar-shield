/**
 * Whether this is the iPhone app. What only one of the two systems has asks here, so that Android stays exactly
 * as it is. The tests run as Android (jest.setup.js); those of the iPhone say so themselves.
 */
import { Platform } from 'react-native';

export const IPHONE: boolean = Platform.OS === 'ios';
