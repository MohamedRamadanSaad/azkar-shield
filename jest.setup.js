// All date tests are written for Riyadh (UTC+3, no DST).
process.env.TZ = 'Asia/Riyadh';

// The tests are Android's, as the app was; an iPhone's own tests mock this again.
jest.mock('./src/phone', () => ({ IPHONE: false }));

// Pages draw complete at once in tests (src/ui/deferred.tsx); the deferral's own test turns it back on.
globalThis.__NO_DEFER__ = true;

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// expo-status-bar's test fallback schedules timers forever under fake timers; it draws nothing in tests anyway.
jest.mock('expo-status-bar', () => ({ StatusBar: () => null, setStatusBarStyle: jest.fn() }));

// expo-audio's native player is not in jest; a silent stand-in (recitation logic is tested with a fake port).
jest.mock('expo-audio', () => ({
  createAudioPlayer: () => ({
    replace: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    addListener: () => ({ remove: jest.fn() }),
    setActiveForLockScreen: jest.fn(),
    updateLockScreenMetadata: jest.fn(),
    isLoaded: false,
  }),
  createAudioPlaylist: () => ({
    play: jest.fn(),
    pause: jest.fn(),
    add: jest.fn(),
    insert: jest.fn(),
    skipTo: jest.fn(),
    addListener: () => ({ remove: jest.fn() }),
    setActiveForLockScreen: jest.fn(),
    updateLockScreenMetadata: jest.fn(),
    clearLockScreenControls: jest.fn(),
    release: jest.fn(),
    isLoaded: false,
    trackCount: 0,
  }),
  setAudioModeAsync: () => Promise.resolve(),
  // «التسميع»: the microphone permission (allowed in the tests; nothing records).
  getRecordingPermissionsAsync: () => Promise.resolve({ granted: false }),
  requestRecordingPermissionsAsync: () => Promise.resolve({ granted: true }),
  // The academies' recorder: one take of twelve seconds.
  RecordingPresets: { HIGH_QUALITY: {} },
  useAudioRecorder: () => require('react').useRef({ uri: 'file:///take.m4a', currentTime: 12, prepareToRecordAsync: jest.fn(async () => undefined), record: jest.fn(), stop: jest.fn(async () => undefined) }).current,
  useAudioRecorderState: () => ({ durationMillis: 0, metering: -20, isRecording: false }),
}));

// expo-file-system's native module is not in jest: nothing is saved (saved recitations are tested through a fake).
jest.mock('expo-file-system', () => {
  class Node {
    constructor(...parts) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return false;
    }
    get size() {
      return 0;
    }
    create() {}
    delete() {}
    async move() {}
  }
  class File extends Node {}
  File.downloadFileAsync = () => Promise.reject(new Error('offline'));
  class Directory extends Node {}
  return { File, Directory, Paths: { document: new Directory('file:///doc'), cache: new Directory('file:///cache') } };
});

// The native pager is not in jest: its pages render as plain views.
jest.mock('react-native-pager-view', () => {
  const React = require('react');
  const { View } = require('react-native');
  const PagerView = React.forwardRef((props, ref) => {
    const select = (i) => props.onPageSelected?.({ nativeEvent: { position: i } }); // like the native pager, which reports the page it settled on
    React.useImperativeHandle(ref, () => ({ setPage: select, setPageWithoutAnimation: select }));
    return React.createElement(View, { testID: props.testID, style: props.style }, props.children);
  });
  return { __esModule: true, default: PagerView };
});

// «طالب العلم»: the certificate is captured as an image and shared.
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/certificate.png') }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => undefined) }));

// The temperature (services/weather) never reaches the network in tests: no reading unless a test
// gives one (HomeScreen's `weather` prop). services/weather.test checks the real functions.
jest.mock('./src/services/weather', () => ({ WEATHER_KEY: 'weather.last.v1', loadWeather: jest.fn(async () => null), fetchWeather: jest.fn(async () => null) }));
