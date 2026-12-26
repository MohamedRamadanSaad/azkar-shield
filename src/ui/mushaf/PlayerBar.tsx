/** The listening bar under the page. */
import { Pressable, Text, View } from 'react-native';
import { listenController, type ListenState } from '../../services/quranListen';
import { Icon } from '../components/Icon';
import type { MushafColors } from './mushafArt';
import { useUi } from '../useUi';

import { styles } from './mushafStyles';
import { Glyph, RoundBtn } from './MushafControls';
import { isRtl } from '../../domain/types';

/** The player: one slim row (the ayah and reciter or round, previous, play or pause, next, stop). */
export function PlayerBar({ c, state, label, onSettings }: { c: MushafColors; state: ListenState; label: string; onSettings: () => void }) {
  const { t, lang } = useUi();
  const ctl = listenController();
  const plan = state.plan;
  const step = state.step;
  const round =
    plan && step ? (plan.repeatAyah > 1 ? t.quran.listen.round(step.ayahRound, plan.repeatAyah) : plan.repeatRange !== 1 ? t.quran.listen.round(step.rangeRound, plan.repeatRange) : '') : '';
  // First line: the ayah (or the silence, or the failure); second: the reciter and the round.
  const sub = state.failed ? t.quran.listen.failed : state.waiting ? t.quran.listen.waiting : label;
  const who = round || t.quran.listen.reciters[state.reciter];
  return (
    <View testID="player-bar" style={[styles.player, { backgroundColor: c.deep }]}>
      {/* The text opens the recitation settings. */}
      <Pressable testID="player-settings" accessibilityRole="button" accessibilityLabel={t.quran.listen.settings} onPress={onSettings} style={styles.playerText}>
        <Text testID="player-now" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.playerSub, { color: '#FFFFFF' }]}>
          {sub}
        </Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.playerTitle, { color: '#CFE3D3' }]}>
          {who}
        </Text>
      </Pressable>
      {/* Next is on the left in the mushaf's direction. */}
      <View style={[styles.playerBtns, { direction: isRtl(lang) ? 'rtl' : 'ltr' }]}>
        <RoundBtn testID="player-prev" label={t.quran.listen.prev} onPress={() => ctl.skip(-1)}>
          <Glyph kind="prev" />
        </RoundBtn>
        <RoundBtn testID="player-toggle" label={state.playing && !state.waiting ? t.quran.listen.pauseBtn : t.quran.listen.play} onPress={() => ctl.toggle()} big>
          <Glyph kind={state.playing ? 'pause' : 'play'} />
        </RoundBtn>
        <RoundBtn testID="player-next" label={t.quran.listen.next} onPress={() => ctl.skip(1)}>
          <Glyph kind="next" />
        </RoundBtn>
        <RoundBtn testID="player-stop" label={t.quran.listen.stop} onPress={() => ctl.stop()}>
          <Icon name="close" size={16} color="#FFFFFF" />
        </RoundBtn>
      </View>
    </View>
  );
}

