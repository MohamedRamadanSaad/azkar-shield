/* eslint-disable @typescript-eslint/no-require-imports */
const { addUploadSigning } = require('../../plugins/withUploadSigning');
const appConfig = require('../../app.config');
const app = require('../../app.json');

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

  it('builds the one-off transfer update under the earlier package and scheme', () => {
    const base = { ...app.expo };
    const prev = process.env.LEGACY_TRANSFER;
    try {
      expect(base.scheme).toBe('muslimshield');
      process.env.LEGACY_TRANSFER = '1';
      const c = appConfig({ config: base });
      expect(c.android.package).toBe('com.example.azkarshield');
      expect(c.scheme).toBe('azkarshieldlegacy');
      expect(c.name).toBe('درع المسلم (القديم)');
      expect(base.android.package).toBe('com.mramadan.muslimshield');
    } finally {
      if (prev === undefined) delete process.env.LEGACY_TRANSFER;
      else process.env.LEGACY_TRANSFER = prev;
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
        'android.permission.RECORD_AUDIO',
        'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
        'android.permission.SYSTEM_ALERT_WINDOW',
        'com.google.android.gms.permission.AD_ID',
      ]),
    );
    // The adhan preview plays in the foreground only: no microphone, no background media service.
    const audio = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-audio');
    expect(audio[1]).toMatchObject({ recordAudioAndroid: false, enableBackgroundPlayback: false });
    expect(android.package.startsWith('com.example')).toBe(false);
  });
});
