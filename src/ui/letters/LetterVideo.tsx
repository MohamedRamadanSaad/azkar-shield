/**
 * The article's video (Mohamed, 31 Dec: «زي مرقوم»): its picture, and YouTube's own player in its place once he presses it.
 * Nothing of the player is loaded before that. No comments: the words of the mail are what is said to it.
 */
import { useRef, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { VideoPlayerNative, type VideoPlayerHandle } from '../../../modules/video-player';
import { clipVoice } from '../../services/oneVoice';
import { useBackStep } from '../backSteps';
import { Icon } from '../components/Icon';
import { useLetters } from './useLetters';

export const pictureOf = (video: string) => `https://i.ytimg.com/vi/${video}/hqdefault.jpg`;

export function LetterVideo({ video, title }: { video: string; title: string }) {
  const { w } = useLetters('no');
  const [on, setOn] = useState(false);
  const [full, setFull] = useState(false);
  const player = useRef<VideoPlayerHandle>(null);
  useBackStep(full, () => void player.current?.leaveFull());
  const press = () => {
    clipVoice.hush();
    if (VideoPlayerNative) setOn(true);
    else void Linking.openURL(`https://youtu.be/${video}`).catch(() => undefined);
  };
  return (
    <View testID="letter-video" style={styles.box}>
      {on && VideoPlayerNative ? (
        <VideoPlayerNative ref={player} video={video} onFull={(e) => setFull(e.nativeEvent.on)} onGone={() => { setFull(false); setOn(false); }} style={styles.fill} />
      ) : (
        <Pressable testID="letter-video-play" accessibilityRole="button" accessibilityLabel={`${w.watch}، ${title}`} onPress={press} style={styles.fill}>
          <Image source={{ uri: pictureOf(video) }} resizeMode="cover" style={styles.fill} accessibilityIgnoresInvertColors />
          <View style={styles.over}><View style={styles.play}><Icon name="play" size={26} color="#1c3763" fill="#1c3763" /></View></View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // YouTube asks for 200 at least each way: from edge to edge, and no lower than that on a narrow phone.
  box: { width: '100%', aspectRatio: 16 / 9, minHeight: 200, overflow: 'hidden', backgroundColor: '#0B1120' },
  fill: { flex: 1 },
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  play: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center' },
});
