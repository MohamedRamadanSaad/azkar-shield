/**
 * The microphone is used only by «التسميع». RECORD_AUDIO makes Google Play treat the microphone as
 * required, which took 16 phones and tablets without one off the supported devices (Play Console,
 * build 164, 18 Dec). Declaring it optional keeps them: on such a device Tasmeeʿ says it cannot start.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const MIC = 'android.hardware.microphone';

function addOptionalMicrophone(manifest) {
  const root = manifest.manifest;
  root['uses-feature'] = (root['uses-feature'] ?? []).filter((f) => f.$?.['android:name'] !== MIC);
  root['uses-feature'].push({ $: { 'android:name': MIC, 'android:required': 'false' } });
  return manifest;
}

module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    c.modResults = addOptionalMicrophone(c.modResults);
    return c;
  });
module.exports.addOptionalMicrophone = addOptionalMicrophone;
