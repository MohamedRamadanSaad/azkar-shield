/* eslint-disable @typescript-eslint/no-require-imports */
// The recitation crashed after two ayahs: «Invalid PlayerInfo update, old index: 6 (count=7), new index = 12».
// expo-audio's lock-screen player forwarded only two listener callbacks to the media session, so the
// session never heard that the playlist grew (expo/expo#52192). The app patches expo-audio and builds it
// from source on Android, since the prebuilt copy would skip the patch.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const pkg = require('../../package.json');
const patchFile = readdirSync(join(root, 'patches')).find((f) => f.startsWith('expo-audio+'));
const source = readFileSync(join(root, 'node_modules/expo-audio/android/src/main/java/expo/modules/audio/service/MetadataInjectingPlayer.kt'), 'utf8');

const NEEDED = ['onTimelineChanged', 'onMediaItemTransition', 'onPositionDiscontinuity', 'onPlaybackStateChanged', 'onIsPlayingChanged', 'onPlayWhenReadyChanged', 'onAvailableCommandsChanged', 'onPlayerError'];

describe('expo-audio media session patch', () => {
  it('builds expo-audio from source so the patch reaches the app', () => {
    expect(pkg.expo.autolinking.buildFromSource).toContain('expo-audio');
    expect(pkg.scripts.postinstall).toContain('patch-package');
  });

  it('matches the installed expo-audio version', () => {
    expect(patchFile).toBe(`expo-audio+${require('expo-audio/package.json').version}.patch`);
  });

  it('forwards every listener callback, not only metadata and events', () => {
    expect(source).not.toMatch(/Player\.Listener by listener/);
    for (const name of NEEDED) expect(source).toMatch(new RegExp(`override fun ${name}\\(`));
  });
});
