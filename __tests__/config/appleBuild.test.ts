/* eslint-disable @typescript-eslint/no-require-imports */
const appConfig = require('../../app.config');
const app = require('../../app.json');
const { addOnnxPod } = require('../../plugins/withOnnxPod');
const { RELEASE } = require('../../version');

describe('the iPhone build', () => {
  const was = { p: process.env.APP_PLATFORM, b: process.env.APP_BUILD };
  afterEach(() => {
    for (const [k, v] of [['APP_PLATFORM', was.p], ['APP_BUILD', was.b]] as const) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  });
  const plugin = (c: { plugins: (string | [string, Record<string, unknown>])[] }, name: string) => c.plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name);

  it('changes nothing of Android’s: without its variable the configuration is app.json as it is', () => {
    delete process.env.APP_BUILD;
    delete process.env.APP_PLATFORM;
    const base = { ...app.expo };
    expect(appConfig({ config: base })).toBe(base);
    expect(app.expo.ios).toEqual({ supportsTablet: false, bundleIdentifier: 'com.mramadan.muslimshield' });
  });

  it('counts its own builds, asks for the microphone in six languages, and takes clips a notification can play', () => {
    process.env.APP_PLATFORM = 'ios';
    process.env.APP_BUILD = '7';
    const c = appConfig({ config: JSON.parse(JSON.stringify(app.expo)) });
    expect([c.version, c.ios.buildNumber, c.ios.bundleIdentifier]).toEqual([RELEASE.name, '7', 'com.mramadan.muslimshield']);
    expect(Object.keys(c.locales)).toEqual(['ar', 'en', 'fr', 'de', 'pt', 'ur']);
    for (const l of Object.values(c.locales) as { ios: Record<string, string> }[]) expect(Object.keys(l.ios)).toEqual(Object.keys(c.locales.ar.ios));
    expect((plugin(c, 'expo-audio') as [string, { microphonePermission: string }])[1].microphonePermission).toMatch(/التسميع/);
    const sounds = (plugin(c, 'expo-notifications') as [string, { sounds: string[] }])[1].sounds;
    expect(sounds.filter((s) => s.endsWith('_ios.wav'))).toHaveLength(25);
    expect(sounds).toContain('./assets/sounds/adhan_mulla.mp3');
  });

  it('points ONNX Runtime at the folder made for it, once', () => {
    const out = addOnnxPod("target 'x' do\n  use_expo_modules!\nend\n");
    expect(out).toContain("target 'x' do\n  pod 'onnxruntime-c', :path => '../.ios-pods/onnxruntime-c'");
    expect(addOnnxPod(out)).toBe(out);
    expect(() => addOnnxPod('')).toThrow(/Podfile/);
  });
});
