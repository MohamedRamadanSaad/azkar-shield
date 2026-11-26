/**
 * Build-time additions to app.json. Store builds set APP_BUILD (the CI run
 * number), which becomes the Android versionCode and the patch of the version
 * name, so every upload to Google Play is newer than the last.
 */
module.exports = ({ config }) => {
  const build = Number.parseInt(process.env.APP_BUILD ?? '', 10);
  if (!Number.isFinite(build) || build < 1) return config;
  return {
    ...config,
    version: `1.0.${build}`,
    android: { ...config.android, versionCode: build },
  };
};
