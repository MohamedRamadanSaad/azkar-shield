/**
 * Build-time additions to app.json.
 * - APP_BUILD (the CI run number) becomes the Android versionCode and the
 *   patch of the version name, so every upload to Google Play is newer.
 * - LEGACY_TRANSFER=1 builds the one-off update for the earlier test install
 *   (package com.example.azkarshield) whose only extra job is to send its
 *   data to the published app. Pair it with EXPO_PUBLIC_LEGACY_TRANSFER=1.
 */
const LEGACY_PACKAGE = 'com.example.azkarshield';
const LEGACY_SCHEME = 'azkarshieldlegacy';

module.exports = ({ config }) => {
  let out = config;
  const build = Number.parseInt(process.env.APP_BUILD ?? '', 10);
  if (Number.isFinite(build) && build >= 1) {
    out = { ...out, version: `1.0.${build}`, android: { ...out.android, versionCode: build } };
  }
  if (process.env.LEGACY_TRANSFER === '1') {
    out = {
      ...out,
      name: `${out.name} (القديم)`,
      scheme: LEGACY_SCHEME,
      android: { ...out.android, package: LEGACY_PACKAGE },
      ios: { ...out.ios, bundleIdentifier: LEGACY_PACKAGE },
    };
  }
  return out;
};
