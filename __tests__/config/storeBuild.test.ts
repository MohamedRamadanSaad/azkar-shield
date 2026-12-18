/* eslint-disable @typescript-eslint/no-require-imports */
const { addUploadSigning } = require('../../plugins/withUploadSigning');
const appConfig = require('../../app.config');
const app = require('../../app.json');
const { versionName, nextName, RELEASE } = require('../../version');

const GRADLE = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution!
            signingConfig signingConfigs.debug
            minifyEnabled false
        }
    }
}`;

describe('Google Play build', () => {
  it('signs release builds with the upload key only when CI provides it', () => {
    const out = addUploadSigning(GRADLE);
    expect(out).toContain('upload {');
    expect(out).toContain('storeFile file(System.getenv("UPLOAD_STORE_FILE"))');
    // Debug stays debug; release picks the upload key when present.
    expect(out.match(/signingConfig signingConfigs\.debug\n/g)).toHaveLength(1);
    expect(out).toContain('signingConfig System.getenv("UPLOAD_STORE_FILE") ? signingConfigs.upload : signingConfigs.debug');
    expect(addUploadSigning(out)).toBe(out);
    expect(() => addUploadSigning('android {}')).toThrow(/signingConfigs/);
  });

  it('gives every CI build a newer version code', () => {
    const base = { ...app.expo };
    const prev = process.env.APP_BUILD;
    try {
      process.env.APP_BUILD = '41';
      const c = appConfig({ config: base });
      expect(c.version).toBe('1.0.41');
      expect(c.android.versionCode).toBe(41);
      expect(c.android.package).toBe('com.mramadan.muslimshield');
      delete process.env.APP_BUILD;
      expect(appConfig({ config: base })).toBe(base);
    } finally {
      if (prev === undefined) delete process.env.APP_BUILD;
      else process.env.APP_BUILD = prev;
    }
  });

  it('keeps one name for every build until a production release, then moves to the next (Mohamed, 14 Dec)', () => {
    expect(RELEASE.fixedFrom).toBe(116);
    expect(versionName(116)).toBe(RELEASE.name);
    expect(versionName(140)).toBe(RELEASE.name);
    expect(nextName('1.2.4')).toBe('1.2.5');
    expect(nextName('1.2.10')).toBe('1.3.1');
    expect(nextName('1.10.10')).toBe('2.1.1');
  });

  it('names builds 1.1.1 from build 102, each part counting 1 to 10 (Mohamed, 11 Dec)', () => {
    expect(versionName(100)).toBe('1.0.100');
    expect(versionName(102)).toBe('1.1.1');
    expect(versionName(111)).toBe('1.1.10');
    expect(versionName(112)).toBe('1.2.1');
    expect(versionName(115)).toBe('1.2.4');
    const prev = process.env.APP_BUILD;
    try {
      process.env.APP_BUILD = '102';
      const c = appConfig({ config: { ...app.expo } });
      expect(c.version).toBe('1.1.1');
      expect(c.android.versionCode).toBe(102);
    } finally {
      if (prev === undefined) delete process.env.APP_BUILD;
      else process.env.APP_BUILD = prev;
    }
  });

  it('asks for no permission Google Play restricts or the app does not use', () => {
    const android = app.expo.android;
    expect(android.permissions).not.toContain('android.permission.USE_EXACT_ALARM');
    expect(android.permissions).toContain('android.permission.SCHEDULE_EXACT_ALARM');
    expect(android.blockedPermissions).toEqual(
      expect.arrayContaining([
        'android.permission.USE_EXACT_ALARM',
        'android.permission.ACTIVITY_RECOGNITION',
        'android.permission.SYSTEM_ALERT_WINDOW',
        'com.google.android.gms.permission.AD_ID',
      ]),
    );
    // The microphone only for «التسميع» (feature/tasmee, 17 Dec): asked when the reader starts, and
    // never in the background. The Quran recitation plays on in the background (Mohamed, 1 Dec 2026),
    // so the media-playback foreground service is declared; Play Console needs its declaration.
    const audio = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-audio');
    expect(audio[1]).toMatchObject({ recordAudioAndroid: true, enableBackgroundPlayback: true, microphonePermission: false });
    expect(audio[1].enableBackgroundRecording).toBeUndefined();
    expect(android.blockedPermissions).not.toContain('android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK');
    expect(android.package.startsWith('com.example')).toBe(false);
  });
});

describe('the microphone is optional (Play kept 16 devices without one, 18 Dec)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { addOptionalMicrophone } = require('../../plugins/withOptionalMicrophone');
  it('is in the plugins and declares android.hardware.microphone not required, once', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('../../app.json');
    expect(app.expo.plugins).toContain('./plugins/withOptionalMicrophone');
    const out = addOptionalMicrophone({ manifest: { 'uses-feature': [{ $: { 'android:name': 'android.hardware.microphone', 'android:required': 'true' } }] } });
    expect(out.manifest['uses-feature']).toEqual([{ $: { 'android:name': 'android.hardware.microphone', 'android:required': 'false' } }]);
    expect(addOptionalMicrophone({ manifest: {} }).manifest['uses-feature']).toHaveLength(1);
  });
});
