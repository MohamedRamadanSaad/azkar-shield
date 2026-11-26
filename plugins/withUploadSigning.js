/**
 * Signs release builds with the Google Play upload key when CI provides it
 * (UPLOAD_STORE_FILE, UPLOAD_STORE_PASSWORD, UPLOAD_KEY_ALIAS,
 * UPLOAD_KEY_PASSWORD). Without them, release builds keep the debug key, so
 * local and sideload builds work as before. The key itself never lives in the
 * repository: CI decodes it from a secret.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING = `
        upload {
            if (System.getenv("UPLOAD_STORE_FILE")) {
                storeFile file(System.getenv("UPLOAD_STORE_FILE"))
                storePassword System.getenv("UPLOAD_STORE_PASSWORD")
                keyAlias System.getenv("UPLOAD_KEY_ALIAS")
                keyPassword System.getenv("UPLOAD_KEY_PASSWORD")
            }
        }`;

const RELEASE_SIGNING = 'signingConfig System.getenv("UPLOAD_STORE_FILE") ? signingConfigs.upload : signingConfigs.debug';

function addUploadSigning(gradle) {
  if (gradle.includes('signingConfigs.upload')) return gradle;
  const withConfig = gradle.replace(/signingConfigs\s*\{/, (m) => m + SIGNING);
  if (withConfig === gradle) throw new Error('withUploadSigning: no signingConfigs block in app/build.gradle');
  // The release build type is the last `signingConfig signingConfigs.debug` in the file.
  const release = withConfig.match(/release\s*\{[\s\S]*?signingConfig signingConfigs\.debug/);
  if (!release) throw new Error('withUploadSigning: no release signingConfig in app/build.gradle');
  const fixed = release[0].replace(/signingConfig signingConfigs\.debug$/, RELEASE_SIGNING);
  return withConfig.replace(release[0], fixed);
}

module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    c.modResults.contents = addUploadSigning(c.modResults.contents);
    return c;
  });
module.exports.addUploadSigning = addUploadSigning;
