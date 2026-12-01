// All date tests are written for Riyadh (UTC+3, no DST).
process.env.TZ = 'Asia/Riyadh';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// expo-status-bar's test fallback schedules timers forever under fake timers; it draws nothing in tests anyway.
jest.mock('expo-status-bar', () => ({ StatusBar: () => null, setStatusBarStyle: jest.fn() }));

// expo-audio's native player is not in jest; a silent stand-in (recitation logic is tested with a fake port).
jest.mock('expo-audio', () => ({
  createAudioPlayer: () => ({ replace: jest.fn(), play: jest.fn(), pause: jest.fn(), addListener: () => ({ remove: jest.fn() }), isLoaded: false }),
  setAudioModeAsync: () => Promise.resolve(),
}));
