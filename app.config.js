/**
 * Build-time additions to app.json. Store builds set APP_BUILD (the CI run
 * number), which becomes the Android versionCode, so every upload to Google
 * Play is newer than the last, and the version name (see version.js).
 * APP_PLATFORM=ios is the iPhone build (plugins/appleConfig.js), which counts its own builds.
 */
const { versionName, RELEASE } = require('./version');
const { appleConfig } = require('./plugins/appleConfig');

module.exports = ({ config }) => {
  const build = Number.parseInt(process.env.APP_BUILD ?? '', 10);
  if (process.env.APP_PLATFORM === 'ios') return appleConfig(config, build > 0 ? build : 1, RELEASE.name);
  if (!Number.isFinite(build) || build < 1) return config;
  return {
    ...config,
    version: versionName(build),
    android: { ...config.android, versionCode: build },
  };
};
