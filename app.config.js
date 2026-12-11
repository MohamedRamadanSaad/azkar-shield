/**
 * Build-time additions to app.json. Store builds set APP_BUILD (the CI run
 * number), which becomes the Android versionCode, so every upload to Google
 * Play is newer than the last, and the version name (see version.js).
 */
const { versionName } = require('./version');

module.exports = ({ config }) => {
  const build = Number.parseInt(process.env.APP_BUILD ?? '', 10);
  if (!Number.isFinite(build) || build < 1) return config;
  return {
    ...config,
    version: versionName(build),
    android: { ...config.android, versionCode: build },
  };
};
