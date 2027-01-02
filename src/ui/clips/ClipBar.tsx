/**
 * What is heard now, pinned at the foot of «المكتبة الصوتية» (Mohamed, 2 Jan 2027: «يكون pinned علشان اعرف اوقفه واشغله مش
 * يختفي في الليست»): it is stopped and played from here however far the list has gone, its name goes to its card, and ✕ ends it.
 */
import { useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ClipsAt } from '../../domain/audioLib';
import { CLIP_PLAYER_TEXT } from '../../i18n/clipPlayer';
import { minSec } from '../../i18n/format';
import { clipPlayer, stopClip, toggleClip } from '../../services/clipPlayer';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

/** Drawn again once a second, not at each word of the player. */
const look = () => {
  const { track, state, at, length } = clipPlayer.state();
  return track ? `${track.id} ${state} ${Math.floor(at)} ${Math.round(length)}` : '';
};

export function ClipBar({ onShow }: { onShow: (at?: ClipsAt) => void }) {
  const { t, f, lang, tokens: c } = useUi();
  const p = CLIP_PLAYER_TEXT[lang];
  useSyncExternalStore(clipPlayer.subscribe, look);
  const { track, state, at, length } = clipPlayer.state();
  if (!track) return null;
  const on = state === 'playing' || state === 'loading';
  const time = (secs: number) => minSec(secs, f.num);
  return (
    <View testID="clip-bar" style={[styles.bar, { backgroundColor: c.card, borderColor: c.line }]}>
      <View style={[styles.rail, { backgroundColor: c.line }]}>
        <View style={[styles.done, { backgroundColor: c.accent, width: `${length > 0 ? Math.min(100, (at / length) * 100) : 0}%` }]} />
      </View>
      <View style={styles.row}>
        <Pressable testID="clip-bar-play" accessibilityRole="button" accessibilityLabel={on ? p.pause(track.title) : p.play(track.title)} accessibilityState={{ busy: state === 'loading' }} onPress={toggleClip} style={[styles.play, { backgroundColor: c.accent }]}>
          {state === 'loading' ? <ActivityIndicator color={c.onAccent} /> : <Icon name={on ? 'pause' : 'play'} size={22} color={c.onAccent} fill={c.onAccent} />}
        </Pressable>
        <Pressable testID="clip-bar-name" accessibilityRole="button" onPress={() => onShow(track.place)} style={styles.words}>
          <Text numberOfLines={2} style={[styles.name, { color: c.ink }]}>{track.title}</Text>
          <Text style={[styles.time, { color: c.muted }]}>{state === 'failed' ? p.failed : length > 0 ? p.at(time(at), time(length)) : time(at)}</Text>
        </Pressable>
        <Pressable testID="clip-bar-close" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={stopClip} style={styles.close}>
          <Icon name="close" size={20} color={c.muted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginHorizontal: 12, marginBottom: 8, borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  // As the wave of its card: from the left in every language.
  rail: { height: 3, direction: 'ltr' },
  done: { height: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingStart: 10, paddingEnd: 4 },
  play: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, justifyContent: 'center' },
  name: { fontFamily: FONTS.bold, fontSize: 14.5, lineHeight: 23 },
  time: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  close: { width: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
