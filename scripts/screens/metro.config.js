// Metro for the screens gallery: bundles the app's screens for the web from
// this folder, and stubs the native-only modules the screens never call here.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const root = path.resolve(__dirname, '../..');
const config = getDefaultConfig(__dirname);
config.watchFolders = [root];
config.resolver.nodeModulesPaths = [path.join(root, 'node_modules')];
const STUBS = ['expo-sqlite', 'react-native-android-widget', 'expo-notifications', 'expo-audio', 'expo-location', 'expo-sensors', 'react-native-view-shot', 'expo-sharing'];
config.resolver.resolveRequest = (ctx, name, platform) =>
  STUBS.includes(name)
    ? { type: 'sourceFile', filePath: path.join(__dirname, 'stub.js') }
    : /services\/tasmeeRecordings$/.test(name)
      ? { type: 'sourceFile', filePath: path.join(__dirname, 'tasmeeRecordingsStub.ts') }
      : /services\/tasmee$/.test(name)
      ? { type: 'sourceFile', filePath: path.join(__dirname, 'tasmeeStub.ts') }
      : /services\/riwayaPacks$/.test(name)
      ? { type: 'sourceFile', filePath: path.join(__dirname, 'riwayaStub.ts') }
      : /services\/library$/.test(name)
      ? { type: 'sourceFile', filePath: path.join(__dirname, 'libraryStub.ts') }
      : ctx.resolveRequest(ctx, name, platform);
module.exports = config;
