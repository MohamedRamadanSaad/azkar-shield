// Babel for the screens gallery: Expo's preset, and the app's own `react-native`
// imports pointed at rn-web-shim.js (react-native-web with adjustsFontSizeToFit).
// Expo resolves `react-native` itself before any custom Metro resolver runs, so
// the redirect has to happen here.
const path = require('path');
const SHIM = path.join(__dirname, 'rn-web-shim.js');
const SRC = path.join(__dirname, '..', '..', 'src') + path.sep;

function shimReactNative() {
  return {
    visitor: {
      ImportDeclaration(p, state) {
        if (p.node.source.value === 'react-native' && (state.filename || '').startsWith(SRC)) p.node.source.value = SHIM;
      },
    },
  };
}

module.exports = (api) => {
  api.cache(true);
  // babel-preset-expo ships inside the expo package.
  const preset = require.resolve('babel-preset-expo', { paths: [require.resolve('expo/package.json')] });
  return { presets: [preset], plugins: [shimReactNative] };
};
