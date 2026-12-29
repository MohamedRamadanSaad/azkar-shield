/**
 * «مختارات صوتية» (Mohamed, 28 Dec), in «المزيد» before the settings: the sounds he offers for the alarms, from the
 * panel of sabil-elmomneen.org. Each is heard here, and «اجعله منبهًا» puts it on an alarm (ClipAlarmSheet).
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { clipWords, usesOf, type Clip } from '../../domain/clips';
import { comma } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { ClipAlarmSheet, useAlarmWords } from '../clips/ClipAlarmSheet';
import { useClips } from '../clips/useClips';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH, RADIUS, softCard } from '../theme';
import { useUi } from '../useUi';

export function ClipsScreen() {
  const { settings } = useApp();
  const { t, f, lang, tokens: c } = useUi();
  const w = t.clips;
  const { clips, state, refresh, get, getting, failed } = useClips(true);
  const alarms = useAlarmWords();
  const [playing, setPlaying] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  // The button goes back to «استماع» when the sound ends by itself.
  useEffect(() => {
    if (!playing) return;
    const watch = setInterval(() => {
      if (!prayerVibration.playingAlarm()) setPlaying(null);
    }, 1500);
    return () => clearInterval(watch);
  }, [playing]);
  useEffect(() => () => prayerVibration.stopSound(), []);

  const listen = async (clip: Clip) => {
    prayerVibration.stopSound();
    setPlaying(null);
    if (playing === clip.id) return;
    const sound = await get(clip);
    if (!sound) return;
    const { name, about } = clipWords(clip, lang);
    prayerVibration.playSound({ ...sound, seconds: 0, title: name, body: about });
    setPlaying(clip.id);
  };
  const time = (secs: number) => `${f.num(Math.floor(secs / 60))}:${secs % 60 < 10 ? f.num(0) : ''}${f.num(secs % 60)}`;
  const chosen = clips.find((x) => x.id === open);
  const loading = state === 'loading';
  const status = loading ? w.loading : state === 'offline' ? w.offline : state === 'fresh' ? w.fresh : '';

  return (
    <ScrollView testID="clips-screen" contentContainerStyle={styles.body}>
      <Text style={[styles.lead, { color: c.muted }]}>{w.lead}</Text>
      <Pressable testID="clips-refresh" accessibilityRole="button" accessibilityState={{ busy: loading }} disabled={loading} onPress={() => void refresh()} style={[styles.refresh, { borderColor: c.accent }]}>
        {loading ? <ActivityIndicator size="small" color={c.accent} /> : <Icon name="restart" size={18} color={c.accent} />}
        <Text style={[styles.refreshText, { color: c.accent }]}>{w.refresh}</Text>
      </Pressable>
      <Text testID="clips-status" accessibilityLiveRegion="polite" style={[styles.status, { color: c.muted }]}>{status}</Text>
      {clips.length === 0 && !loading ? <Text style={[styles.lead, { color: c.muted }]}>{w.empty}</Text> : null}
      {clips.map((clip) => {
        const { name, about } = clipWords(clip, lang);
        const uses = usesOf(clip.id, settings);
        const where = [...uses.prayers.map((p) => `${w.before(t.prayers[p])} ${alarms.prayer(p).clock}`), ...uses.azkar.map((k) => `${t.azkarTitle[k]} ${alarms.azkar(k).clock}`)];
        const on = playing === clip.id;
        const coming = getting === clip.id;
        return (
          <View key={clip.id} testID={`clip-${clip.id}`} style={[softCard(c, 20), styles.card]}>
            <View style={styles.head}>
              <Pressable
                testID={`clip-play-${clip.id}`}
                accessibilityRole="button"
                accessibilityLabel={on ? t.settings.stopA11y(name) : t.settings.previewA11y(name)}
                disabled={coming}
                onPress={() => void listen(clip)}
                style={[styles.play, { backgroundColor: c.accent }]}
              >
                {coming ? <ActivityIndicator color={c.onAccent} /> : <Icon name={on ? 'stop' : 'play'} size={22} color={c.onAccent} />}
              </Pressable>
              <View style={styles.grow}>
                <Text style={[styles.name, { color: c.ink }]}>{name}</Text>
                {about ? <Text style={[styles.about, { color: c.muted }]}>{about}</Text> : null}
                {clip.secs ? <Text style={[styles.about, { color: c.muted }]}>{w.length(time(clip.secs))}</Text> : null}
              </View>
            </View>
            {failed === clip.id ? <Text accessibilityRole="alert" style={[styles.about, { color: c.ink }]}>{w.failed}</Text> : null}
            {where.length ? <Text testID={`clip-uses-${clip.id}`} style={[styles.uses, { color: c.accent }]}>{w.inUse(where.join(comma(lang)))}</Text> : null}
            <Pressable testID={`clip-use-${clip.id}`} accessibilityRole="button" accessibilityLabel={`${w.use}${comma(lang)}${name}`} onPress={() => setOpen(clip.id)} style={[styles.use, { backgroundColor: c.accentSoft }]}>
              <Icon name="bell" size={18} color={c.accent} />
              <Text style={[styles.useText, { color: c.accent }]}>{w.use}</Text>
            </Pressable>
          </View>
        );
      })}
      {chosen ? <ClipAlarmSheet clip={chosen} getting={getting === chosen.id} failed={failed === chosen.id} get={get} onClose={() => setOpen(null)} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 32, gap: 12 },
  lead: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22 },
  refresh: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TOUCH + 2, borderRadius: RADIUS.control, borderWidth: 1.5, paddingHorizontal: 14 },
  refreshText: { fontFamily: FONTS.bold, fontSize: 15 },
  status: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  card: { padding: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  play: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: FONTS.bold, fontSize: 16.5, lineHeight: 26 },
  about: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  uses: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 21 },
  use: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TOUCH, borderRadius: RADIUS.control, paddingHorizontal: 14 },
  useText: { fontFamily: FONTS.bold, fontSize: 15 },
});
