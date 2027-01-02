/**
 * What no picture of a page can show, tried on a real iPhone system (scripts/ios/gallery.js):
 *   check-engine  «التسميع»: the engine's files downloaded and checked, a reciter's ayahs decoded natively as a recording is,
 *                 and heard by ONNX Runtime; the words it followed are counted on the screen and in the log.
 *   check-video   the article's player, playing in its page.
 */
import { registerRootComponent } from 'expo';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { decodeRecording } from '../../modules/tasmee-mic';
import { VideoPlayerNative } from '../../modules/video-player';
import { TASMEE_MODEL, TASMEE_REFERENCE } from '../../src/data/tasmeeModels';
import { downloadEngine, engineAvailable, loadEngine, policyOf } from '../../src/services/tasmee';

const what = String((globalThis as { location?: { hash?: string } }).location?.hash ?? '');

/** Surah al-Ikhlas: 15 words. */
const SURAH = 112;
const AYAT = [1, 2, 3, 4];
const WORDS = 15;

async function hear(say: (line: string) => void): Promise<void> {
  const t0 = Date.now();
  const at = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
  say(`ONNX Runtime in the build: ${engineAvailable()}`);
  let told = 0;
  await downloadEngine([TASMEE_MODEL, TASMEE_REFERENCE], (d, n) => { if (d / n - told > 0.24) say(`downloaded ${Math.round(((told = d / n)) * 100)}% ${at()}`); });
  const engine = await loadEngine(false);
  say(`engine loaded ${at()}`);
  const session = engine.startMemorization({ surah: SURAH, fromAyah: AYAT[0], toAyah: AYAT[AYAT.length - 1] }, policyOf(false));
  const heard = new Set<string>();
  let notes = 0;
  session.subscribe((e) => {
    if (e.type === 'position') {
      for (const o of e.observed) for (let w = o.span.start.word; w <= o.span.end.word; w++) heard.add(`${o.word.ayah}:${w}`);
      for (const w of e.withdrawn ?? []) heard.delete(`${w.ayah}:${w.word}`);
    } else if (e.type === 'checker' && e.state === 'confirmed') notes++;
  });
  const room = new Directory(Paths.cache, 'check');
  if (!room.exists) room.create();
  let secs = 0;
  for (const a of AYAT) {
    const name = `${String(SURAH).padStart(3, '0')}${String(a).padStart(3, '0')}`;
    const mp3 = new File(room, `${name}.mp3`);
    if (!mp3.exists) await File.downloadFileAsync(`https://everyayah.com/data/Husary_128kbps/${name}.mp3`, mp3);
    const pcm = new File(room, `${name}.pcm`);
    const rate = await decodeRecording(mp3.uri, pcm.uri);
    if (!rate || !pcm.exists) throw new Error(`not decoded: ${name}`);
    const h = pcm.open(FileMode.ReadOnly);
    const size = pcm.size ?? 0;
    secs += size / 2 / rate;
    say(`ayah ${a} decoded at ${rate} Hz ${at()}`);
    for (let read = 0; read < size; ) {
      const b = await h.readBytes(Math.min(Math.round(rate / 10) * 2, size - read));
      if (!b.length) break;
      read += b.length;
      const view = new DataView(b.buffer, b.byteOffset, b.length);
      const s = new Float32Array(b.length >> 1);
      for (let i = 0; i < s.length; i++) s[i] = view.getInt16(i * 2, true) / 32768;
      await session.pushAudio(s, rate);
    }
    h.close();
  }
  await session.end();
  say(`heard ${secs.toFixed(0)}s of recitation by ${at()}`);
  say(`RESULT words followed ${heard.size} of ${WORDS}, notes ${notes}`);
}

function Page() {
  const [lines, setLines] = useState<readonly string[]>([]);
  useEffect(() => {
    if (!what.includes('engine')) return;
    const say = (l: string) => {
      console.warn(`[check] ${l}`);
      setLines((x) => [...x, l]);
    };
    hear(say).catch((e: unknown) => say(`RESULT failed: ${String(e)} ${String((e as Error)?.stack ?? '').slice(0, 500)}`));
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: 80 }}>
      {what.includes('video') ? (
        <View style={{ width: '100%', aspectRatio: 16 / 9 }}>{VideoPlayerNative ? <VideoPlayerNative video="M7lc1UVf-VE" style={{ flex: 1 }} /> : <Text>no player in this build</Text>}</View>
      ) : (
        <ScrollView style={{ padding: 20 }}>{lines.map((l, i) => <Text key={i} style={{ fontSize: 15, marginBottom: 8, color: '#111' }}>{l}</Text>)}</ScrollView>
      )}
    </View>
  );
}
registerRootComponent(Page);
